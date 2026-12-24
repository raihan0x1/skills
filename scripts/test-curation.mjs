import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'ask-raihan-'));
const outside = mkdtempSync(join(tmpdir(), 'ask-raihan-outside-'));
const workspace = join(root, 'workspace');
const script = resolve(import.meta.dirname, '../skills/ask-raihan/scripts/curate.mjs');
const options = {
  cwd: workspace,
  env: { ...process.env, HOME: root, USERPROFILE: root, CODEX_HOME: join(root, '.codex') },
};
const file = (path, content) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};
const skill = (path, name, mode = '') => file(join(path, 'SKILL.md'),
  `---\nname: ${name}\n${mode}\n---\nReview ${name}\n`);
function run(action, input, fail, agent = 'codex', extra = [], cwd = workspace) {
  const result = spawnSync(process.execPath, [script, action, '--agent', agent, ...extra], {
    ...options, cwd, encoding: 'utf8', input: JSON.stringify(input),
  });
  if (fail) {
    assert.equal(result.status, 1);
    assert.match(result.stderr, fail);
    return;
  }
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

try {
  mkdirSync(workspace);
  assert.equal(run('routes').status, 'setup-required');
  const empty = run('scan');
  assert.equal(empty.total, 0);
  assert(!existsSync(empty.profile));
  run('save', { snapshot: empty.snapshot, groups: [] });
  assert.deepEqual(run('routes').routes, []);

  const global = join(root, '.agents/skills/review');
  const local = join(workspace, '.agents/skills/review');
  const codex = join(root, '.codex/skills');
  const plugin = join(root, 'enabled plugin/skills');
  skill(global, 'review', 'disable-model-invocation: true');
  skill(join(codex, 'ask-raihan'), 'ask-raihan');
  skill(join(codex, 'interview'), 'interview');
  file(join(codex, 'interview/agents/openai.yaml'), 'policy:\n  allow_implicit_invocation: false');
  file(join(global, 'scripts/review.mjs'), "throw Error('Never run me')");
  symlinkSync(global, join(codex, 'review'), 'dir');
  symlinkSync(join(root, 'missing'), join(codex, 'broken'), 'dir');
  file(join(root, '.agents/.skill-lock.json'), JSON.stringify({ skills: { review: { source: 'team/tools' } } }));
  file(join(plugin, 'notes/SKILL.md'), '\uFEFF---\r\nname: "notes-ui" # command\r\n---\r\nNotes');
  skill(join(root, '.claude/skills/claude-only'), 'claude-only');
  const base = run('scan');
  const defaults = base.skills.map(s => ({ job: s.name, members: [s.id], pick: s.id, why: 'Only provider' }));
  run('save', { snapshot: base.snapshot, groups: defaults });
  const original = readFileSync(base.profile, 'utf8');
  skill(local, 'review');
  const scan = run('scan');
  assert.equal(scan.total, 3);
  assert.notEqual(scan.profile, empty.profile);
  assert.deepEqual(scan.groups.map(g => g.job), defaults.map(g => g.job));
  assert.deepEqual(scan.skills.filter(s => s.review).map(s => s.scope), ['workspace']);
  const [a, b, c] = ['shared', 'workspace', 'runtime'].map(scope => scan.skills.find(s => s.scope === scope));
  assert.equal(a.provider, 'team/tools');
  assert.equal(b.provider, 'workspace');
  assert.equal(a.name, b.name);
  assert(a.manual && c.manual && !b.manual);
  const extended = run('scan', undefined, null, 'codex', ['--plugin', 'tools=' + plugin]);
  assert.equal(extended.total, 4);
  assert.equal(extended.skills.find(s => s.provider === 'tools').name, 'notes-ui');
  run('scan', undefined, /absolute/, 'codex', ['--plugin', 'tools=relative']);
  for (const [agent, expected] of Object.entries({ antigravity: 2, opencode: 3, 'claude-code': 3 })) {
    assert.equal(run('scan', undefined, null, agent).total, expected);
  }
  const interview = { job: 'interview', members: [c.id], pick: c.id, why: 'Asks follow-ups' };
  const review = { job: 'review', members: [a.id, b.id], pick: b.id, why: 'Checks rollback' };
  const save = { snapshot: scan.snapshot, groups: [interview, review] };
  run('save', { ...save, groups: [interview] }, /Incomplete review/);
  run('save', save, /common trials/);
  review.provisional = 'Awaiting fixture';
  assert.equal(run('save', save).provisional, 1);
  assert.equal(run('routes').routes[1].basis, 'provisional');
  assert.equal(run('routes').routes[1].alternatives[0].provider, 'team/tools');
  assert.equal(statSync(scan.profile).mode & 0o777, 0o600);
  run('save', save, /Stale/);
  save.snapshot = run('scan').snapshot;
  delete review.provisional;
  const results = [{ id: a.id, observed: 'Missed rollback', pass: false }];
  review.trials = [{ task: 'Failed update', criteria: 'Checks rollback', results }];
  run('save', save, /Incomplete comparison/);
  results.push({ id: b.id, observed: 'Identified rollback', pass: true });
  run('save', { ...save, groups: [{ ...review, pick: a.id }] }, /cannot win/);
  run('save', { ...save, groups: [{ ...review, why: '  ' }] }, /Expected job/);
  run('save', { ...save, groups: [{ ...review, pick: 'missing' }] }, /installed pick/);
  file(scan.profile + '.lock', 'other writer');
  run('save', save, /EEXIST/);
  assert.equal(readFileSync(scan.profile + '.lock', 'utf8'), 'other writer');
  renameSync(scan.profile + '.lock', join(root, 'old-lock'));
  assert.equal(run('save', save).compared, 1);
  assert.equal(readFileSync(base.profile, 'utf8'), original);
  const choice = run('routes').routes.find(g => g.job === 'review');
  assert.equal(choice.basis, 'compared');
  assert.equal(choice.pick.scope, 'workspace');
  assert.equal(choice.pick.id, b.id);
  assert.deepEqual(choice.alternatives, []);
  assert(!('cases' in choice));

  // A rival can win a named case, only with a passing trial, while the default keeps the job
  const everyday = { task: 'Small update', criteria: 'Flags the defect', results: [a, b, c].map(s =>
    ({ id: s.id, observed: 'Flagged it', pass: true })) };
  const crossing = { task: 'Failure in two services', criteria: 'Traces each handoff',
    when: 'Failure crosses services', pick: a.id, results: [
      { id: a.id, observed: 'Traced both handoffs', pass: true },
      { id: b.id, observed: 'Stopped at the first service', pass: false },
      { id: c.id, observed: 'Asked for logs only', pass: false }] };
  const split = { ...review, members: [a.id, b.id, c.id], trials: [everyday, crossing] };
  const trySplit = (trials, fail) => run('save', { snapshot: run('scan').snapshot, groups: [{ ...split, trials }] }, fail);
  trySplit([everyday, { ...crossing, pick: c.id }], /cannot win/);
  trySplit([everyday, { ...crossing, pick: b.id }], /Case winner/);
  trySplit([everyday, { ...crossing, pick: 'missing' }], /Case winner/);
  trySplit([everyday, { ...crossing, when: undefined }], /Case winner/);
  trySplit([everyday, { ...crossing, pick: undefined }], /Case winner/);
  trySplit([everyday, crossing, { ...crossing, task: 'Same case again' }], /Case winner/);
  trySplit([crossing], /own trial/);
  trySplit(split.trials);
  const byCase = run('routes').routes.find(g => g.job === 'review');
  assert.equal(byCase.pick.id, b.id);
  assert.deepEqual(byCase.cases.map(({ when, pick, why }) => [when, pick.id, why]),
    [['Failure crosses services', a.id, 'Traced both handoffs']]);
  // Losing one special case does not disqualify a fallback for the rest of the job
  assert.deepEqual(byCase.alternatives.map(s => s.id), [a.id, c.id]);

  const snapshot = run('scan').snapshot;
  const writers = await Promise.all(['one', 'two'].map(why => new Promise(resolveWrite => {
    const child = execFile(process.execPath, [script, 'save', '--agent', 'codex'], options,
      (error, _, stderr) => resolveWrite(error ? stderr : 'saved'));
    child.stdin.end(JSON.stringify({ snapshot, groups: [{ ...review, why }] }));
  })));
  assert.equal(writers.filter(result => result === 'saved').length, 1);
  assert.match(writers.find(result => result !== 'saved'), /Stale|EEXIST/);
  assert.match(run('routes').routes.find(g => g.job === 'review').why, /^(one|two)$/);

  file(join(global, 'tests.md'), 'Changed instructions beside SKILL.md');
  // One edited skill holds back only the jobs it belongs to
  const partial = run('routes');
  assert.equal(partial.status, 'refresh-needed');
  assert.deepEqual(partial.routes.map(r => r.job), ['interview']);
  assert.deepEqual(partial.pending, { skills: ['review'], removed: 0, jobs: ['review'] });
  renameSync(join(global, 'tests.md'), join(root, 'old-notes'));
  assert.equal(run('routes').status, 'ready');
  file(join(global, 'references/new.md'), 'Changed constraints');
  assert.equal(run('routes').status, 'refresh-needed');
  const changed = run('scan');
  assert.deepEqual(changed.skills.filter(s => s.review).map(s => s.id), [a.id]);
  assert.deepEqual(changed.groups.filter(g => g.review).map(g => g.job), ['review']);
  run('save', { snapshot: changed.snapshot, groups: [] }, /Incomplete review/);
  skill(join(workspace, '.agents/skills/other'), 'other');
  run('save', { snapshot: changed.snapshot, groups: [review] }, /Stale/);
  renameSync(local, join(root, 'removed'));
  const removed = run('scan');
  assert.deepEqual(removed.removed, [b.id]);
  const afterRemoval = run('routes');
  assert.equal(afterRemoval.status, 'refresh-needed');
  assert.deepEqual(afterRemoval.routes.map(r => r.job), ['interview']);
  assert.deepEqual(afterRemoval.pending, { skills: ['other', 'review'], removed: 1, jobs: ['review'] });
  const fallback = { job: 'review', members: [a.id], pick: a.id, why: 'Only remaining provider' };
  const other = removed.skills.find(s => s.name === 'other').id;
  run('save', { snapshot: removed.snapshot, groups: [fallback], excluded: [{ id: other, why: 'No host support' }] });
  assert.deepEqual(run('routes').routes.map(r => r.pick.name), ['interview', 'review']);
  assert.equal(run('routes').routes[1].pick.provider, 'team/tools');
  file(scan.profile, '');
  run('routes', undefined, /JSON/);
  assert.equal(readFileSync(scan.profile).length, 0);

  // Ancestor workspace discovery under $HOME stops before $HOME and preserves closest-first precedence
  rmSync(join(global, 'references/new.md'));
  const work = join(root, 'Work');
  const childRepo = join(work, 'Repo');
  const opsSource = join(work, 'shared-context/skills/team-ops');
  const sharedAlias = join(work, 'shared-context/skills/shared-alias');
  mkdirSync(childRepo, { recursive: true });
  file(join(work, '.agent'), 'regular file, not a directory');
  skill(opsSource, 'team-ops');
  mkdirSync(join(work, '.agents/skills'), { recursive: true });
  mkdirSync(join(work, '.claude/skills'), { recursive: true });
  symlinkSync(opsSource, join(work, '.agents/skills/team-ops'), 'dir');
  symlinkSync(opsSource, join(work, '.claude/skills/team-ops'), 'dir');
  skill(join(work, '.claude/skills/work-claude-only'), 'work-claude-only');
  // $HOME projectDir must never be collected as workspace (neither from child nor from $HOME itself)
  skill(join(root, '.agent/skills/home-agent-dir'), 'home-agent-dir');
  skill(join(root, '.opencode/skills/home-opencode-dir'), 'home-opencode-dir');

  // From $HOME itself, $HOME/.agents/skills stays shared and $HOME projectDirs are not workspace skills
  const homeScan = run('scan', undefined, null, 'antigravity', [], root);
  assert.equal(homeScan.profile, join(root, '.agents/ask-raihan/antigravity.json'));
  assert(!homeScan.skills.some(s => s.scope === 'workspace'));
  assert(!homeScan.skills.some(s => s.name === 'home-agent-dir'));
  assert.equal(homeScan.skills.find(s => s.name === 'review').scope, 'shared');

  // From $HOME/Work/Repo with no direct .agents/skills, ancestor team-ops is discovered as workspace
  const inherited = run('routes', undefined, null, 'codex', [], childRepo);
  assert.equal(inherited.status, 'refresh-needed');
  assert.deepEqual(inherited.pending, { skills: ['team-ops'], removed: 0, jobs: [] });
  assert.deepEqual(inherited.routes.map(r => r.job), defaults.map(g => g.job));
  const ancestorScan = run('scan', undefined, null, 'codex', [], childRepo);
  assert.notEqual(ancestorScan.profile, base.profile);
  assert.equal(ancestorScan.skills.find(s => s.name === 'review').scope, 'shared');
  const inheritedOps = ancestorScan.skills.find(s => s.name === 'team-ops');
  assert(inheritedOps && inheritedOps.scope === 'workspace' && inheritedOps.provider === 'workspace');
  assert.deepEqual(ancestorScan.skills.filter(s => s.review).map(s => s.name), ['team-ops']);
  assert.deepEqual(ancestorScan.groups.map(g => g.job), defaults.map(g => g.job));
  assert.equal(run('save', {
    snapshot: ancestorScan.snapshot,
    groups: [{ job: 'team-ops', members: [inheritedOps.id], pick: inheritedOps.id, why: 'Work ancestor runbook' }],
  }, null, 'codex', [], childRepo).jobs, 3);
  const childRoutes = run('routes', undefined, null, 'codex', [], childRepo);
  assert.equal(childRoutes.status, 'ready');
  assert.equal(childRoutes.routes.find(r => r.job === 'team-ops').pick.scope, 'workspace');
  assert.equal(readFileSync(base.profile, 'utf8'), original);

  // Antigravity sees ancestor .agents/skills/team-ops, skips $HOME/.agent/skills and Work/.claude/skills;
  // Claude Code deduplicates symlinked Work/.agents/skills + Work/.claude/skills to one team-ops
  const agAncestor = run('scan', undefined, null, 'antigravity', [], childRepo);
  assert.deepEqual(agAncestor.skills.filter(s => s.scope === 'workspace').map(s => s.name), ['team-ops']);
  assert(!agAncestor.skills.some(s => s.name === 'home-agent-dir'));
  const claudeAncestor = run('scan', undefined, null, 'claude-code', [], childRepo);
  assert.deepEqual(claudeAncestor.skills.filter(s => s.scope === 'workspace').map(s => s.name).sort(),
    ['team-ops', 'work-claude-only']);
  const ocAncestor = run('scan', undefined, null, 'opencode', [], childRepo);
  assert(!ocAncestor.skills.some(s => s.name === 'home-opencode-dir'));

  // Closest-first precedence on shared symlink target (basename fallback) + distinct same-name copies keep distinct IDs
  file(join(sharedAlias, 'SKILL.md'), '---\ndescription: Nameless target\n---\nBody\n');
  mkdirSync(join(childRepo, '.agents/skills'), { recursive: true });
  symlinkSync(sharedAlias, join(work, '.agents/skills/parent-alias'), 'dir');
  symlinkSync(sharedAlias, join(childRepo, '.agents/skills/child-alias'), 'dir');
  skill(join(childRepo, '.agents/skills/team-ops-local'), 'team-ops');
  const precedenceScan = run('scan', undefined, null, 'antigravity', [], childRepo);
  assert(precedenceScan.skills.some(s => s.name === 'child-alias' && s.scope === 'workspace'));
  assert(!precedenceScan.skills.some(s => s.name === 'parent-alias'));
  const sameNameOps = precedenceScan.skills.filter(s => s.name === 'team-ops');
  assert.equal(sameNameOps.length, 2);
  assert.notEqual(sameNameOps[0].id, sameNameOps[1].id);

  // Workspace outside $HOME walks ancestors cleanly without looping or misclassifying $HOME skills
  const extWork = join(outside, 'Org');
  const extRepo = join(extWork, 'Service');
  mkdirSync(extRepo, { recursive: true });
  skill(join(extWork, '.agents/skills/org-ops'), 'org-ops');
  skill(join(extRepo, '.agents/skills/service-ops'), 'service-ops');
  const extScan = run('scan', undefined, null, 'antigravity', [], extRepo);
  assert.deepEqual(extScan.skills.filter(s => s.scope === 'workspace').map(s => s.name).sort(),
    ['org-ops', 'service-ops']);
  assert.equal(extScan.skills.find(s => s.name === 'review').scope, 'shared');
  assert(!extScan.skills.some(s => s.name === 'home-agent-dir'));

  console.log('[curation] inventory, comparison, reuse, refresh, isolation, ancestor walk and write conflicts OK');
} finally {
  rmSync(root, { recursive: true, force: true });
  rmSync(outside, { recursive: true, force: true });
}
