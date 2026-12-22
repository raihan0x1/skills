import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'ask-raihan-'));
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
function run(action, input, fail, agent = 'codex', extra = []) {
  const result = spawnSync(process.execPath, [script, action, '--agent', agent, ...extra], {
    ...options, encoding: 'utf8', input: JSON.stringify(input),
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
  assert.equal(run('routes').status, 'setup-required');
  renameSync(join(global, 'tests.md'), join(root, 'old-notes'));
  assert.equal(run('routes').status, 'ready');
  file(join(global, 'references/new.md'), 'Changed constraints');
  assert.equal(run('routes').status, 'setup-required');
  const changed = run('scan');
  assert.deepEqual(changed.skills.filter(s => s.review).map(s => s.id), [a.id]);
  assert.deepEqual(changed.groups.filter(g => g.review).map(g => g.job), ['review']);
  run('save', { snapshot: changed.snapshot, groups: [] }, /Incomplete review/);
  skill(join(workspace, '.agents/skills/other'), 'other');
  run('save', { snapshot: changed.snapshot, groups: [review] }, /Stale/);
  renameSync(local, join(root, 'removed'));
  const removed = run('scan');
  assert.deepEqual(removed.removed, [b.id]);
  assert(!run('routes').routes);
  const fallback = { job: 'review', members: [a.id], pick: a.id, why: 'Only remaining provider' };
  const other = removed.skills.find(s => s.name === 'other').id;
  run('save', { snapshot: removed.snapshot, groups: [fallback], excluded: [{ id: other, why: 'No host support' }] });
  assert.deepEqual(run('routes').routes.map(r => r.pick.name), ['interview', 'review']);
  assert.equal(run('routes').routes[1].pick.provider, 'team/tools');
  file(scan.profile, '');
  run('routes', undefined, /JSON/);
  assert.equal(readFileSync(scan.profile).length, 0);
  console.log('[curation] inventory, comparison, reuse, refresh, isolation and write conflicts OK');
} finally {
  rmSync(root, { recursive: true, force: true });
}
