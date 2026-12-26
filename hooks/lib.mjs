// Shared dual-protocol I/O helper for Hanster Suite hooks (Claude Code / Codex + Antigravity).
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
      if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
        if (buf.trim()) segments.push(buf.trim());
        buf = '';
        i++;
        continue;
      }
    }
    buf += ch;
  }
  if (buf.trim()) segments.push(buf.trim());
  return segments;
}

const TRANSPARENT_WRAPPERS = new Set(['rtk', 'sudo', 'env', 'command', 'time', 'nice', 'nohup']);

export function unwrapCommandTokens(rawTokens) {
  let i = 0;
  while (i < rawTokens.length) {
    const tok = rawTokens[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok)) {
      i++;
      continue;
    }
    if (tok === 'rtk' && (rawTokens[i + 1] === 'bypass' || rawTokens[i + 1] === 'proxy')) {
      i += 2;
      continue;
    }
    if (TRANSPARENT_WRAPPERS.has(tok)) {
      i++;
      while (i < rawTokens.length && rawTokens[i].startsWith('-')) i++;
      continue;
    }
    break;
  }
  return rawTokens.slice(i);
}

export function isShellTool(toolName) {
  return /^(Bash|run_command)$/i.test(toolName);
}

export function isFileTool(toolName) {
  return /^(Read|Write|Edit|MultiEdit|read_file|write_file|edit_file|view_file)$/i.test(toolName);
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

// Interactive confirmation prompt: Antigravity uses force_ask, Claude Code uses ask,
// and Codex falls back to deny (Codex CLI does not support PreToolUse "ask" and would fail open).
export function emitAsk(ev, reason) {
  if (ev?.isAntigravity) {
    process.stdout.write(`${JSON.stringify({ decision: 'force_ask', reason })}\n`);
    return;
  }
  const decision = ev?.isCodex ? 'deny' : 'ask';
  process.stdout.write(
    `${JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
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
