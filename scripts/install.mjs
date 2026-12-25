#!/usr/bin/env node
// Local symlink installer connecting this repo's skills (and opt-in global rule) to Claude Code, Codex, Antigravity, and OpenCode.
// Never touches 0x1-ai-memory or external Tool Skills (e.g. ardia, orca-cli).
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  renameSync,
  statSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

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
    'claude-code': join(home, '.claude', 'hanster-AGENTS.md'),
    codex: join(home, '.codex', 'AGENTS.md'),
    antigravity: join(home, '.gemini', 'config', 'rules', 'hanster-AGENTS.md'),
    opencode: join(home, '.config', 'opencode', 'AGENTS.md'),
  };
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
} = {}) {
  const actions = [];
  const skills = discoverShippedSkills(repoRoot);
  const dirs = agentSkillDirs(home);
  const ruleTargets = agentGlobalRuleTargets(home);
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
      if (withGlobalRule && ruleDest && pointsInto(ruleDest, repoRoot)) {
        actions.push({ op: 'unlink', dest: ruleDest });
        if (!dryRun) unlinkSync(ruleDest);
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
      if (existsSync(ruleSrc) && ruleDest) {
        ensureSymlink(ruleSrc, ruleDest, { dryRun, actions, backupRoot, agent });
      }
    }
  }

  return { skills, agents, dryRun, uninstall, withGlobalRule, actions };
}

function parseArgs(argv) {
  const opts = {
    home: homedir(),
    agents: ALL_AGENTS,
    dryRun: false,
    uninstall: false,
    withGlobalRule: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--uninstall') opts.uninstall = true;
    else if (a === '--with-global-rule') opts.withGlobalRule = true;
    else if (a === '--home' && argv[i + 1]) opts.home = resolve(argv[++i]);
    else if (a === '--agents' && argv[i + 1]) {
      opts.agents = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: node scripts/install.mjs [--agents claude-code,codex,antigravity,opencode] [--with-global-rule] [--dry-run] [--uninstall] [--home <dir>]'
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
