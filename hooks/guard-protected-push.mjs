#!/usr/bin/env node
// PreToolUse guardrail: prompts explicit user confirmation (Stop Point) before force-pushes or direct pushes to main/master.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { emitAllow, emitAsk, isShellTool, parseEvent, readHookPayload, splitShellSegments } from './lib.mjs';

const PROTECTED_BRANCHES = new Set(['main', 'master']);

function currentBranch(cwd) {
  try {
    return execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 1000,
    }).trim();
  } catch {
    return '';
  }
}

export function checkProtectedPushEvent(ev, env = process.env, depth = 0) {
  if (!ev || !isShellTool(ev.toolName) || !ev.command || depth > 2) return null;

  for (const seg of splitShellSegments(ev.command)) {
    const rawTokens = seg.match(/'[^']*'|"[^"]*"|\S+/g) || [];
    let start = 0;
    while (start < rawTokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(rawTokens[start])) start++;
    const tokens = rawTokens.slice(start);
    if (!tokens.length) continue;

    if (/^(sh|bash|zsh)$/.test(tokens[0]) && tokens[1] === '-c' && tokens[2]) {
      const inner = tokens[2].replace(/^['"]|['"]$/g, '');
      const nested = checkProtectedPushEvent({ ...ev, command: inner }, env, depth + 1);
      if (nested) return nested;
      continue;
    }
    if (tokens[0] !== 'git') continue;

    let gitCwd = ev.cwd || process.cwd();
    let idx = 1;
    while (idx < tokens.length && (tokens[idx] === '-C' || tokens[idx] === '-c')) {
      if (tokens[idx] === '-C' && tokens[idx + 1]) gitCwd = resolve(gitCwd, tokens[idx + 1].replace(/^['"]|['"]$/g, ''));
      idx += 2;
    }
    if (tokens[idx] !== 'push') continue;

    const rest = tokens.slice(idx + 1).map((t) => t.replace(/^['"]|['"]$/g, ''));
    if (rest.some((t) => t === '--dry-run' || t === '-n')) continue;

    const hasForce = rest.some(
      (t) =>
        t === '-f' ||
        t === '--force' ||
        t === '--mirror' ||
        t === '--force-with-lease' ||
        t.startsWith('--force-with-lease=') ||
        t.startsWith('+')
    );
    if (hasForce && env.HANSTER_ALLOW_FORCE_PUSH !== '1') {
      return 'Blocked by Hanster guard-protected-push: force-push requires explicit user confirmation (Stop Point).';
    }

    const positionals = rest.filter((t) => !t.startsWith('-'));
    const refspecs = positionals.slice(1);
    if (!refspecs.length) {
      const branch = currentBranch(gitCwd);
      if (PROTECTED_BRANCHES.has(branch) && env.HANSTER_ALLOW_MAIN_PUSH !== '1') {
        return `Blocked by Hanster guard-protected-push: bare "git push" on "${branch}" requires explicit user confirmation (Stop Point).`;
      }
    }
    for (const ref of refspecs) {
      const target = ref.includes(':') ? ref.split(':').pop() : ref;
      const clean = target.replace(/^\+/, '').replace(/^refs\/heads\//, '');
      if (PROTECTED_BRANCHES.has(clean) && env.HANSTER_ALLOW_MAIN_PUSH !== '1') {
        return `Blocked by Hanster guard-protected-push: direct push to "${clean}" requires explicit user confirmation (Stop Point).`;
      }
    }
  }
  return null;
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isCli) {
  try {
    const ev = parseEvent(readHookPayload());
    const reason = checkProtectedPushEvent(ev);
    if (reason) emitAsk(ev, reason);
    else emitAllow();
  } catch {
    emitAllow();
  }
}
