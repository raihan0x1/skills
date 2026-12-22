import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cli = join(import.meta.dirname, '../skills/ask-raihan/scripts/maintain.mjs');
const home = mkdtempSync(join(tmpdir(), 'ask-maintenance-'));
const repo = join(home, 'upstream');
const bin = join(home, 'bin');
const shared = join(home, '.agents', 'skills');
const lock = join(home, '.agents', '.skill-lock.json');
/** @type {NodeJS.ProcessEnv} */
const env = { ...process.env, PATH: process.env.PATH, HOME: home, CODEX_HOME: join(home, '.codex'), TMPDIR: home,
  GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' };
const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
const read = file => readFileSync(file, 'utf8');
const tool = (name, script) => writeFileSync(join(bin, name), script, { mode: 0o700 });

function run(args, input = undefined, error = undefined) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: home, env: { ...env, PATH: bin + ':' + env.PATH }, encoding: 'utf8', input: JSON.stringify(input),
  });
  if (error) {
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, error);
  } else {
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
}

function skill(name, body, pack = 'pack') {
  const dir = join(repo, pack, 'skills', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name} # manifest\ndescription: Test ${name}\n---\n${body}\n`);
  return dir;
}

function commit(message) {
  git('add', '.');
  git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.org', 'commit', '-qm', message);
  return git('rev-parse', 'HEAD');
}

try {
  for (const dir of [repo, bin, shared]) mkdirSync(dir, { recursive: true });
  // Redirect Git's network boundary to a real, two-revision local repository.
  // Also prove lazy promisor `read-tree -u` inherits user HOME / GIT_CONFIG_GLOBAL (not /dev/null).
  tool('git', `#!/bin/sh
PATH="${env.PATH}"
export GIT_ALLOW_PROTOCOL=file
case " $* " in
  *" read-tree "*" -u "*)
    if [ "$HOME" != "${home}" ] || [ "$GIT_CONFIG_GLOBAL" != "${env.GIT_CONFIG_GLOBAL}" ]; then
      echo "read-tree -u stripped user git config" >&2
      exit 99
    fi
    ;;
esac
exec git -c url."file://${repo}".insteadOf=https://github.com/team/tools.git "$@"
`);
  git('init', '-q');
  const old = skill('review', 'Old instructions');
  cpSync(old, join(shared, 'review'), { recursive: true });
  skill('optional', 'Already available');
  const base = commit('installed');
  const entry = { source: 'team/tools', sourceType: 'github', commit: base,
    skillPath: 'pack/skills/review/SKILL.md', skillFolderHash: git('rev-parse', base + ':pack/skills/review') };
  const original = JSON.stringify({ version: 3, skills: { review: entry } });
  const missing = run(['audit', '--agent', 'codex', '--skill', 'review']);
  assert.equal(missing.scanned, 0);
  assert.match(missing.blocked[0].reason, /No global skills lock/);
  writeFileSync(lock, original);
  writeFileSync(join(old, 'guide.md'), 'Same SKILL.md, changed reference');
  skill('newcomer', 'New release');
  skill('unrelated', 'Another pack', 'sibling');
  const head = commit('release');

  const report = run(['check']);
  assert.deepEqual(report.skills.map(s => [s.name, s.status]).sort(), [
    ['newcomer', 'new'], ['optional', 'available'], ['review', 'changed'],
  ]);
  assert.equal(report.skills[0].commit, head);
  assert.deepEqual(report.blocked, []);
  assert.equal(read(lock), original);
  run(['check', '--source', 'user/no-repo'], undefined, /not tracked/);
  run(['check', '--source', ''], undefined, /source/);
  run(['check', '--skill', 'review'], undefined, /check/);
  run(['audit', '--agent', 'codex', '--skill', ''], undefined, /skill/);
  run(['update', '--agent', 'codex', '--add'], {}, /--skill/);
  run(['update', '--agent', 'codex', '--link', 'opencode'], {}, /--add/);
  run(['update', '--agent', 'codex', '--source', 'team/tools', '--source', 'other/repo'], {}, /Duplicate/);
  writeFileSync(join(shared, 'review', 'local.md'), 'local edit');
  assert.equal(run(['check']).skills.find(s => s.name === 'review').status, 'local-change');
  rmSync(join(shared, 'review', 'local.md'));
  writeFileSync(lock, JSON.stringify({ version: 3, skills: { review: { ...entry, skillFolderHash: 'a'.repeat(64) } } }));
  assert.equal(run(['check']).skills.find(s => s.name === 'review').status, 'changed');
  writeFileSync(lock, original);
  console.log('[maintenance] check separated changed, new and previously available skills');

  const scope = ['--agent', 'codex', '--source', 'team/tools'];
  run(['update', ...scope, '--skill', 'newcomer', '--add', '--link', 'unknown'], {}, /Unknown agent/);
  tool('skillspector', `#!/usr/bin/env node
const assert = require('node:assert/strict');
const [action, dir, ...options] = process.argv.slice(2);
assert.equal(action, 'scan');
assert.deepEqual(options, ['--no-llm', '--format', 'json']);
const files = require('node:fs').readdirSync(dir);
const partial = process.env.TEST_PARTIAL && dir.endsWith('/review');
console.log(JSON.stringify({
  skill: { source: dir }, metadata: { llm_requested: false }, execution_successful: true,
  analysis_completeness: { is_complete: !partial, scanned_components: files.length - (partial ? 1 : 0), total_components: files.length },
  components: files.map(path => ({ path })), issues: partial ? [{severity: 'HIGH'}] : [],
  risk_assessment: { max_issue_severity: partial ? 'HIGH' : 'NONE' }
}));
`);
  const audit = run(['audit', ...scope]);
  assert.equal(audit.scanned, 2);
  assert.equal(audit.candidates.length, 2);
  assert.deepEqual(audit.blocked, []);
  const review = audit.candidates.find(s => s.name === 'review');
  assert.equal(read(join(review.dir, 'guide.md')), 'Same SKILL.md, changed reference');
  assert.equal(JSON.parse(read(review.report)).execution_successful, true);
  assert.equal(read(lock), original);
  console.log('[maintenance] audit staged and scanned every candidate without installing');

  const update = ['update', ...scope];
  const evidence = {
    snapshot: audit.snapshot,
    reviews: audit.candidates.map(({ name }) => ({ name, decision: name === 'review' ? 'update' : 'keep',
      security: 'Only instructions and a reference', dependencies: 'No tools required',
      overlap: 'Same job as the installed review', why: 'Adds a concrete regression check',
      trial: { task: 'Review a stale write', criteria: 'Mention the missing version check',
        incumbent: 'Missed stale write', candidate: 'Identified the stale write and a test', wins: true },
    })),
  };
  run(update, { ...evidence, reviews: [] }, /Incomplete review/);
  run(update, { ...evidence, snapshot: 'old' }, /Stale/);
  run(update, { ...evidence, reviews: evidence.reviews.map(r => ({ ...r, trial: null })) }, /comparison/);
  const installed = [...scope, '--skill', 'review'];
  const changed = run(['audit', ...installed]);
  const onlyReview = { snapshot: changed.snapshot, reviews: evidence.reviews.filter(r => r.name === 'review') };
  run(['update', ...installed, '--add'], onlyReview, /--add/);
  for (const policy of [{ ref: base }, { installMode: 'copy' }]) {
    writeFileSync(lock, JSON.stringify({ version: 3, skills: { review: { ...entry, ...policy } } }));
    const limited = run(['audit', ...installed]);
    run(['update', ...installed], { ...onlyReview, snapshot: limited.snapshot }, /pinned|copied/);
  }
  writeFileSync(lock, original);
  assert.equal(run(update, { ...evidence, reviews: evidence.reviews.map(r => ({ ...r, decision: 'keep' })) }).status, 'unchanged');
  env.TEST_PARTIAL = '1';
  const partial = run(['audit', ...scope]);
  assert.equal(partial.scanned, 2);
  assert.equal(partial.candidates.find(s => s.name === 'review').severity, 'HIGH');
  assert.match(partial.blocked[0].reason, /incomplete.*HIGH/i);
  run(update, { ...evidence, snapshot: partial.snapshot }, /Blocked/);
  delete env.TEST_PARTIAL;
  writeFileSync(join(shared, 'review', 'extra.md'), 'unreviewed local edit');
  run(update, evidence, /Stale/);
  rmSync(join(shared, 'review', 'extra.md'));
  assert.equal(read(lock), original);

  // Only the CLI boundary is simulated. The real updater must verify the staged lock and bytes.
  const manifest = { ...entry, commit: head, ref: head, skillFolderHash: git('rev-parse', head + ':pack/skills/review') };
  const extra = { ...manifest, skillPath: 'pack/skills/newcomer/SKILL.md',
    skillFolderHash: git('rev-parse', head + ':pack/skills/newcomer') };
  tool('npx', `#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('node:fs');
const root = process.env.HOME;
assert.notEqual(root, ${JSON.stringify(home)});
const name = process.argv[8];
const receipts = ${JSON.stringify({ review: manifest, newcomer: extra })};
assert.ok(Object.hasOwn(receipts, name));
assert.deepEqual(process.argv.slice(2), ['--offline', '--no-install', 'skills', 'add',
  'https://github.com/team/tools/tree/${head}/pack/skills/' + name, '--skill', name, '-g',
  '-a', 'antigravity', 'claude-code', 'codex', 'opencode', '--symlink', '-y', '--no-config', '--no-telemetry']);
fs.cpSync(${JSON.stringify(join(repo, 'pack/skills'))} + '/' + name, root + '/.agents/skills/' + name, { recursive: true });
fs.writeFileSync(root + '/.agents/.skill-lock.json', JSON.stringify({ version: 3, skills: { [name]: receipts[name] } }));
`);
  writeFileSync(lock + '.lock', 'another writer');
  run(update, evidence, /EEXIST/);
  assert.equal(read(lock + '.lock'), 'another writer');
  rmSync(lock + '.lock');
  writeFileSync(join(old, 'guide.md'), 'installer returned different bytes');
  run(update, evidence, /does not match/);
  writeFileSync(join(old, 'guide.md'), 'Same SKILL.md, changed reference');
  assert.equal(read(lock), original);
  assert.equal(existsSync(join(shared, 'review/guide.md')), false);
  const applied = run(update, evidence);
  assert.deepEqual(applied.updated, ['review']);
  assert.equal(applied.status, 'setup-required');
  assert.equal(JSON.parse(read(lock)).skills.review.commit, head);
  assert.equal(JSON.parse(read(lock)).skills.review.ref, undefined);
  assert.equal(read(join(shared, 'review/guide.md')), 'Same SKILL.md, changed reference');
  assert.equal(existsSync(join(shared, 'newcomer')), false);
  assert.equal(read(join(applied.backup, '.skill-lock.json')), original);
  assert.equal(read(join(applied.backup, 'review/SKILL.md')), read(join(old, 'SKILL.md')));
  assert.equal(run(['check']).skills.find(s => s.name === 'review').status, 'current');
  console.log('[maintenance] update required fresh evidence and installed only the selected revision');

  const named = [...scope, '--skill', 'newcomer'];
  const selection = run(['audit', ...named]);
  const add = { snapshot: selection.snapshot, reviews: [{
    name: 'newcomer', decision: 'add', overlap: 'none', security: 'Only Markdown',
    dependencies: 'No external commands', why: 'Fills the missing export job',
  }] };
  run(['update', ...named], add, /--add/);
  const explicit = ['update', ...named, '--add', '--link', 'claude-code', '--link', 'antigravity'];
  const before = read(lock);
  const claude = join(home, '.claude/skills/newcomer');
  const gemini = join(home, '.gemini/config/skills/newcomer');
  mkdirSync(join(home, '.gemini/config/skills'), { recursive: true });
  writeFileSync(gemini, 'preserve me');
  run(explicit, add, /EEXIST/);
  assert.equal(read(lock), before);
  assert.equal(read(gemini), 'preserve me');
  assert(!existsSync(claude) && !existsSync(join(shared, 'newcomer')));
  rmSync(gemini);
  assert.deepEqual(run(explicit, add).updated, ['newcomer']);
  for (const dir of [claude, gemini, join(shared, 'newcomer')]) {
    assert.match(read(join(dir, 'SKILL.md')), /New release/);
  }
  assert.equal(JSON.parse(read(lock)).skills.newcomer.ref, undefined);
  assert.equal(JSON.parse(read(lock)).skills.review.commit, head);
  console.log('[maintenance] named addition rolled back a link conflict and preserved other skills');

  const beforeRelease = run(['audit', ...installed]);
  const linked = skill('linked', 'Invalid bundle');
  symlinkSync('../review/guide.md', join(linked, 'external.md'));
  skill('ambiguous', 'Invalid source path', 'pack/skills/ref?query');
  writeFileSync(join(old, 'guide.md'), 'A newer upstream commit');
  commit('another release');
  const latest = run(['audit', ...scope]);
  assert.equal(latest.candidates.length, 3);
  assert.equal(latest.scanned, 1);
  assert.deepEqual(latest.blocked.map(b => b.name).sort(), ['ambiguous', 'linked']);
  run(['update', ...installed], { ...onlyReview, snapshot: beforeRelease.snapshot }, /Stale/);
  assert.equal(JSON.parse(read(lock)).skills.review.commit, head);
  console.log('[maintenance] unsafe upstream paths, links and outdated reviews were rejected');
} finally {
  rmSync(home, { recursive: true, force: true });
}
