#!/usr/bin/env node
// PreToolUse guardrail: hard-blocks root/home/workspace deletes and prompts user confirmation before deleting outside the workspace.
import { homedir, tmpdir } from 'node:os';
import { isAbsolute, normalize, parse, relative, resolve } from 'node:path';
import { emitAllow, emitAsk, emitDeny, isShellTool, parseEvent, readHookPayload, splitShellSegments } from './lib.mjs';

const HOME = resolve(homedir());
const TMP_ROOTS = [...new Set([resolve('/tmp'), resolve('/private/tmp'), resolve(tmpdir())])];

function isRootPath(absPath) {
  return absPath === '/' || absPath === parse(absPath).root;
}

function isInside(parent, candidate) {
  const rel = relative(parent, candidate);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

function isExplicitTempSubpath(raw, absPath) {
  const cleaned = raw.replace(/^['"]|['"]$/g, '');
  if (!isAbsolute(cleaned) && !cleaned.startsWith('$TMPDIR/') && !cleaned.startsWith('${TMPDIR}/')) {
    return false;
  }
  return TMP_ROOTS.some((tmp) => isInside(tmp, absPath));
}

function expandTarget(raw, baseDir) {
  let token = raw.replace(/^['"]|['"]$/g, '');
  if (!token) return null;
  if (token === '~' || token === '$HOME' || token === '${HOME}') return HOME;
  if (token.startsWith('~/')) token = resolve(HOME, token.slice(2));
  else if (token.startsWith('$HOME/')) token = resolve(HOME, token.slice(6));
  else if (token.startsWith('${HOME}/')) token = resolve(HOME, token.slice(8));
  return normalize(isAbsolute(token) ? token : resolve(baseDir, token));
}

function tokenize(segment) {
  const out = [];
  const re = /'([^']*)'|"([^"]*)"|(\S+)/g;
  for (const m of segment.matchAll(re)) {
    out.push(m[1] ?? m[2] ?? m[3]);
  }
  return out;
}

export function checkDeleteOutsideEvent(ev, env = process.env, depth = 0) {
  if (!ev || !isShellTool(ev.toolName) || !ev.command || depth > 2) return null;
  const workspace = resolve(ev.cwd || process.cwd());
  let currentDir = workspace;
  const allowOutside = env.HANSTER_ALLOW_OUTSIDE_DELETE === '1';

  for (const seg of splitShellSegments(ev.command)) {
    const rawTokens = tokenize(seg);
    let start = 0;
    while (start < rawTokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(rawTokens[start])) start++;
    const tokens = rawTokens.slice(start);
    if (!tokens.length) continue;

    if (/^(sh|bash|zsh)$/.test(tokens[0]) && tokens[1] === '-c' && tokens[2]) {
      const nested = checkDeleteOutsideEvent({ ...ev, command: tokens[2], cwd: currentDir }, env, depth + 1);
      if (nested) return nested;
      continue;
    }

    // Track `cd <dir>` inside chained commands so subsequent relative deletes resolve accurately.
    if (tokens[0] === 'cd' && tokens[1]) {
      const next = expandTarget(tokens[1], currentDir);
      if (next) currentDir = next;
      continue;
    }

    if (tokens[0] === 'rm') {
      const targets = tokens.slice(1).filter((t) => !t.startsWith('-'));
      for (const raw of targets) {
        if (/^\$|\$\{/.test(raw) && !raw.startsWith('$HOME') && !raw.startsWith('${HOME}')) continue;
        const abs = expandTarget(raw, currentDir);
        if (!abs) continue;
        if (isRootPath(abs) || abs === HOME || abs === workspace) {
          return {
            action: 'deny',
            reason: `Blocked by Hanster guard-delete-outside: refusing to delete root/home/workspace path "${raw}".`,
          };
        }
        if (!allowOutside && !isInside(workspace, abs) && !isExplicitTempSubpath(raw, abs)) {
          return {
            action: 'ask',
            reason: `Confirm delete outside workspace: "${raw}" resolves to "${abs}" (outside "${workspace}"). Approve to continue or re-run with HANSTER_ALLOW_OUTSIDE_DELETE=1 after user confirmation.`,
          };
        }
      }
    }

    if (tokens[0] === 'find' && tokens.includes('-delete')) {
      const paths = [];
      for (const tok of tokens.slice(1)) {
        if (tok.startsWith('-') || tok === '(' || tok === '!') break;
        paths.push(tok);
      }
      const checkList = paths.length ? paths : ['.'];
      for (const raw of checkList) {
        const abs = expandTarget(raw, currentDir);
        if (!abs) continue;
        if (isRootPath(abs) || abs === HOME) {
          return {
            action: 'deny',
            reason: `Blocked by Hanster guard-delete-outside: refusing "find ... -delete" on root/home path "${abs}".`,
          };
        }
        if (!allowOutside && !isInside(workspace, abs) && abs !== workspace && !isExplicitTempSubpath(raw, abs)) {
          return {
            action: 'ask',
            reason: `Confirm "find ... -delete" outside workspace: targets "${abs}" (outside "${workspace}").`,
          };
        }
      }
    }

    if (tokens[0] === 'git') {
      let gitDir = currentDir;
      let idx = 1;
      if (tokens[1] === '-C' && tokens[2]) {
        gitDir = expandTarget(tokens[2], currentDir) || currentDir;
        idx = 3;
      }
      if (tokens[idx] === 'clean' && tokens.slice(idx + 1).some((t) => /^-[a-z]*f|--force/.test(t))) {
        if (!allowOutside && gitDir !== workspace && !isInside(workspace, gitDir)) {
          return {
            action: 'ask',
            reason: `Confirm "git clean" outside workspace: targets "${gitDir}" (outside "${workspace}").`,
          };
        }
      }
    }

    // Catch inline script deletion calls (Python shutil.rmtree/os.remove/unlink, Node fs.rmSync/rmdirSync/unlinkSync).
    if (/^(python|python3|node|ruby|perl)$/.test(tokens[0])) {
      const callRe = /\b(?:rmtree|remove|unlink|rmSync|rmdirSync|unlinkSync|rm)\s*\(\s*(['"])([^'"]+)\1/g;
      for (const m of seg.matchAll(callRe)) {
        const raw = m[2];
        const abs = expandTarget(raw, currentDir);
        if (!abs) continue;
        if (isRootPath(abs) || abs === HOME || abs === workspace) {
          return {
            action: 'deny',
            reason: `Blocked by Hanster guard-delete-outside: inline script refuses to delete root/home/workspace path "${raw}".`,
          };
        }
        if (!allowOutside && !isInside(workspace, abs) && !isExplicitTempSubpath(raw, abs)) {
          return {
            action: 'ask',
            reason: `Confirm inline script delete outside workspace: targets "${abs}" (outside "${workspace}").`,
          };
        }
      }
    }
  }
  return null;
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isCli) {
  try {
    const ev = parseEvent(readHookPayload());
    const verdict = checkDeleteOutsideEvent(ev);
    if (!verdict) emitAllow();
    else if (verdict.action === 'deny') emitDeny(ev.isAntigravity, verdict.reason);
    else emitAsk(ev, verdict.reason);
  } catch {
    emitAllow();
  }
}
