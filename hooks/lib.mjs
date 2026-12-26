// Shared I/O and shell-parsing helpers for Hanster Suite hooks (Claude Code, Codex, Antigravity, OpenCode).
// Fail-open on malformed stdin or internal error so a hook defect never bricks unrelated work.
import { readFileSync } from 'node:fs';

export function readHookPayload() {
  try {
    const raw = readFileSync(0, 'utf8').trim();
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isCodexClient(payload, env = process.env, argv = process.argv) {
  const clientIdx = Array.isArray(argv) ? argv.indexOf('--client') : -1;
  if (clientIdx >= 0 && argv[clientIdx + 1]) {
    if (argv[clientIdx + 1] === 'codex') return true;
    if (argv[clientIdx + 1] === 'claude') return false;
  }
  if (env.HANSTER_HOOK_CLIENT === 'codex') return true;
  if (env.HANSTER_HOOK_CLIENT === 'claude') return false;
  if (env.CODEX_THREAD_ID || env.CODEX_SANDBOX || env.CODEX_HOME) return true;
  if (payload && typeof payload === 'object') {
    if ('codex_thread_id' in payload) return true;
    if (
      typeof payload.transcript_path === 'string' &&
      /(^|[\\/])\.codex([\\/]|$)/i.test(payload.transcript_path)
    ) {
      return true;
    }
  }
  return false;
}

export function parseEvent(payload, env = process.env) {
  if (!payload || typeof payload !== 'object') return null;
  const isAntigravity =
    'toolCall' in payload ||
    'workspacePaths' in payload ||
    'conversationId' in payload ||
    'artifactDirectoryPath' in payload;

  if (isAntigravity) {
    const tc = payload.toolCall || {};
    const args = tc.args || {};
    return {
      isAntigravity: true,
      isCodex: false,
      toolName: String(tc.name || ''),
      command: typeof args.CommandLine === 'string' ? args.CommandLine : '',
      filePath:
        typeof args.Path === 'string'
          ? args.Path
          : typeof args.AbsolutePath === 'string'
            ? args.AbsolutePath
            : typeof args.TargetFile === 'string'
              ? args.TargetFile
              : typeof args.SearchPath === 'string'
                ? args.SearchPath
                : '',
      cwd:
        typeof payload.cwd === 'string' && payload.cwd
          ? payload.cwd
          : Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]
            ? String(payload.workspacePaths[0])
            : process.cwd(),
    };
  }

  const input = payload.tool_input || {};
  return {
    isAntigravity: false,
    isCodex: isCodexClient(payload, env),
    toolName: String(payload.tool_name || ''),
    command: typeof input.command === 'string' ? input.command : '',
    filePath: typeof input.file_path === 'string' ? input.file_path : '',
    cwd: typeof payload.cwd === 'string' && payload.cwd ? payload.cwd : process.cwd(),
  };
}

export function splitShellSegments(command) {
  const segments = [];
  let buf = '';
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    const next = command[i + 1];
    if (escaped) {
      buf += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && !inSingle) {
      buf += ch;
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      buf += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      buf += ch;
      continue;
    }
    if (!inSingle && !inDouble) {
      if (ch === ';' || ch === '\n') {
        if (buf.trim()) segments.push(buf.trim());
        buf = '';
        continue;
      }
      // Pipes, background jobs, and subshells each start a new command; `2>&1`, `&>` and `>|` are redirects.
      const isRedirect = command[i - 1] === '>' || (ch === '&' && next === '>');
      if ((ch === '&' || ch === '|') && !isRedirect) {
        if (buf.trim()) segments.push(buf.trim());
        buf = '';
        if (next === ch) i++;
        continue;
      }
      if (ch === '(' || ch === ')' || ch === '`') {
        if (buf.trim()) segments.push(buf.trim());
        buf = '';
        continue;
      }
    }
    buf += ch;
  }
  if (buf.trim()) segments.push(buf.trim());
  return segments;
}

const TRANSPARENT_WRAPPERS = new Set([
  'rtk', 'sudo', 'env', 'command', 'exec', 'time', 'timeout', 'nice', 'nohup', 'xargs',
]);
const SHELL_KEYWORDS = new Set(['if', 'then', 'elif', 'else', 'while', 'until', 'do', '{', '!']);
const WRAPPER_OPTION_WITH_VALUE = /^-[uUgCsI]$/;

// An absolute path, quotes, or a leading backslash still run the same program.
function commandName(token) {
  return token.replace(/^['"\\]+|['"]+$/g, '').replace(/^.*\//, '');
}

function dropRedirects(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    if (/^(\d*|&)[<>]/.test(tokens[i])) {
      if (/^(\d*|&)[<>]+[|&]?$/.test(tokens[i])) i++;
      continue;
    }
    out.push(tokens[i]);
  }
  return out;
}

export function unwrapCommandTokens(quotedTokens) {
  const rawTokens = dropRedirects(quotedTokens);
  let i = 0;
  while (i < rawTokens.length) {
    const tok = commandName(rawTokens[i]);
    if (SHELL_KEYWORDS.has(rawTokens[i]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(rawTokens[i])) {
      i++;
      continue;
    }
    if (tok === 'rtk' && (rawTokens[i + 1] === 'bypass' || rawTokens[i + 1] === 'proxy')) {
      i += 2;
      continue;
    }
    if (TRANSPARENT_WRAPPERS.has(tok)) {
      i++;
      while (i < rawTokens.length && /^(-|\d+(\.\d+)?[smhd]?$)/.test(rawTokens[i])) {
        i += WRAPPER_OPTION_WITH_VALUE.test(rawTokens[i]) ? 2 : 1;
      }
      continue;
    }
    break;
  }
  const rest = rawTokens.slice(i);
  if (rest.length) rest[0] = commandName(rest[0]);
  return rest;
}

export function isShellTool(toolName) {
  return /^(Bash|run_command)$/i.test(toolName);
}

export function isFileTool(toolName) {
  return /^(Read|Write|Edit|MultiEdit|read_file|write_file|edit_file|view_file|grep_search|write_to_file|replace_file_content|multi_replace_file_content)$/i.test(
    toolName
  );
}

export function emitDeny(isAntigravity, reason) {
  if (isAntigravity) {
    process.stdout.write(`${JSON.stringify({ decision: 'deny', reason })}\n`);
    return;
  }
  process.stdout.write(
    `${JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    })}\n`
  );
}

// Only Claude Code reliably shows a hook confirmation. Codex does not support PreToolUse "ask", OpenCode
// plugins can only block, and Antigravity auto-approves force_ask under --dangerously-skip-permissions.
export function denyInsteadOfAsk(reason) {
  return `${reason} This agent cannot show a confirmation prompt, so do not retry or work around it: ask the user to run the command themselves.`;
}

export function emitAsk(ev, reason) {
  if (ev?.isAntigravity || ev?.isCodex) {
    emitDeny(ev.isAntigravity, denyInsteadOfAsk(reason));
    return;
  }
  process.stdout.write(
    `${JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: reason,
      },
    })}\n`
  );
}

export function emitAllow() {
  process.stdout.write('{}\n');
}

export function emitSessionContext(isAntigravity, text) {
  if (!text) {
    process.stdout.write('{}\n');
    return;
  }
  if (isAntigravity) {
    process.stdout.write(
      `${JSON.stringify({
        injectSteps: [{ systemMessage: { systemMessage: text } }],
      })}\n`
    );
    return;
  }
  process.stdout.write(
    `${JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext: text,
      },
    })}\n`
  );
}
