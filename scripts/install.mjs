#!/usr/bin/env node
// Local symlink installer connecting this repo's skills (and opt-in global rule) to Claude Code, Codex, Antigravity, and OpenCode.
// Never touches 0x1-ai-memory or external Tool Skills (e.g. ardia, orca-cli).
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const SKILLS_ROOT = join(REPO_ROOT, 'skills');
const GLOBAL_RULE_SRC = join(REPO_ROOT, 'rules', 'AGENTS.md');
const ALL_AGENTS = ['claude-code', 'codex', 'antigravity', 'opencode'];

function agentSkillDirs(home) {
  return {
    'claude-code': join(home, '.claude', 'skills'),
    codex: join(home, '.agents', 'skills'),
    antigravity: join(home, '.gemini', 'config', 'skills'),
    opencode: join(home, '.config', 'opencode', 'skills'),
  };
}

function agentGlobalRuleTargets(home) {
  return {
    'claude-code': join(home, '.claude', 'rules', 'hanster-AGENTS.md'),
    codex: join(home, '.codex', 'AGENTS.md'),
    antigravity: join(home, '.gemini', 'config', 'rules', 'hanster-AGENTS.md'),
    opencode: join(home, '.config', 'opencode', 'AGENTS.md'),
  };
}

function agentHookTargets(home) {
  return {
    antigravity: join(home, '.gemini', 'config', 'hooks.json'),
    'claude-code': join(home, '.claude', 'settings.json'),
    codex: join(home, '.codex', 'hooks.json'),
    opencode: join(home, '.config', 'opencode', 'plugins', 'hanster-guards.js'),
  };
}

function sameFile(a, b) {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return false;
  }
}

// Finds a rule the user already wired another way, so the same text is never loaded twice.
function findExistingRule(agent, home, src, dest) {
  if (sameFile(dest, src)) return dest;
  if (agent === 'antigravity' && existsSync(dirname(dest))) {
    return readdirSync(dirname(dest)).map((name) => join(dirname(dest), name)).find((p) => sameFile(p, src));
  }
  const claudeMd = join(home, '.claude', 'CLAUDE.md');
  if (agent === 'claude-code' && existsSync(claudeMd)) {
    const imports = [...readFileSync(claudeMd, 'utf8').matchAll(/^@(\S+)/gm)].map((m) => m[1]);
    const wired = imports.some((p) => sameFile(p.startsWith('~/') ? join(home, p.slice(2)) : resolve(dirname(claudeMd), p), src));
    return wired ? claudeMd : undefined;
  }
  return undefined;
}

// Claude Code never loads ~/.claude/hanster-AGENTS.md, where earlier versions put the rule.
function removeLegacyClaudeRule(home, repoRoot, { dryRun, actions }) {
  const legacy = join(home, '.claude', 'hanster-AGENTS.md');
  if (!pointsInto(legacy, repoRoot)) return;
  actions.push({ op: 'unlink', dest: legacy });
  if (!dryRun) unlinkSync(legacy);
}

// A one-line re-export instead of a symlink: Windows copies files when it cannot link, which would break the plugin's imports.
function syncOpenCodePlugin(dest, repoRoot, { dryRun, uninstall, actions, backupRoot }) {
  const target = pathToFileURL(join(repoRoot, 'hooks', 'opencode-guards.mjs')).href;
  const next = `// Managed by Hanster Suite (scripts/install.mjs --with-hooks).\nexport { default } from ${JSON.stringify(target)};\n`;
  const current = existsSync(dest) ? readFileSync(dest, 'utf8') : null;
  if (uninstall) {
    if (!current?.startsWith('// Managed by Hanster Suite')) return;
    actions.push({ op: 'hooks-remove', dest });
    if (!dryRun) unlinkSync(dest);
    return;
  }
  if (current === next) {
    actions.push({ op: 'ok', dest });
    return;
  }
  const backup = current === null ? undefined : join(backupRoot, 'opencode', basename(dest));
  actions.push({ op: 'hooks-upsert', dest, ...(backup ? { backup } : {}) });
  if (dryRun) return;
  if (backup) {
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(dest, backup);
  }
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, next, 'utf8');
}

const HANSTER_HOOK_RE = /hooks[\\/](session-context|guard-secrets|guard-delete-outside|guard-protected-push)\.mjs\b/;

function quoteCmd(nodeBin, scriptPath, extra = '') {
  return `"${nodeBin}" "${scriptPath}"${extra ? ` ${extra}` : ''}`;
}

function syncAgentHooks(agent, dest, repoRoot, { dryRun, uninstall, actions, backupRoot, nodeBin }) {
  if (agent === 'opencode') {
    syncOpenCodePlugin(dest, repoRoot, { dryRun, uninstall, actions, backupRoot });
    return;
  }
  const existed = existsSync(dest);
  let originalRaw = '';
  let data = {};
  if (existed) {
    originalRaw = readFileSync(dest, 'utf8');
    data = originalRaw.trim() ? JSON.parse(originalRaw) : {};
  } else if (uninstall) {
    return;
  }

  const next = structuredClone(data);
  const cmdSession = quoteCmd(nodeBin, join(repoRoot, 'hooks', 'session-context.mjs'));
  const clientFlag = agent === 'codex' ? '--client codex' : '';
  const cmdSecrets = quoteCmd(nodeBin, join(repoRoot, 'hooks', 'guard-secrets.mjs'), clientFlag);
  const cmdDelete = quoteCmd(nodeBin, join(repoRoot, 'hooks', 'guard-delete-outside.mjs'), clientFlag);
  const cmdPush = quoteCmd(nodeBin, join(repoRoot, 'hooks', 'guard-protected-push.mjs'), clientFlag);

  if (agent === 'antigravity') {
    if (uninstall) {
      delete next['hanster-suite'];
    } else {
      next['hanster-suite'] = {
        SessionStart: [{ type: 'command', command: cmdSession, timeout: 10 }],
        PreToolUse: [
          {
            matcher: 'run_command|read_file|write_file|edit_file|view_file|grep_search|write_to_file|replace_file_content|multi_replace_file_content',
            hooks: [{ type: 'command', command: cmdSecrets, timeout: 5 }],
          },
          {
            matcher: 'run_command',
            hooks: [
              { type: 'command', command: cmdDelete, timeout: 5 },
              { type: 'command', command: cmdPush, timeout: 5 },
            ],
          },
        ],
      };
    }
  } else {
    const hooksObj = next.hooks && typeof next.hooks === 'object' ? next.hooks : (next.hooks = {});
    const stripHanster = (arr) =>
      (Array.isArray(arr) ? arr : [])
        .map((grp) => ({
          ...grp,
          hooks: Array.isArray(grp.hooks) ? grp.hooks.filter((h) => !HANSTER_HOOK_RE.test(String(h?.command || ''))) : [],
        }))
        .filter((grp) => grp.hooks.length > 0);

    const ss = stripHanster(hooksObj.SessionStart);
    const pre = stripHanster(hooksObj.PreToolUse);
    if (!uninstall) {
      ss.push({
        matcher: 'startup|clear|compact',
        hooks: [{ type: 'command', command: cmdSession, timeout: 10 }],
      });
      pre.push({
        matcher: 'Bash|Read|Write|Edit|MultiEdit',
        hooks: [{ type: 'command', command: cmdSecrets, timeout: 5 }],
      });
      pre.push({
        matcher: 'Bash',
        hooks: [
          { type: 'command', command: cmdDelete, timeout: 5 },
          { type: 'command', command: cmdPush, timeout: 5 },
        ],
      });
    }
    if (ss.length) hooksObj.SessionStart = ss;
    else delete hooksObj.SessionStart;
    if (pre.length) hooksObj.PreToolUse = pre;
    else delete hooksObj.PreToolUse;
  }

  const nextRaw = `${JSON.stringify(next, null, 2)}\n`;
  if (existed && originalRaw === nextRaw) {
    actions.push({ op: 'ok', dest });
    return;
  }
  const op = uninstall ? 'hooks-remove' : 'hooks-upsert';
  let backup;
  if (existed) {
    const backupDir = join(backupRoot, agent);
    backup = join(backupDir, `${basename(dest)}.bak`);
  }
  actions.push({ op, dest, ...(backup ? { backup } : {}) });
  if (!dryRun) {
    mkdirSync(dirname(dest), { recursive: true });
    if (backup) {
      mkdirSync(dirname(backup), { recursive: true });
      copyFileSync(dest, backup);
    }
    writeFileSync(dest, nextRaw, 'utf8');
  }
}

export function discoverShippedSkills(repoRoot = REPO_ROOT) {
  const root = join(repoRoot, 'skills');
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .filter((name) => !name.startsWith('.') && existsSync(join(root, name, 'SKILL.md')))
    .sort();
}

function pointsInto(linkPath, repoRoot) {
  try {
    if (!lstatSync(linkPath).isSymbolicLink()) return false;
    const raw = readlinkSync(linkPath);
    const resolved = resolve(dirname(linkPath), raw);
    const absRepo = resolve(repoRoot);
    return resolved === absRepo || resolved.startsWith(`${absRepo}/`) || resolved.startsWith(`${absRepo}\\`);
  } catch {
    return false;
  }
}

function resolveDefaultNodeBin() {
  if (process.platform === 'darwin' && existsSync('/opt/homebrew/bin/node')) {
    return '/opt/homebrew/bin/node';
  }
  return process.execPath;
}

function createLink(src, dest) {
  const isDir = statSync(src).isDirectory();
  if (process.platform === 'win32') {
    if (isDir) {
      symlinkSync(src, dest, 'junction');
      return 'link';
    }
    try {
      symlinkSync(src, dest, 'file');
      return 'link';
    } catch (err) {
      if (err && (err.code === 'EPERM' || err.code === 'EACCES')) {
        copyFileSync(src, dest);
        return 'copy';
      }
      throw err;
    }
  }
  symlinkSync(src, dest);
  return 'link';
}

function ensureSymlink(src, dest, { dryRun, actions, backupRoot, agent }) {
  if (existsSync(dest) || isSymlink(dest)) {
    if (isSymlink(dest)) {
      const current = resolve(dirname(dest), readlinkSync(dest));
      if (current === resolve(src)) {
        actions.push({ op: 'ok', dest, src });
        return;
      }
      actions.push({ op: 'relink', dest, src });
      if (!dryRun) {
        unlinkSync(dest);
        createLink(src, dest);
      }
      return;
    }
    // On Windows without symlink privileges, single-file rules fall back to copy; stay idempotent on reruns.
    if (process.platform === 'win32' && !statSync(src).isDirectory() && !statSync(dest).isDirectory()) {
      if (readFileSync(dest, 'utf8') === readFileSync(src, 'utf8')) {
        actions.push({ op: 'ok', dest, src });
        return;
      }
    }
    // Store backups outside agent skill/rule scan roots so agents never discover .bak copies as duplicate skills.
    const backupDir = join(backupRoot, agent);
    const base = basename(dest);
    const backup = existsSync(join(backupDir, base))
      ? join(backupDir, `${base}.${Date.now()}`)
      : join(backupDir, base);
    actions.push({ op: 'backup-and-link', dest, src, backup });
    if (!dryRun) {
      mkdirSync(backupDir, { recursive: true });
      renameSync(dest, backup);
      createLink(src, dest);
    }
    return;
  }
  actions.push({ op: 'link', dest, src });
  if (!dryRun) {
    mkdirSync(dirname(dest), { recursive: true });
    createLink(src, dest);
  }
}

function isSymlink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

export function runInstall({
  home = homedir(),
  repoRoot = REPO_ROOT,
  agents = ALL_AGENTS,
  dryRun = false,
  uninstall = false,
  withGlobalRule = false,
  withHooks = false,
  nodeBin = resolveDefaultNodeBin(),
} = {}) {
  const actions = [];
  const skills = discoverShippedSkills(repoRoot);
  const dirs = agentSkillDirs(home);
  const ruleTargets = agentGlobalRuleTargets(home);
  const hookTargets = agentHookTargets(home);
  const backupRoot = join(home, '.hanster-backups', new Date().toISOString().replace(/[:.]/g, '-'));

  for (const agent of agents) {
    const dir = dirs[agent];
    if (!dir) throw new Error(`Unknown agent: ${agent}. Valid: ${ALL_AGENTS.join(', ')}`);

    if (uninstall) {
      if (existsSync(dir)) {
        for (const entry of readdirSync(dir)) {
          const full = join(dir, entry);
          if (pointsInto(full, repoRoot)) {
            actions.push({ op: 'unlink', dest: full });
            if (!dryRun) unlinkSync(full);
          }
        }
      }
      const ruleDest = ruleTargets[agent];
      if (withGlobalRule && agent === 'claude-code') removeLegacyClaudeRule(home, repoRoot, { dryRun, actions });
      if (withGlobalRule && ruleDest && pointsInto(ruleDest, repoRoot)) {
        actions.push({ op: 'unlink', dest: ruleDest });
        if (!dryRun) unlinkSync(ruleDest);
      }
      const hookDest = hookTargets[agent];
      if (withHooks && hookDest) {
        syncAgentHooks(agent, hookDest, repoRoot, { dryRun, uninstall: true, actions, backupRoot, nodeBin });
      }
      continue;
    }

    for (const skill of skills) {
      const src = join(repoRoot, 'skills', skill);
      const dest = join(dir, skill);
      ensureSymlink(src, dest, { dryRun, actions, backupRoot, agent });
    }

    if (withGlobalRule) {
      const ruleSrc = join(repoRoot, 'rules', 'AGENTS.md');
      const ruleDest = ruleTargets[agent];
      if (agent === 'claude-code') removeLegacyClaudeRule(home, repoRoot, { dryRun, actions });
      if (existsSync(ruleSrc) && ruleDest) {
        const existing = findExistingRule(agent, home, ruleSrc, ruleDest);
        if (existing) actions.push({ op: 'ok', dest: existing, src: ruleSrc });
        else ensureSymlink(ruleSrc, ruleDest, { dryRun, actions, backupRoot, agent });
      }
    }

    if (withHooks) {
      const hookDest = hookTargets[agent];
      if (hookDest) {
        syncAgentHooks(agent, hookDest, repoRoot, { dryRun, uninstall: false, actions, backupRoot, nodeBin });
      }
    }
  }

  return { skills, agents, dryRun, uninstall, withGlobalRule, withHooks, actions };
}

function parseArgs(argv) {
  const opts = {
    home: homedir(),
    agents: ALL_AGENTS,
    dryRun: false,
    uninstall: false,
    withGlobalRule: false,
    withHooks: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--uninstall') opts.uninstall = true;
    else if (a === '--with-global-rule') opts.withGlobalRule = true;
    else if (a === '--with-hooks') opts.withHooks = true;
    else if (a === '--home' && argv[i + 1]) opts.home = resolve(argv[++i]);
    else if (a === '--agents' && argv[i + 1]) {
      opts.agents = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: node scripts/install.mjs [--agents claude-code,codex,antigravity,opencode] [--with-global-rule] [--with-hooks] [--dry-run] [--uninstall] [--home <dir>]'
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  return opts;
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isCli) {
  const res = runInstall(parseArgs(process.argv.slice(2)));
  const mode = res.uninstall ? 'uninstall' : 'install';
  console.log(
    `hanster ${mode}${res.dryRun ? ' (dry-run)' : ''}: ${res.skills.length} skill(s) [${res.skills.join(', ')}] across ${res.agents.join(', ')}`
  );
  for (const act of res.actions) {
    console.log(
      `  [${act.op}] ${act.dest}${act.src ? ` -> ${act.src}` : ''}${act.backup ? ` (backup: ${act.backup})` : ''}`
    );
  }
}
