#!/usr/bin/env node
// Behavioral tests for Hanster Suite Wave 1: check-suite, codebase-map, dual-protocol guard hooks, and 4-agent installer.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import hansterGuards, { checkOpenCodeTool } from '../hooks/opencode-guards.mjs';
import { checkDeleteOutsideEvent } from '../hooks/guard-delete-outside.mjs';
import { checkProtectedPushEvent } from '../hooks/guard-protected-push.mjs';
import { checkSecretsEvent } from '../hooks/guard-secrets.mjs';
import { checkSuite } from './check-suite.mjs';
import { buildCodebaseMap } from './codebase-map.mjs';
import { runInstall } from './install.mjs';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const results = [];

async function test(name, fn) {
  try {
    await fn();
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

await test('check-suite invariants pass on repository', () => {
  const res = checkSuite(REPO_ROOT);
  assert.equal(res.ok, true, `Errors:\n${res.errors.join('\n')}`);
  assert.deepEqual(res.shipped, [
    'ask-hanster', 'blueprint', 'checkup', 'compass', 'evolve', 'forge',
    'launch', 'prove', 'recast', 'repro', 'setup-hanster', 'slice',
    'verdict', 'xray',
  ]);
});

await test('codebase-map extracts multi-language symbols, prioritizes shared dirs, and skips tests/node_modules', () => {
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

await test('guard-secrets blocks sensitive files and allows safe templates in BOTH Antigravity and Claude/Codex protocols', () => {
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

await test('guard-secrets protects agent login files, patches, and every file tool name, but not harmless auth.json files', () => {
  const check = (toolName, fields) => checkSecretsEvent({ toolName, command: '', filePath: '', cwd: '/work/repo', ...fields });
  for (const filePath of [
    '/u/.codex/auth.json',
    '/u/.codex/profiles/work/auth.json',
    '/u/.gemini/oauth_creds.json',
    '/u/.gemini/antigravity-cli/antigravity-oauth-token',
    '/u/.claude/.credentials.json',
    '/u/.local/share/opencode/auth.json',
    '/u/.config/opencode/service.json',
  ]) {
    assert.ok(check('Read', { filePath }), `Expected deny for: ${filePath}`);
    assert.ok(check('Bash', { command: `jq . ${filePath}` }), `Expected deny for: jq ${filePath}`);
  }
  for (const filePath of ['src/locales/en/auth.json', 'packages/api/service.json', '/u/.config/opencode/opencode.jsonc']) {
    assert.equal(check('Read', { filePath }), null, `Expected allow for: ${filePath}`);
  }
  for (const tool of ['grep_search', 'write_to_file', 'replace_file_content', 'multi_replace_file_content']) {
    assert.ok(check(tool, { filePath: '/app/.env' }), `Expected deny for Antigravity tool: ${tool}`);
  }
  const patch = (file) => `*** Begin Patch\n*** Update File: ${file}\n@@\n-a\n+b\n*** End Patch`;
  assert.ok(check('apply_patch', { command: patch('apps/web/.env.local') }));
  assert.equal(check('apply_patch', { command: patch('docs/setup.md').replace('+b', '+copy .env.example to .env') }), null);

  // OpenCode routes through the same check: shell, read/grep paths, and patches
  assert.match(checkOpenCodeTool('shell', { command: 'cat .env' }, '/work/repo', {}), /guard-secrets/);
  assert.match(checkOpenCodeTool('read', { path: '.env' }, '/work/repo', {}), /guard-secrets/);
  assert.match(checkOpenCodeTool('grep', { pattern: 'KEY', path: '.env.local' }, '/work/repo', {}), /guard-secrets/);
  assert.match(checkOpenCodeTool('patch', { patchText: patch('.env') }, '/work/repo', {}), /guard-secrets/);
  assert.equal(checkOpenCodeTool('patch', { patchText: patch('.env.example') }, '/work/repo', {}), null);
});

await test('guard-secrets allows jq fields named key but still blocks key files around the same commands', () => {
  const check = (command) => checkSecretsEvent({ toolName: 'Bash', command, filePath: '', cwd: '/work/repo' });
  const note = (header, after = '') => `${header}\nThe jq field is \`.key\`, for example .licenseInfo.key\nEOF${after}`;
  for (const cmd of [
    `gh repo list --json licenseInfo --jq '.[]|(.licenseInfo.key // "none")'`,
    `gh repo list --json licenseInfo --jq='.[].licenseInfo.key'`,
    `rtk gh api repos/o/r -q .license.key`,
    `jq -r '.sec|to_entries|map(select(.value=="enabled").key)|join("+")' repo.json`,
    `jq .key data.json`,
    `jq --arg a b --indent 2 '.items[].key' data.json | sort`,
    note(`cat > notes.md <<'EOF'`),
    note(`cat <<'EOF' >> "docs/notes.md"`, '\ngit status'),
  ]) {
    assert.equal(check(cmd), null, `Expected allow for: ${cmd}`);
  }
  for (const cmd of [
    'cat server.key',
    'cat ~/.ssh/id_ed25519',
    `cat certs/server.key | jq -R '.'`,
    `jq -R '.key' server.key`,
    `jq -R '.key' < server.key`,
    `jq -n --rawfile k server.key '$k'`,
    `jq -Rf prog.jq server.key`,
    'jq -R "$(cat server.key)" data.json',
    `jq '.a'"$(cat server.key)" data.json`,
    `gh api x --jq '.key'; cat server.key`,
    `gh api x --input server.key --jq '.key'`,
    `bash -c "jq .key a.json; cat server.key"`,
    note(`cat > notes.md <<'EOF'`, '\ncat server.key'),
    note(`cat > notes.md <<'EOF'`, '\nbash notes.md'),
    note(`cat > run.sh <<'EOF'`),
    `cat > notes.md <<EOF\n$(cat server.key)\nEOF`,
    `cat > notes.md <<<'EOF'\ncat server.key\nEOF`,
    `cat > notes.md <<'EOF'\nEOF\ncat server.key\nEOF`,
  ]) {
    assert.ok(check(cmd), `Expected deny for: ${cmd}`);
  }
});

await test('guard-secrets allows exclude/ignore pattern flags referencing .env while strictly blocking direct reads and non-exclude operands', () => {
  const check = (command) => checkSecretsEvent({ toolName: 'Bash', command, filePath: '', cwd: '/work/repo' });
  for (const cmd of [
    "rsync -a --exclude='.env' src/ dst/",
    'rsync -a --exclude=.env src/ dst/',
    'rsync -a --exclude=".env" src/ dst/',
    "rsync -a --exclude '.env' src/ dst/",
    'rsync -a --exclude .env src/ dst/',
    "rsync -a --exclude='.env.*' --exclude='.ssh' src/ dst/",
    'diff -r --ignore=.env a/ b/',
    "grep -rn --exclude='.env' --exclude-dir='.ssh' needle .",
    "tar --exclude='.env' -czf out.tgz .",
    'ls --ignore=.env | head -5',
    'cat .env.example',
    'cat *.env.example',
    'cat .env.local.example',
  ]) {
    assert.equal(check(cmd), null, `Expected allow for: ${cmd}`);
  }
  for (const cmd of [
    'cat .env',
    'cp .env /tmp/x',
    'head .env',
    'grep SECRET .env',
    'rsync -a .env dst/',
    "rsync -a --exclude='.env' .env dst/",
    "rsync -a --exclude '.env' .env dst/",
    'rsync -a --exclude-from=.env src/ dst/',
    'rg --ignore-file .env SECRET',
    'rsync -a --include=.env src/ dst/',
    'rsync -a --exclude="$(cat .env)" src/ dst/',
    'rsync -a --exclude="\'$(cat .env)\'" src/ dst/',
    "rsync -a -- --exclude='.env' dst/",
    'rsync -a --exclude <.env src/ dst/',
    'cat --exclude .env',
    "python3 -c \"import sys; print(open(sys.argv[1]).read())\" --exclude=.env",
  ]) {
    assert.ok(check(cmd), `Expected deny for: ${cmd}`);
  }

  // Verify full hook CLI roundtrip in both Antigravity and Claude/Codex protocols
  assert.deepEqual(
    runHook('hooks/guard-secrets.mjs', {
      conversationId: 'c-exclude-allow',
      cwd: REPO_ROOT,
      toolCall: { name: 'run_command', args: { CommandLine: "rsync -a --exclude='.env' src/ dst/" } },
    }),
    {}
  );
  assert.equal(
    runHook('hooks/guard-secrets.mjs', {
      conversationId: 'c-exclude-deny',
      cwd: REPO_ROOT,
      toolCall: { name: 'run_command', args: { CommandLine: "rsync -a --exclude='.env' .env dst/" } },
    }).decision,
    'deny'
  );
  assert.deepEqual(
    runHook('hooks/guard-secrets.mjs', {
      cwd: REPO_ROOT,
      tool_name: 'Bash',
      tool_input: { command: "rsync -a --exclude='.env' src/ dst/" },
    }),
    {}
  );
  assert.equal(
    runHook('hooks/guard-secrets.mjs', {
      cwd: REPO_ROOT,
      tool_name: 'Bash',
      tool_input: { command: "rsync -a --exclude='.env' .env dst/" },
    }).hookSpecificOutput?.permissionDecision,
    'deny'
  );
});

await test('guard-delete-outside hard-denies catastrophic paths, asks on Claude (denies on Antigravity/Codex) for outside paths, and allows workspace/temp subpaths', () => {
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
      assert.equal(agy.decision, 'deny', `Expected Antigravity deny (force_ask is auto-approved there) for: ${cmd}`);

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

await test('guard-protected-push prompts on Claude, denies on Antigravity/Codex, respects opt-in, and allows feature branches', () => {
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
    assert.equal(agy.decision, 'deny', `Expected Antigravity deny (force_ask is auto-approved there) for: ${cmd}`);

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

await test('guard-protected-push catches indirect spellings of a push to main without flagging feature work', () => {
  const root = mkdtempSync(join(tmpdir(), 'hanster-push-'));
  try {
    const onMain = join(root, 'on-main');
    const onFeature = join(root, 'on-feature');
    for (const [dir, branch] of [[onMain, 'main'], [onFeature, 'feat/x']]) {
      execFileSync('git', ['init', '-q', '-b', branch, dir]);
    }
    const check = (command, cwd) => checkProtectedPushEvent({ toolName: 'Bash', command, cwd }, {});
    for (const cmd of [
      '/usr/bin/git push origin main',
      '"git" push origin main',
      '\\git push origin main',
      'git --no-pager push origin main',
      'git --git-dir .git -P push origin main',
      'echo x | git push origin main',
      'sleep 1 & git push origin main',
      '(git push origin main)',
      'out=$(git push origin main)',
      'if true; then git push origin main; fi',
      'timeout 30 git push origin main',
      'sudo -u me git push origin main',
      'git push -uf origin feat/x',
      'git push --all origin',
      `cd ${onMain} && git push`,
      'git switch main && git push',
      'git checkout main && git push origin HEAD',
    ]) {
      assert.ok(check(cmd, onFeature), `Expected guard for: ${cmd}`);
    }
    for (const cmd of ['git push 2>&1 | tail -5', 'git push origin 2>&1', 'git push origin HEAD', 'git push -o ci.skip origin']) {
      assert.ok(check(cmd, onMain), `Expected guard on main for: ${cmd}`);
      assert.equal(check(cmd, onFeature), null, `Expected allow on feature branch for: ${cmd}`);
    }
    for (const cmd of [
      'git switch -c feat/y && git push -u origin feat/y',
      'git switch -c feat/y && git push',
      'git log main | head -3',
      'git fetch origin main && git diff main 2>&1 | tail -5',
      'git commit -m "do not git push origin main (ever)"',
      'git push --follow-tags origin feat/x > /dev/null 2>&1',
    ]) {
      assert.equal(check(cmd, onMain), null, `Expected allow for: ${cmd}`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

await test('guard-delete-outside sees absolute rm, pipes, and subshells, and ignores redirect targets', () => {
  const check = (command) => checkDeleteOutsideEvent({ toolName: 'Bash', command, cwd: '/work/repo' }, {})?.action;
  for (const cmd of ['/bin/rm -rf /opt/x', 'echo y | rm -rf ../sibling', '(rm -rf ../sibling)', 'true & rm -rf ../sibling']) {
    assert.equal(check(cmd), 'ask', `Expected ask for: ${cmd}`);
  }
  for (const cmd of ['rm -rf dist > /dev/null 2>&1', 'rm -f a.log 2>/dev/null | cat', 'find . \\( -name a -o -name b \\) -delete']) {
    assert.equal(check(cmd), undefined, `Expected allow for: ${cmd}`);
  }
});

await test('OpenCode plugin throws for guarded shell calls, leaves normal work alone, and fails open on odd input', async () => {
  const ws = '/work/repo';
  assert.match(checkOpenCodeTool('shell', { command: 'git push origin main' }, ws, {}), /guard-protected-push.*ask the user to run/s);
  assert.match(checkOpenCodeTool('shell', { command: 'rm -rf x', workdir: '/' }, ws, {}), /delete outside workspace/);
  assert.match(checkOpenCodeTool('shell', { command: 'rm -rf ~' }, ws, {}), /refusing to delete/);
  assert.equal(checkOpenCodeTool('shell', { command: 'git push origin feat/x' }, ws, {}), null);
  for (const input of [undefined, null, 'text', {}, { command: 7 }]) assert.equal(checkOpenCodeTool('shell', input, ws, {}), null);

  let handler;
  await hansterGuards.setup({ location: { directory: ws }, tool: { hook: async (name, fn) => { assert.equal(name, 'execute.before'); handler = fn; } } });
  assert.throws(() => handler({ tool: 'shell', input: { command: 'git push --force origin feat/x' } }), /guard-protected-push/);
  assert.doesNotThrow(() => handler({ tool: 'shell', input: { command: 'git status' } }));
  assert.doesNotThrow(() => handler(undefined));
});

await test('session-context emits valid Antigravity and Claude/Codex payloads', () => {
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

await test('install.mjs roundtrip links all 4 agents, backs up existing files, preserves Tool Skills, and cleanly uninstalls', () => {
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
    const openCodePlugin = join(fakeHome, '.config/opencode/plugins/hanster-guards.js');
    assert.ok(readFileSync(openCodePlugin, 'utf8').includes(pathToFileURL(join(REPO_ROOT, 'hooks/opencode-guards.mjs')).href));
    assert.equal(existsSync(join(fakeHome, '.claude/rules/hanster-AGENTS.md')), true, 'Claude Code only auto-loads user rules from ~/.claude/rules');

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
    assert.equal(existsSync(openCodePlugin), false, 'Uninstall must remove the OpenCode guard plugin');
    assert.equal(existsSync(join(fakeHome, '.claude/rules/hanster-AGENTS.md')), false);
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

// Windows needs elevated rights for file symlinks, and this wiring only exists on machines that have them.
if (process.platform !== 'win32') {
  await test('install.mjs does not load the global rule twice when it is already wired, and removes the dead legacy link', () => {
    const home = mkdtempSync(join(tmpdir(), 'hanster-wired-'));
    try {
      const rule = join(REPO_ROOT, 'rules/AGENTS.md');
      const hub = join(home, '.agents/AGENTS.md');
      for (const d of ['.agents', '.claude', '.codex', '.gemini/config/rules', '.config/opencode']) mkdirSync(join(home, d), { recursive: true });
      symlinkSync(rule, hub);
      for (const p of ['.codex/AGENTS.md', '.gemini/config/rules/AGENTS.md', '.config/opencode/AGENTS.md']) symlinkSync(hub, join(home, p));
      writeFileSync(join(home, '.claude/CLAUDE.md'), '@~/.agents/AGENTS.md\n@RTK.md\n');
      symlinkSync(rule, join(home, '.claude/hanster-AGENTS.md'));

      const { actions } = runInstall({ home, withGlobalRule: true });
      assert.deepEqual(
        actions.filter((a) => !a.dest.includes('skills/')).map((a) => a.op).sort(),
        ['ok', 'ok', 'ok', 'ok', 'unlink']
      );
      assert.equal(existsSync(join(home, '.claude/rules/hanster-AGENTS.md')), false);
      assert.equal(existsSync(join(home, '.gemini/config/rules/hanster-AGENTS.md')), false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
}

await test('guard-secrets catches Antigravity TargetFile/AbsolutePath aliases, Keychain dumps, service accounts, and .ssh archives', () => {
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
