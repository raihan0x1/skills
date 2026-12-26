#!/usr/bin/env node
// Behavioral tests for Hanster Suite Wave 1: check-suite, codebase-map, dual-protocol guard hooks, and 4-agent installer.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkSuite } from './check-suite.mjs';
import { buildCodebaseMap } from './codebase-map.mjs';
import { runInstall } from './install.mjs';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const results = [];

function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error(`  FAIL  ${name}\n        ${err.message}`);
  }
}

function runHook(scriptRel, payload, envExtra = {}) {
  const out = execFileSync(process.execPath, [join(REPO_ROOT, scriptRel)], {
    input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    encoding: 'utf8',
    env: { ...process.env, ...envExtra },
  });
  return JSON.parse(out.trim());
}

console.log('Running Hanster Suite tests...');

test('check-suite invariants pass on repository', () => {
  const res = checkSuite(REPO_ROOT);
  assert.equal(res.ok, true, `Errors:\n${res.errors.join('\n')}`);
  assert.deepEqual(res.shipped, [
    'ask-hanster', 'blueprint', 'checkup', 'compass', 'evolve', 'forge',
    'launch', 'prove', 'recast', 'repro', 'setup-hanster', 'slice',
    'verdict', 'xray',
  ]);
});

test('codebase-map extracts multi-language symbols, prioritizes shared dirs, and skips tests/node_modules', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hanster-map-'));
  try {
    mkdirSync(join(dir, 'src/utils'), { recursive: true });
    mkdirSync(join(dir, 'src/features'), { recursive: true });
    mkdirSync(join(dir, 'node_modules/pkg'), { recursive: true });
    mkdirSync(join(dir, 'tests'), { recursive: true });

    writeFileSync(join(dir, 'src/utils/format.ts'), 'export function formatMoney(n: number) { return String(n); }\nexport const CURRENCY = "IDR";\n');
    writeFileSync(join(dir, 'src/features/orders.py'), 'def create_order(items):\n    pass\nclass OrderRepo:\n    pass\n');
    writeFileSync(join(dir, 'src/features/engine.rs'), 'pub fn compute_total() {}\npub struct Cart {}\npub(crate) fn internal_helper() {}\n');
    mkdirSync(join(dir, '.recast/mockups'), { recursive: true });
    writeFileSync(join(dir, '.recast/mockups/preview.js'), 'export function shouldSkipRecastMockup() {}\n');
    writeFileSync(join(dir, 'node_modules/pkg/index.js'), 'export function shouldSkipVendor() {}\n');
    writeFileSync(join(dir, 'tests/order.test.ts'), 'export function shouldSkipTest() {}\n');

    const map = buildCodebaseMap(dir);
    assert.match(map, /src\/utils\/: formatMoney, CURRENCY/);
    const featLine = map.split('\n').find((l) => l.startsWith('src/features/:')) || '';
    for (const sym of ['create_order', 'OrderRepo', 'compute_total', 'Cart', 'internal_helper']) {
      assert.match(featLine, new RegExp(`\\b${sym}\\b`), `Expected ${sym} in "${featLine}"`);
    }
    assert.doesNotMatch(map, /shouldSkipVendor/);
    assert.doesNotMatch(map, /shouldSkipTest/);
    assert.doesNotMatch(map, /shouldSkipRecastMockup/);
    assert.ok(map.indexOf('src/utils/') < map.indexOf('src/features/'), 'shared dir should appear before feature dir');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('guard-secrets blocks sensitive files and allows safe templates in BOTH Antigravity and Claude/Codex protocols', () => {
  // Antigravity Read .env -> deny
  const agyEnv = runHook('hooks/guard-secrets.mjs', {
    conversationId: 'c1',
    cwd: REPO_ROOT,
    toolCall: { name: 'read_file', args: { Path: '/app/.env.local' } },
  });
  assert.equal(agyEnv.decision, 'deny');

  // Antigravity Read .env.example -> allow ({})
  const agyExample = runHook('hooks/guard-secrets.mjs', {
    conversationId: 'c1',
    cwd: REPO_ROOT,
    toolCall: { name: 'read_file', args: { Path: '/app/.env.example' } },
  });
  assert.deepEqual(agyExample, {});

  // Claude Code Bash cat ~/.ssh/id_ed25519 -> deny
  const ccSsh = runHook('hooks/guard-secrets.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: 'cat ~/.ssh/id_ed25519' },
  });
  assert.equal(ccSsh.hookSpecificOutput?.permissionDecision, 'deny');

  // Claude Code Bash cat .env -> deny
  const ccEnv = runHook('hooks/guard-secrets.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: 'cat .env | head -5' },
  });
  assert.equal(ccEnv.hookSpecificOutput?.permissionDecision, 'deny');

  // Inline python/node script reading .env -> deny; .env.example -> allow
  const pyEnv = runHook('hooks/guard-secrets.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: "python3 -c \"print(open('.env').read())\"" },
  });
  assert.equal(pyEnv.hookSpecificOutput?.permissionDecision, 'deny');

  const nodeEnv = runHook('hooks/guard-secrets.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: "node -e \"fs.readFileSync('.env.local')\"" },
  });
  assert.equal(nodeEnv.hookSpecificOutput?.permissionDecision, 'deny');

  const pyExample = runHook('hooks/guard-secrets.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: "python3 -c \"open('.env.example').read()\"" },
  });
  assert.deepEqual(pyExample, {});

  // Claude Code Bash normal test run -> allow
  const ccNormal = runHook('hooks/guard-secrets.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: 'npm test' },
  });
  assert.deepEqual(ccNormal, {});

  // Malformed stdin fails open
  const malformed = runHook('hooks/guard-secrets.mjs', '{not json');
  assert.deepEqual(malformed, {});
});

test('guard-delete-outside hard-denies catastrophic paths, asks on Antigravity/Claude (denies on Codex) for outside paths, and allows workspace/temp subpaths', () => {
  const ws = mkdtempSync(join(tmpdir(), 'hanster-ws-'));
  try {
    const catastrophic = ['rm -rf /', 'rm -rf ~', 'FOO=1 rm -rf ~', 'find / -name foo -delete', 'rm -rf .'];
    for (const cmd of catastrophic) {
      const agy = runHook('hooks/guard-delete-outside.mjs', {
        conversationId: 'c1',
        cwd: ws,
        toolCall: { name: 'run_command', args: { CommandLine: cmd } },
      });
      assert.equal(agy.decision, 'deny', `Expected Antigravity hard deny for: ${cmd}`);

      const cc = runHook('hooks/guard-delete-outside.mjs', {
        cwd: ws,
        tool_name: 'Bash',
        tool_input: { command: cmd },
      });
      assert.equal(cc.hookSpecificOutput?.permissionDecision, 'deny', `Expected Claude hard deny for: ${cmd}`);
    }

    const askOutside = ['rm -rf ../escape-dir', 'cd .. && rm -rf sibling', 'git -C /var clean -fd', 'rm -rf /tmp'];
    for (const cmd of askOutside) {
      const agy = runHook('hooks/guard-delete-outside.mjs', {
        conversationId: 'c1',
        cwd: ws,
        toolCall: { name: 'run_command', args: { CommandLine: cmd } },
      });
      assert.equal(agy.decision, 'force_ask', `Expected Antigravity force_ask for: ${cmd}`);

      const cc = runHook('hooks/guard-delete-outside.mjs', {
        cwd: ws,
        tool_name: 'Bash',
        tool_input: { command: cmd },
      });
      assert.equal(cc.hookSpecificOutput?.permissionDecision, 'ask', `Expected Claude ask for: ${cmd}`);

      const codex = runHook(
        'hooks/guard-delete-outside.mjs',
        { cwd: ws, tool_name: 'Bash', tool_input: { command: cmd } },
        { HANSTER_HOOK_CLIENT: 'codex' }
      );
      assert.equal(codex.hookSpecificOutput?.permissionDecision, 'deny', `Expected Codex deny (never fail-open) for: ${cmd}`);
    }

    // Explicit env opt-in allows non-catastrophic outside delete
    const optIn = runHook(
      'hooks/guard-delete-outside.mjs',
      { cwd: ws, tool_name: 'Bash', tool_input: { command: 'rm -rf ../escape-dir' } },
      { HANSTER_ALLOW_OUTSIDE_DELETE: '1' }
    );
    assert.deepEqual(optIn, {});

    const allowed = [
      'rm -rf dist/output',
      `rm -rf ${join(tmpdir(), 'hanster-safe-temp-child')}`,
      'git status',
    ];
    for (const cmd of allowed) {
      const agy = runHook('hooks/guard-delete-outside.mjs', {
        conversationId: 'c1',
        cwd: ws,
        toolCall: { name: 'run_command', args: { CommandLine: cmd } },
      });
      assert.deepEqual(agy, {}, `Expected allow for: ${cmd}`);
    }
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test('guard-protected-push prompts on Antigravity/Claude, denies on Codex, respects opt-in, and allows feature branches', () => {
  const guarded = [
    'git push --force origin feat/x',
    'git push -f',
    'FOO=1 git push -f origin feat/x',
    'rtk git push origin main',
    'rtk bypass git push --force origin feat/x',
    'rtk proxy git push origin main',
    'git push origin main',
    'git push origin HEAD:refs/heads/master',
    'git push origin +feat/x',
  ];
  for (const cmd of guarded) {
    const agy = runHook('hooks/guard-protected-push.mjs', {
      conversationId: 'c1',
      cwd: REPO_ROOT,
      toolCall: { name: 'run_command', args: { CommandLine: cmd } },
    });
    assert.equal(agy.decision, 'force_ask', `Expected Antigravity force_ask for: ${cmd}`);

    const cc = runHook('hooks/guard-protected-push.mjs', {
      cwd: REPO_ROOT,
      tool_name: 'Bash',
      tool_input: { command: cmd },
    });
    assert.equal(cc.hookSpecificOutput?.permissionDecision, 'ask', `Expected Claude ask for: ${cmd}`);

    const codex = runHook(
      'hooks/guard-protected-push.mjs',
      { cwd: REPO_ROOT, tool_name: 'Bash', tool_input: { command: cmd } },
      { HANSTER_HOOK_CLIENT: 'codex' }
    );
    assert.equal(codex.hookSpecificOutput?.permissionDecision, 'deny', `Expected Codex deny for: ${cmd}`);
  }

  // Cross-OS Codex auto-detection via transcript_path (macOS/Linux + Windows paths) & --client codex CLI flag
  for (const tp of ['/home/user/.codex/sessions/t.jsonl', 'C:\\Users\\dev\\.codex\\sessions\\t.jsonl']) {
    const autoCodex = runHook('hooks/guard-protected-push.mjs', {
      cwd: REPO_ROOT,
      transcript_path: tp,
      tool_name: 'Bash',
      tool_input: { command: 'git push origin main' },
    });
    assert.equal(autoCodex.hookSpecificOutput?.permissionDecision, 'deny', `Expected Codex auto-deny for transcript_path: ${tp}`);
  }
  const flagCodex = JSON.parse(
    execFileSync(process.execPath, [join(REPO_ROOT, 'hooks/guard-protected-push.mjs'), '--client', 'codex'], {
      input: JSON.stringify({ cwd: REPO_ROOT, tool_name: 'Bash', tool_input: { command: 'git push origin main' } }),
      encoding: 'utf8',
    }).trim()
  );
  assert.equal(flagCodex.hookSpecificOutput?.permissionDecision, 'deny');

  // Feature branch push allowed
  const feat = runHook('hooks/guard-protected-push.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: 'git push -u origin feat/hanster-wave1' },
  });
  assert.deepEqual(feat, {});

  // Bare `git push` while checked out on main -> ask (Claude) / deny (Codex); on feature branch -> allow
  const gitMainDir = mkdtempSync(join(tmpdir(), 'hanster-git-main-'));
  const gitFeatDir = mkdtempSync(join(tmpdir(), 'hanster-git-feat-'));
  try {
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: gitMainDir });
    execFileSync('git', ['init', '-q', '-b', 'feat/x'], { cwd: gitFeatDir });
    const bareMain = runHook('hooks/guard-protected-push.mjs', {
      cwd: gitMainDir,
      tool_name: 'Bash',
      tool_input: { command: 'git push' },
    });
    assert.equal(bareMain.hookSpecificOutput?.permissionDecision, 'ask');

    const bareMainCodex = runHook(
      'hooks/guard-protected-push.mjs',
      { cwd: gitMainDir, tool_name: 'Bash', tool_input: { command: 'git push' } },
      { HANSTER_HOOK_CLIENT: 'codex' }
    );
    assert.equal(bareMainCodex.hookSpecificOutput?.permissionDecision, 'deny');

    const bareFeat = runHook('hooks/guard-protected-push.mjs', {
      cwd: gitFeatDir,
      tool_name: 'Bash',
      tool_input: { command: 'git push' },
    });
    assert.deepEqual(bareFeat, {});
  } finally {
    rmSync(gitMainDir, { recursive: true, force: true });
    rmSync(gitFeatDir, { recursive: true, force: true });
  }

  // Explicit hook process env opt-in allows main push
  const mainOptIn = runHook(
    'hooks/guard-protected-push.mjs',
    { cwd: REPO_ROOT, tool_name: 'Bash', tool_input: { command: 'git push origin main' } },
    { HANSTER_ALLOW_MAIN_PUSH: '1' }
  );
  assert.deepEqual(mainOptIn, {});
});

test('session-context emits valid Antigravity and Claude/Codex payloads', () => {
  const agy = runHook('hooks/session-context.mjs', {
    conversationId: 'c1',
    cwd: REPO_ROOT,
    workspacePaths: [REPO_ROOT],
  });
  assert.ok(Array.isArray(agy.injectSteps), 'Antigravity SessionStart must emit injectSteps');
  assert.match(agy.injectSteps[0].systemMessage.systemMessage, /Codebase map/);

  const cc = runHook('hooks/session-context.mjs', { cwd: REPO_ROOT });
  assert.equal(cc.hookSpecificOutput?.hookEventName, 'SessionStart');
  assert.match(cc.hookSpecificOutput?.additionalContext, /Codebase map/);
});

test('install.mjs roundtrip links all 4 agents, backs up existing files, preserves Tool Skills, and cleanly uninstalls', () => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'hanster-home-'));
  try {
    // Seed an external Tool Skill (ardia), an existing copied recast dir, and an existing global AGENTS.md
    const extSkillDir = join(fakeHome, '.agents/skills/ardia');
    mkdirSync(extSkillDir, { recursive: true });
    writeFileSync(join(extSkillDir, 'SKILL.md'), '# external tool skill\n');

    const oldRecastDir = join(fakeHome, '.agents/skills/recast');
    mkdirSync(oldRecastDir, { recursive: true });
    writeFileSync(join(oldRecastDir, 'SKILL.md'), '# old copied recast\n');

    mkdirSync(join(fakeHome, '.codex'), { recursive: true });
    writeFileSync(join(fakeHome, '.codex/AGENTS.md'), '# old codex rules\n');
    mkdirSync(join(fakeHome, '.claude'), { recursive: true });
    writeFileSync(
      join(fakeHome, '.claude/settings.json'),
      JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'rtk hook claude' }] }] } }, null, 2)
    );
    mkdirSync(join(fakeHome, '.gemini/config'), { recursive: true });
    writeFileSync(
      join(fakeHome, '.gemini/config/hooks.json'),
      JSON.stringify({ 'orca-status': { PreInvocation: [{ type: 'command', command: 'echo ok' }] } }, null, 2)
    );

    // Dry-run changes nothing
    const dry = runInstall({ home: fakeHome, dryRun: true, withGlobalRule: true, withHooks: true });
    assert.equal(dry.skills.length, 14);
    assert.equal(existsSync(join(fakeHome, '.claude/skills/ask-hanster')), false);

    // Real install across all 4 agents + global rule + hooks
    const installed = runInstall({ home: fakeHome, withGlobalRule: true, withHooks: true });
    for (const p of [
      '.claude/skills/ask-hanster',
      '.claude/skills/setup-hanster',
      '.claude/skills/recast',
      '.agents/skills/ask-hanster',
      '.agents/skills/recast',
      '.gemini/config/skills/ask-hanster',
      '.config/opencode/skills/ask-hanster',
    ]) {
      assert.equal(lstatSync(join(fakeHome, p)).isSymbolicLink(), true, `Expected symlink at ${p}`);
    }
    // Verify hooks merged cleanly while preserving existing rtk & orca-status hooks
    const claudeCfg = JSON.parse(readFileSync(join(fakeHome, '.claude/settings.json'), 'utf8'));
    const claudePreCmds = claudeCfg.hooks.PreToolUse.flatMap((g) => g.hooks.map((h) => h.command));
    assert.ok(claudePreCmds.includes('rtk hook claude'), 'Existing rtk hook must be preserved');
    assert.ok(claudePreCmds.some((c) => c.includes('guard-secrets.mjs')), 'Hanster guard-secrets must be installed');
    const codexCfg = JSON.parse(readFileSync(join(fakeHome, '.codex/hooks.json'), 'utf8'));
    const codexPreCmds = codexCfg.hooks.PreToolUse.flatMap((g) => g.hooks.map((h) => h.command));
    assert.ok(codexPreCmds.some((c) => c.includes('--client codex')), 'Codex hooks must include --client codex');
    const agyCfg = JSON.parse(readFileSync(join(fakeHome, '.gemini/config/hooks.json'), 'utf8'));
    assert.ok(agyCfg['orca-status'] && agyCfg['hanster-suite'], 'Antigravity hooks must preserve orca-status and add hanster-suite');

    // Backups must live outside agent skill scan directories (no *.bak inside ~/.agents/skills/)
    const skillEntries = readdirSync(join(fakeHome, '.agents/skills'));
    assert.equal(skillEntries.some((n) => n.includes('.bak')), false, 'Backups must not sit inside skills scan dir');
    const ruleBackup = installed.actions.find((a) => a.dest === join(fakeHome, '.codex/AGENTS.md'))?.backup;
    const recastBackup = installed.actions.find((a) => a.dest === join(fakeHome, '.agents/skills/recast'))?.backup;
    assert.ok(ruleBackup && existsSync(ruleBackup), 'Old AGENTS.md must be backed up under ~/.hanster-backups');
    assert.equal(readFileSync(ruleBackup, 'utf8'), '# old codex rules\n');
    assert.ok(recastBackup && existsSync(join(recastBackup, 'SKILL.md')), 'Old recast dir must be backed up outside skills dir');

    // Idempotent second run reports 'ok'
    const rerun = runInstall({ home: fakeHome, withGlobalRule: true, withHooks: true });
    assert.ok(rerun.actions.every((a) => a.op === 'ok'), 'Second install run should converge with no changes');

    // Uninstall removes only Hanster symlinks & hooks and leaves ardia, rtk, and orca-status untouched
    runInstall({ home: fakeHome, uninstall: true, withGlobalRule: true, withHooks: true });
    assert.equal(existsSync(join(fakeHome, '.claude/skills/ask-hanster')), false);
    assert.equal(existsSync(join(fakeHome, '.agents/skills/ask-hanster')), false);
    assert.equal(existsSync(join(fakeHome, '.agents/skills/ardia/SKILL.md')), true, 'External Tool Skill ardia must stay untouched');
    const claudeAfter = JSON.parse(readFileSync(join(fakeHome, '.claude/settings.json'), 'utf8'));
    const claudeAfterCmds = claudeAfter.hooks.PreToolUse.flatMap((g) => g.hooks.map((h) => h.command));
    assert.deepEqual(claudeAfterCmds, ['rtk hook claude']);
    const agyAfter = JSON.parse(readFileSync(join(fakeHome, '.gemini/config/hooks.json'), 'utf8'));
    assert.ok(agyAfter['orca-status'] && !agyAfter['hanster-suite']);
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('guard-secrets catches Antigravity TargetFile/AbsolutePath aliases, Keychain dumps, service accounts, and .ssh archives', () => {
  const agyTargetFile = runHook('hooks/guard-secrets.mjs', {
    conversationId: 'c2',
    cwd: REPO_ROOT,
    toolCall: { name: 'edit_file', args: { TargetFile: '/app/.env.production' } },
  });
  assert.equal(agyTargetFile.decision, 'deny');

  const agyAbsPath = runHook('hooks/guard-secrets.mjs', {
    conversationId: 'c3',
    cwd: REPO_ROOT,
    toolCall: { name: 'view_file', args: { AbsolutePath: '/opt/example/.ssh/id_rsa' } },
  });
  assert.equal(agyAbsPath.decision, 'deny');

  const agyPypirc = runHook('hooks/guard-secrets.mjs', {
    conversationId: 'c4',
    cwd: REPO_ROOT,
    toolCall: { name: 'read_file', args: { Path: '/opt/example/.pypirc' } },
  });
  assert.equal(agyPypirc.decision, 'deny');

  for (const cmd of [
    'security find-generic-password -s typesafe-api-key -w',
    'cat ./secrets/service-account.json',
    'tar czf /tmp/keys.tgz ~/.ssh',
    'bash -c "cat .env"',
  ]) {
    const res = runHook('hooks/guard-secrets.mjs', {
      cwd: REPO_ROOT,
      tool_name: 'Bash',
      tool_input: { command: cmd },
    });
    assert.equal(res.hookSpecificOutput?.permissionDecision, 'deny', `Expected deny for: ${cmd}`);
  }

  // All 4 hooks must fail-open cleanly ({}) on empty or malformed stdin
  for (const hook of ['hooks/guard-secrets.mjs', 'hooks/guard-delete-outside.mjs', 'hooks/guard-protected-push.mjs', 'hooks/session-context.mjs']) {
    for (const bad of ['', '{broken json', 'null']) {
      assert.deepEqual(runHook(hook, bad), {}, `Expected {} fail-open for ${hook} on "${bad}"`);
    }
  }

  // Safe ~/.ssh/config and echo text mentioning ~/.ssh/config remain allowed
  for (const cmd of [
    'grep -i myhost ~/.ssh/config',
    'echo "=== Check ~/.ssh/config ===" && grep -i myhost ~/.ssh/config',
  ]) {
    assert.deepEqual(
      runHook('hooks/guard-secrets.mjs', { cwd: REPO_ROOT, tool_name: 'Bash', tool_input: { command: cmd } }),
      {},
      `Expected allow for safe ssh config command: ${cmd}`
    );
  }

  for (const cmd of [
    'python3 -c "import shutil; shutil.rmtree(\'/opt/outside/dir\')"',
    'node -e "require(\'fs\').rmSync(\'/opt/outside/dir\',{recursive:true})"',
    'bash -c "cd / && rm -rf opt"',
  ]) {
    const res = runHook('hooks/guard-delete-outside.mjs', {
      cwd: REPO_ROOT,
      tool_name: 'Bash',
      tool_input: { command: cmd },
    });
    assert.equal(res.hookSpecificOutput?.permissionDecision, 'ask', `Expected Claude ask for: ${cmd}`);
  }

  // Dry-run push to main must remain allowed; --mirror and sh -c force push must ask on Claude / deny on Codex
  const dryPush = runHook('hooks/guard-protected-push.mjs', {
    cwd: REPO_ROOT,
    tool_name: 'Bash',
    tool_input: { command: 'git push --dry-run origin main' },
  });
  assert.deepEqual(dryPush, {});

  for (const cmd of [
    'git push --mirror origin',
    'sh -c "git push --force origin feat"',
  ]) {
    const res = runHook('hooks/guard-protected-push.mjs', {
      cwd: REPO_ROOT,
      tool_name: 'Bash',
      tool_input: { command: cmd },
    });
    assert.equal(res.hookSpecificOutput?.permissionDecision, 'ask', `Expected Claude ask for: ${cmd}`);
  }

  const setupSkill = readFileSync(join(REPO_ROOT, 'skills/setup-hanster/SKILL.md'), 'utf8');
  for (const required of [
    'docs/agents/{domain,issue-tracker,triage-labels}.md',
    '.impeccable/',
    'skills-lock.json',
    '~/.hanster-backups/setup-hanster/',
    'Stop Point',
  ]) {
    assert.ok(setupSkill.includes(required), `setup-hanster/SKILL.md missing takeover contract phrase: ${required}`);
  }
});

const failed = results.filter((r) => !r.ok);
if (failed.length) {
  console.error(`\n${failed.length} of ${results.length} tests failed.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} Hanster Suite tests passed.`);
