#!/usr/bin/env node
// PreToolUse guardrail: asks (Claude Code) or blocks (other agents) before force-pushes or direct pushes to main/master.
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { emitAllow, emitAsk, isShellTool, parseEvent, readHookPayload, splitShellSegments, unwrapCommandTokens } from './lib.mjs';

const PROTECTED_BRANCHES = new Set(['main', 'master']);
const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env']);
const unquote = (token) => token.replace(/^['"]|['"]$/g, '');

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
  let currentDir = ev.cwd || process.cwd();
  let switchedTo = '';

  for (const seg of splitShellSegments(ev.command)) {
    const rawTokens = seg.match(/'[^']*'|"[^"]*"|\S+/g) || [];
    const tokens = unwrapCommandTokens(rawTokens);
    if (!tokens.length) continue;

    if (/^(sh|bash|zsh)$/.test(tokens[0]) && tokens[1] === '-c' && tokens[2]) {
      const nested = checkProtectedPushEvent({ ...ev, command: unquote(tokens[2]), cwd: currentDir }, env, depth + 1);
      if (nested) return nested;
      continue;
    }
    if (tokens[0] === 'cd' && tokens[1]) {
      currentDir = resolve(currentDir, unquote(tokens[1]).replace(/^(~|\$HOME|\$\{HOME\})(?=\/|$)/, homedir()));
      switchedTo = '';
      continue;
    }
    if (tokens[0] !== 'git') continue;

    let gitCwd = currentDir;
    let idx = 1;
    while (idx < tokens.length && tokens[idx].startsWith('-')) {
      if (tokens[idx] === '-C' && tokens[idx + 1]) gitCwd = resolve(gitCwd, unquote(tokens[idx + 1]));
      idx += GIT_OPTIONS_WITH_VALUE.has(tokens[idx]) ? 2 : 1;
    }
    const rest = tokens.slice(idx + 1).map(unquote);
    if (tokens[idx] === 'checkout' || tokens[idx] === 'switch') {
      // The hook runs before the whole chain, so `git switch main && git push` has not moved HEAD yet.
      const created = rest.findIndex((t) => /^-[bBcC]$/.test(t));
      if (created >= 0) switchedTo = rest[created + 1] || '';
      else if (rest.length === 1 && PROTECTED_BRANCHES.has(rest[0])) switchedTo = rest[0];
      continue;
    }
    if (tokens[idx] !== 'push') continue;
    const pushedBranch = () => switchedTo || currentBranch(gitCwd);

    if (rest.some((t) => t === '--dry-run' || t === '-n')) continue;

    const hasForce = rest.some(
      (t) =>
        /^-[a-z]*f[a-z]*$/.test(t) ||
        t === '--force' ||
        t === '--mirror' ||
        t === '--force-with-lease' ||
        t.startsWith('--force-with-lease=') ||
        t.startsWith('+')
    );
    if (hasForce && env.HANSTER_ALLOW_FORCE_PUSH !== '1') {
      return 'Blocked by Hanster guard-protected-push: force-push requires explicit user confirmation (Stop Point).';
    }

    if (rest.some((t) => t === '--all' || t === '--branches') && env.HANSTER_ALLOW_MAIN_PUSH !== '1') {
      return 'Blocked by Hanster guard-protected-push: pushing every branch includes main/master and requires explicit user confirmation (Stop Point).';
    }

    const positionals = rest.filter((t, i) => !t.startsWith('-') && !/^(-o|--push-option|--receive-pack|--exec)$/.test(rest[i - 1]));
    const refspecs = positionals.slice(1);
    if (!refspecs.length) {
      const branch = pushedBranch();
      if (PROTECTED_BRANCHES.has(branch) && env.HANSTER_ALLOW_MAIN_PUSH !== '1') {
        return `Blocked by Hanster guard-protected-push: bare "git push" on "${branch}" requires explicit user confirmation (Stop Point).`;
      }
    }
    for (const ref of refspecs) {
      const target = ref.includes(':') ? ref.split(':').pop() : ref;
      const named = target.replace(/^\+/, '').replace(/^refs\/heads\//, '');
      const clean = named === 'HEAD' || named === '@' ? pushedBranch() : named;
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
