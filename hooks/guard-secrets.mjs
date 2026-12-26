#!/usr/bin/env node
// PreToolUse guardrail: blocks reading or printing dotenv files, SSH private keys, and credential files.
// Safe template files (.env.example, .env.sample, .env.template, .env.dist) remain allowed.
import { basename, resolve } from 'node:path';
import {
  emitAllow, emitDeny, isFileTool, isShellTool, parseEvent, readHookPayload, splitShellSegments, unwrapCommandTokens,
} from './lib.mjs';

const SAFE_ENV_NAMES = /^\.env(?:\..+)?\.(example|sample|template|dist|schema)$/i;
const SAFE_SSH_FILES = /(^|[\\/])\.ssh[\\/](config|known_hosts|authorized_keys|.*\.pub)$/i;
const SENSITIVE_BASENAMES = [
  /^\.env(\..+)?$/i,
  /^id_(rsa|ed25519|ecdsa|dsa)$/i,
  /^credentials\.json$/i,
  /^service[-_]?account.*\.json$/i,
  /^\.netrc$/i,
  /^\.npmrc$/i,
  /^\.pypirc$/i,
  /\.(pem|p12|pfx|key)$/i,
  /^oauth_creds\.json$/i,
  /^antigravity-oauth-token$/i,
  /^\.credentials\.json$/i,
];
const SENSITIVE_PATHS = [
  /(^|[\\/])\.ssh([\\/]|$)/i,
  /(^|[\\/])\.aws[\\/]credentials\b/i,
  /(^|[\\/])\.gnupg([\\/]|$)/i,
  // Path-scoped because a bare auth.json is often a harmless locale file.
  /(^|[\\/])\.codex[\\/](.*[\\/])?auth\.json$/i,
  /(^|[\\/])opencode[\\/](auth|service)\.json$/i,
];

export function isSensitiveFilePath(rawPath) {
  if (!rawPath) return false;
  const cleaned = String(rawPath).trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned || /\s/.test(cleaned)) return false;
  if (SAFE_SSH_FILES.test(cleaned)) return false;
  const base = basename(cleaned);
  if (SAFE_ENV_NAMES.test(base)) return false;
  if (SENSITIVE_BASENAMES.some((re) => re.test(base))) return true;
  if (SENSITIVE_PATHS.some((re) => re.test(cleaned))) return true;
  return false;
}

const READ_COMMAND_RE =
  /\b(cat|head|tail|less|more|bat|sed|awk|grep|rg|strings|xxd|base64|jq|yq|nl|tac|od|hexdump|dd|cut|sort|diff|cp|scp|curl|tar|zip|rsync|pbcopy|xclip|source|\.)\b/;
const KEYCHAIN_DUMP_RE = /\bsecurity\s+find-(?:generic|internet)-password\b[\s\S]*?(?:\s-w\b|-w\s)/;
const TOKEN_RE = /(?:'[^']*'|"[^"]*"|[^\s|;&()<>`]+)/g;
const SAFE_METADATA_ONLY_RE = /^\s*(ls|stat|test|\[)\b/;

// A jq field such as `.licenseInfo.key` looks like a private key file, but a jq filter cannot open files.
// Only the filter word itself is dropped, so every file argument, redirect, and other command is still checked.
const SHELL_WORD_RE = /(?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s'"\\])+/g;
const JQ_OPTION_VALUES = { '--arg': 2, '--argjson': 2, '--slurpfile': 2, '--rawfile': 2, '--indent': 1, '--library-path': 1, '-L': 1 };
const EXCLUDE_ATTACHED_RE = /^--(?:exclude|exclude-dir|exclude-pattern|ignore|ignore-dir|ignore-pattern)=/;
const EXCLUDE_FLAG_RE = /^--(?:exclude|exclude-dir|exclude-pattern|ignore|ignore-dir|ignore-pattern)$/;
const EXCLUDE_SPACE_FLAG_COMMANDS = new Set([
  'rsync', 'tar', 'gtar', 'grep', 'egrep', 'fgrep', 'ggrep', 'diff', 'gdiff',
  'ls', 'gls', 'tree', 'du', 'fd', 'rclone', 'ag', 'ack',
]);
const INTERPRETER_COMMANDS = new Set([
  'sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'python', 'python3', 'node', 'ruby', 'perl', 'eval', 'exec',
]);

function unquoteShellWord(word) {
  let out = '';
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && !inSingle) {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    out += ch;
  }
  return out;
}

// Outside single quotes the shell can still evaluate `$(...)`, backticks, or unquoted `<(...)`/`>(...)`.
function hasShellExpansion(word) {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const next = word[i + 1];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && !inSingle) {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle) {
      if (ch === '`' || (ch === '$' && next === '(')) return true;
      if (!inDouble && (ch === '<' || ch === '>') && next === '(') return true;
    }
  }
  return false;
}

function findJqFilter(words) {
  const [name, ...args] = unwrapCommandTokens(words);
  if (name === 'gh') {
    const i = args.findIndex((w) => /^(--jq|-q)$/.test(w));
    return i >= 0 ? args[i + 1] : args.find((w) => w.startsWith('--jq='));
  }
  if (name !== 'jq' || args.some((w) => /^(--from-file|-[A-Za-z]*f[A-Za-z]*)$/.test(w))) return undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--') return args[i + 1];
    if (!args[i].startsWith('-')) return args[i];
    i += JQ_OPTION_VALUES[args[i]] || 0;
  }
  return undefined;
}

function dropJqFilters(command) {
  return splitShellSegments(command)
    .map((segment) => {
      const words = segment.match(SHELL_WORD_RE) || [];
      const filter = findJqFilter(words);
      if (!filter || hasShellExpansion(filter)) return segment;
      words.splice(words.indexOf(filter), 1);
      return words.join(' ');
    })
    .join('\n');
}

// Pattern-only exclude/ignore flags (never --exclude-from / --ignore-file, which read the file) do not open secrets.
function dropExcludeFlags(command) {
  return splitShellSegments(command)
    .map((segment) => {
      const words = segment.match(SHELL_WORD_RE) || [];
      const [cmdName] = unwrapCommandTokens(words);
      if (!cmdName || INTERPRETER_COMMANDS.has(cmdName)) return segment;
      const kept = [];
      let afterDoubleDash = false;
      let changed = false;
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const unquoted = unquoteShellWord(w);
        if (unquoted === '--') {
          afterDoubleDash = true;
          kept.push(w);
          continue;
        }
        if (!afterDoubleDash && !hasShellExpansion(w)) {
          if (EXCLUDE_ATTACHED_RE.test(unquoted)) {
            changed = true;
            continue;
          }
          if (
            EXCLUDE_SPACE_FLAG_COMMANDS.has(cmdName) &&
            EXCLUDE_FLAG_RE.test(unquoted) &&
            i + 1 < words.length &&
            !/^(\d*|&)[<>]/.test(words[i + 1]) &&
            !hasShellExpansion(words[i + 1])
          ) {
            changed = true;
            i++;
            continue;
          }
        }
        kept.push(w);
      }
      return changed ? kept.join(' ') : segment;
    })
    .join('\n');
}

// `cat > note.md <<'EOF'` writes text and reads nothing: the quoted delimiter stops the shell from expanding the
// body. Anything less exact, or a later command that could run the file, keeps the body checked.
const WRITE_NOTE_RE = /^cat\s*>>?\s*(['"]?)[^\s'"|;&<>$`()#]+\.(?:md|markdown|txt|rst)\1$/i;
const COULD_RUN_FILE_RE = /\b(?:sh|bash|zsh|source|eval|exec|xargs|python3?|node|ruby|perl|chmod)\b|(?:^|\s)\.\s/;

function dropNoteBody(command) {
  const [header, ...lines] = command.split('\n');
  const tag = header.match(/(?<!<)<<-?\s*(['"])(\w+)\1/);
  if (!tag || !WRITE_NOTE_RE.test(header.replace(tag[0], '').trim())) return command;
  const end = lines.findIndex((line) => line.trim() === tag[2]);
  const after = lines.slice(end + 1).join('\n');
  return end < 0 || COULD_RUN_FILE_RE.test(after) ? command : `${header}\n${after}`;
}

const PATCH_PATH_RE =/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm;

export function checkSecretsEvent(ev) {
  if (!ev) return null;
  if (ev.toolName === 'apply_patch') {
    const target = [...ev.command.matchAll(PATCH_PATH_RE)].map((m) => m[1].trim()).find(isSensitiveFilePath);
    return target ? checkSecretsEvent({ ...ev, toolName: 'Edit', command: '', filePath: target }) : null;
  }
  if (isFileTool(ev.toolName) && isSensitiveFilePath(ev.filePath)) {
    return `Blocked by Hanster guard-secrets: direct access to sensitive file "${ev.filePath}" is denied. Inspect safe templates (.env.example) or ask the user to handle secrets directly.`;
  }
  if (isShellTool(ev.toolName) && ev.command) {
    const cmd = ev.command.trim();
    if (KEYCHAIN_DUMP_RE.test(cmd)) {
      return 'Blocked by Hanster guard-secrets: dumping raw macOS Keychain passwords via "security ... -w" is denied.';
    }
    if (SAFE_METADATA_ONLY_RE.test(cmd) && !/[|;&`]/.test(cmd)) return null;
    if (!READ_COMMAND_RE.test(cmd) && !/<[\s]*[^\s]/.test(cmd) && !/\b(python|python3|node|ruby|perl)\b/.test(cmd)) {
      return null;
    }
    const tokens = dropExcludeFlags(dropJqFilters(dropNoteBody(cmd))).match(TOKEN_RE) || [];
    for (const tok of tokens) {
      // Also split quoted strings on whitespace and punctuation so `bash -c "cat .env"` and `python3 -c "open('.env')"` cannot bypass tokenization.
      const subParts = tok.split(/[\s'"()\[\],`]+/).filter(Boolean);
      for (const part of [tok, ...subParts]) {
        const stripped = part.replace(/^<+/, '').replace(/^[^=]+=/, '');
        if (isSensitiveFilePath(stripped)) {
          return `Blocked by Hanster guard-secrets: command accesses sensitive file "${stripped}". Never read or print secrets in tool output.`;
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
    const reason = checkSecretsEvent(ev);
    if (reason) emitDeny(ev.isAntigravity, reason);
    else emitAllow();
  } catch {
    emitAllow();
  }
}
