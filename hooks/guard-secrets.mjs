#!/usr/bin/env node
// PreToolUse guardrail: blocks reading or printing dotenv files, SSH private keys, and credential files.
// Safe template files (.env.example, .env.sample, .env.template, .env.dist) remain allowed.
import { basename, resolve } from 'node:path';
import { emitAllow, emitDeny, isFileTool, isShellTool, parseEvent, readHookPayload } from './lib.mjs';

const SAFE_ENV_NAMES = /^\.env\.(example|sample|template|dist|schema)$/i;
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
];
const SENSITIVE_PATHS = [
  /(^|[\\/])\.ssh([\\/]|$)/i,
  /(^|[\\/])\.aws[\\/]credentials\b/i,
  /(^|[\\/])\.gnupg([\\/]|$)/i,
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
  /\b(cat|head|tail|less|more|bat|sed|awk|grep|rg|strings|xxd|base64|cp|scp|curl|tar|zip|rsync|pbcopy|xclip|source|\.)\b/;
const KEYCHAIN_DUMP_RE = /\bsecurity\s+find-(?:generic|internet)-password\b[\s\S]*?(?:\s-w\b|-w\s)/;
const TOKEN_RE = /(?:'[^']*'|"[^"]*"|[^\s|;&()<>`]+)/g;
const SAFE_METADATA_ONLY_RE = /^\s*(ls|stat|test|\[)\b/;

export function checkSecretsEvent(ev) {
  if (!ev) return null;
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
    const tokens = cmd.match(TOKEN_RE) || [];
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
