#!/usr/bin/env node
// Compact, zero-dependency codebase map so agents reuse existing helpers/components first.
// Inspired by DietrichGebert/ponytail hooks/ponytail-map.js (MIT).
// shortcut: regex-based top-level symbol extraction (misses nested/dynamic definitions); upgrade to tree-sitter if exact AST indexing is ever needed.
import { execFileSync } from 'node:child_process';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';

const DEFAULT_BUDGET = Number(process.env.HANSTER_MAP_CHARS || 2000);
const MAX_FILES = 4000;
const MAX_READ_BYTES = 65536;
const SRC_EXT = /\.(py|js|jsx|mjs|cjs|ts|tsx|go|rs|rb|java|kt|php|swift|cs)$/;
const SKIP_DIR = /(^|\/)(node_modules|\.git|dist|build|out|vendor|venv|\.venv|__pycache__|coverage|\.next|target|migrations|versions|fixtures|tests?|__tests__|spec|\.scratch|\.recast|\.impeccable|\.worktrees)(\/|$)/;
const SKIP_FILE = /(^|\/)(test_[^/]*|[^/]*(_test|\.test|\.spec|\.gen|\.min|\.d)\.[a-z]+)$/;
const NAME_RE = /^(?:type\s+)?(?:[\w$]+\s+as\s+)?([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)$/;
const SAFE_PATH = /^[\w.@+$()[\]\/-]+$/;
const SHARED_DIR = /(util|helper|lib|common|shared|service|component|hook|core|model|schema|api)/i;

const PATTERNS = {
  py: [/^(?:async\s+)?def\s+([A-Za-z]\w*)/gm, /^class\s+([A-Za-z]\w*)/gm],
  js: [
    /^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm,
    /^export\s*\{([^}]*)\}/gm,
  ],
  go: [/^func\s+(?:\([^)]*\)\s*)?([A-Z]\w*)/gm, /^type\s+([A-Z]\w*)/gm],
  rs: [/^pub(?:\([^)]*\))?\s+(?:async\s+)?(?:fn|struct|enum|trait|type)\s+(\w+)/gm],
  rb: [/^\s*(?:def|class|module)\s+([A-Za-z][\w.]*)/gm],
  jvm: [/^\s*(?:public\s+)?(?:static\s+)?(?:final\s+)?(?:class|interface|enum|record)\s+(\w+)/gm],
};

const EXT_TO_LANG = {
  py: 'py',
  js: 'js', jsx: 'js', mjs: 'js', cjs: 'js', ts: 'js', tsx: 'js',
  go: 'go',
  rs: 'rs',
  rb: 'rb',
  java: 'jvm', kt: 'jvm', swift: 'jvm', cs: 'jvm', php: 'jvm',
};

function listFiles(root) {
  try {
    const tracked = execFileSync('git', ['ls-files'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
      maxBuffer: 64 * 1024 * 1024,
    }).split('\n').filter(Boolean).slice(0, MAX_FILES * 5);
    if (tracked.length) return tracked;
  } catch {
    // Not a git repo or git unavailable; fall back to bounded walk.
  }

  const out = [];
  function walk(dir, depth) {
    if (depth > 6 || out.length > MAX_FILES * 5) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      const full = join(dir, ent.name);
      const rel = relative(root, full).replace(/\\/g, '/');
      if (ent.isDirectory()) {
        if (!SKIP_DIR.test(`${rel}/`)) walk(full, depth + 1);
      } else {
        out.push(rel);
      }
    }
  }
  walk(root, 0);
  return out;
}

function extractNames(file, text) {
  const lang = EXT_TO_LANG[extname(file).slice(1)];
  if (!lang) return [];
  const names = [];
  for (const re of PATTERNS[lang]) {
    for (const match of text.matchAll(re)) {
      for (const raw of match[1].split(',')) {
        const cleaned = (raw.trim().match(NAME_RE) || [])[1];
        if (cleaned && !cleaned.startsWith('_') && !names.includes(cleaned)) {
          names.push(cleaned);
        }
      }
    }
  }
  return names;
}

export function buildCodebaseMap(root = process.cwd(), { budget = DEFAULT_BUDGET } = {}) {
  const absRoot = resolve(root);
  const files = listFiles(absRoot)
    .filter((f) => SAFE_PATH.test(f) && SRC_EXT.test(f) && !SKIP_DIR.test(f) && !SKIP_FILE.test(f))
    .slice(0, MAX_FILES)
    .sort((a, b) => (Number(SHARED_DIR.test(b)) - Number(SHARED_DIR.test(a))) || a.localeCompare(b));

  const dirs = new Map();
  for (const file of files) {
    const full = join(absRoot, file);
    let text;
    try {
      if (!lstatSync(full).isFile()) continue;
      text = readFileSync(full, 'utf8').slice(0, MAX_READ_BYTES);
    } catch {
      continue;
    }
    const names = extractNames(file, text);
    if (!names.length) continue;
    const dir = dirname(file) === '.' ? '.' : dirname(file);
    const list = dirs.get(dir) || [];
    list.push(names);
    dirs.set(dir, list);
  }

  const lines = [];
  let used = 0;
  let skipped = 0;
  for (const [dir, perFile] of dirs) {
    const perFileLimit = perFile.length > 8 ? 1 : 3;
    const unique = [...new Set(perFile.flatMap((n) => n.slice(0, perFileLimit)))];
    const line = `${dir}/: ${unique.slice(0, 30).join(', ')}${unique.length > 30 ? ', ...' : ''}`;
    if (used + line.length > budget) {
      skipped++;
      continue;
    }
    lines.push(line);
    used += line.length + 1;
  }

  if (!lines.length) return '';
  return (
    'Codebase map (existing exports — reuse before adding new code):\n' +
    lines.join('\n') +
    (skipped ? `\n(${skipped} more folders omitted by budget)` : '')
  );
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isCli) {
  const map = buildCodebaseMap(process.argv[2] || process.cwd());
  if (map) process.stdout.write(`${map}\n`);
}
