#!/usr/bin/env node
// Zero-dep deterministic Pareto UI/UX & Frontend Engineering scanner for `recast` v6.
// Uses only node:fs, node:path, node:os, and node:crypto (no network, no child_process, no env reads).
// Detects:
//   1. Shared Primitive Owners (fan-in UI importer graph: 20% files controlling 80% of UI)
//   2. Wave-1 AI slop + Wave-2 AI slop pile-up (>=3 distinct Wave-2 tells in one file)
//   3. Senior Frontend & UX engineering lints (unbounded pagination, conditional table
//      row action slots, native title= tooltips, confirm-modal spam, accent-colored dashes,
//      motion/a11y traps, missing square icon button / toast / Cmd+K / sorting / optimistic UI)
//   4. Per-repo isolated wiring preservation snapshot (--before [path|auto] / --kept [path|auto])
//
// Usage:
//   node slop-scan.mjs <ui-dir> [--before [snap.json]] [--kept [snap.json]] [--allow-dir-mismatch] [--json]
//   node slop-scan.mjs --self-test

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, normalize, relative, resolve } from 'node:path';

const UI_EXTS = new Set(['.tsx', '.jsx', '.ts', '.js', '.vue', '.svelte', '.html', '.css', '.scss']);
const IGNORE_DIRS = new Set([
  '.git', 'node_modules', '.next', 'dist', 'build', 'out', 'coverage',
  '.turbo', '.nuxt', '.svelte-kit', 'target', '.venv', 'venv', '__pycache__',
]);
const TEST_RE = /(\.(test|spec)\.[jt]sx?$)|(__tests__|__mocks__|fixtures|stories)/i;
const NON_UI_PATH_RE = /(?:^|\/)(?:api|lib|utils?|services?|types?|hooks?|store|constants?)\//i;

// Wave-1 absolute slop and layout traps
const CLICHE_ICON_NAMES = 'Sparkles|Wand2|WandSparkles|PartyPopper|Brain|BrainCircuit|Bot|Rocket|Orbit|Stars';
const CLICHE_ICON_JSX_RE = new RegExp(`<(?:${CLICHE_ICON_NAMES})(?:Icon)?\\b|\\bconfetti\\b`, 'g');
const CLICHE_ICON_IMPORT_RE = /import\s*\{([^}]*)\}\s*from\s*["'](?:lucide-react|@phosphor-icons\/react|@tabler\/icons-react|@heroicons\/react(?:\/[^"']+)?|@radix-ui\/react-icons|@iconify\/react|react-icons(?:\/[^"']+)?)["']/g;
const CLICHE_ICON_IDENT_RE = new RegExp(`\\b(?:${CLICHE_ICON_NAMES})(?:Icon)?\\b`, 'g');

const WAVE1_RULES = [
  { id: 'purple-gradient', re: /\b(?:from|via|to)-(?:purple|violet|indigo|fuchsia)-\d{2,3}\b/g, msg: 'Default purple/indigo gradient token' },
  { id: 'icon-tile-box', re: /className\s*=\s*["'][^"']*\b(?:bg-(?:indigo|purple|violet|blue|sky|cyan|emerald|amber|zinc|slate|gray)-(?:50|100|500\/10|500\/15|500\/20))[^"']*\brounded-(?:xl|2xl|full)\b[^"']*\bp-[234]\b[^"']*["'][^>]*>\s*<[A-Z][A-Za-z0-9]*(?:Icon)?\b/g, msg: 'Decorative tinted rounded icon tile box' },
  { id: 'raw-hex-color', re: /(?<!var\()#[0-9a-fA-F]{3,8}\b/g, msg: 'Hardcoded hex color outside token file' },
  { id: 'inert-control', re: /href\s*=\s*["']#["']|onClick\s*=\s*\{\s*\(\s*\)\s*=>\s*\{\s*\}\s*\}|coming soon/gi, msg: 'Inert/placebo control' },
  { id: 'emoji-chrome', re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, msg: 'Emoji in UI code' },
  { id: 'generic-greeting', re: /\b(?:Good morning|Good afternoon|Good evening|Welcome back),/gi, msg: 'Generic dashboard greeting header' },
  { id: 'viewport-100vw', re: /\bw-screen\b|\bw-\[100vw\]|\bwidth\s*:\s*100vw\b/g, msg: '100vw/w-screen causes horizontal scrollbar overflow' },
  { id: 'unbounded-fixed-box', re: /\b(?:w|h)-\[(?:[5-9]\d{2}|[1-9]\d{3})px\]/g, msg: 'Large fixed px box (pair with max-w/max-h)' },
];

// Wave-2 AI slop tells (individually contextual; >=3 distinct tells in one file = WAVE2_SLOP_PILEUP)
const WAVE2_RULES = [
  { id: 'border-l-stripe', re: /\bborder-[lr]-(?:2|4|8)\b/g, msg: 'Colored left/right accent border stripe' },
  { id: 'tracked-caps', re: /\buppercase\b[^"'\n]{0,40}\btracking-(?:wider|widest)\b|\btracking-(?:wider|widest)\b[^"'\n]{0,40}\buppercase\b|letter-spacing\s*[:=]\s*["']?(?:0\.0[89]em|0\.[1-9]\d*em|[1-9](?:\.\d+)?(?:px)?)["']?[^>]*>[A-Z0-9\s.&·/-]{6,}</g, msg: 'Tracked uppercase eyebrow/label' },
  { id: 'backdrop-blur', re: /\bbackdrop-blur(?:-[a-z0-9]+)?\b|backdrop-filter\s*:\s*blur/g, msg: 'backdrop-blur usage (check dose cap)' },
  { id: 'cream-editorial', re: /#(?:f4f1ea|faf8f5|fdfbf7|f7f4ee)\b|Instrument\s+Serif/gi, msg: 'Wave-2 cream/Instrument-Serif template signature' },
  { id: 'three-card-grid', re: /\b(?:sm:|md:|lg:)?grid-cols-3\b/g, msg: '3-column symmetric grid (verify not AI card trio filler)' },
  { id: 'hype-copy', re: /\b(?:supercharge|seamless(?:ly)?|revolutionize|game-changing|unlock the power|AI-powered)\b/gi, msg: 'AI hype copy' },
  { id: 'numbered-section-cliche', re: />\s*0[1-9]\s*(?:\/|\u2014|\u2013|-)\s*</g, msg: 'Decorative numbered section marker (01 / 02)' },
  { id: 'ambient-glow-orb', re: /<radialGradient\b[\s\S]{0,600}stop-opacity\s*=\s*["']0(?:\.0+)?["'][\s\S]{0,1200}<circle\b[^>]*\br\s*=\s*["'](?:[1-9]\d{2,})["']|radial-gradient\([^)]+\)[^;}{]{0,160}blur\(/gi, msg: 'Decorative corner radial glow orb' },
];

// Senior motion, interaction, and a11y mechanical lints
const CRAFT_RULES = [
  { id: 'transition-all', re: /\btransition-all\b|transition\s*:\s*all\b/g, msg: 'Unbounded transition-all (name exact properties)' },
  { id: 'ease-in-ui', re: /\bease-in\b(?!-out)|transition-timing-function\s*:\s*ease-in\b(?!-out)/g, msg: 'ease-in on UI feels sluggish (use custom ease-out)' },
  { id: 'scale-zero-enter', re: /\bscale-0\b|scale\(\s*0(?:\.0+)?\s*\)/g, msg: 'scale(0) entrance looks unnatural (start at 0.95+)' },
  { id: 'window-confirm-alert', re: /\bwindow\.(?:confirm|alert|prompt)\s*\(/g, msg: 'Blocking browser confirm/alert/prompt (use Undo toast or dialog)' },
  { id: 'div-onclick', re: /<(?:div|span)\b(?![^>]*\brole\s*=)[^>]*\bonClick\s*=/g, msg: 'Non-semantic clickable div/span (use <button> or <a>)' },
  { id: 'viewport-100vh', re: /\bh-screen\b|\bheight\s*:\s*100vh\b/g, msg: '100vh breaks under mobile toolbars (use 100dvh or 100svh)' },
  { id: 'will-change-all', re: /\bwill-change\s*:\s*all\b/g, msg: 'will-change: all wastes GPU layers' },
  { id: 'hover-scale-card', re: /\bhover:scale-10[1235]\b/g, msg: 'hover:scale on cards/buttons causes layout jitter (use subtle surface/shadow shift)' },
];

const GREY_RE = /\b(?:bg|text|border|ring|divide|from|to)-(slate|gray|zinc|neutral|stone)-\d{2,3}\b/g;
const ACCENT_RE = /\b(?:bg|text|border|ring)-(blue|sky|cyan|teal|emerald|green|lime|yellow|amber|orange|red|rose|pink|fuchsia|purple|violet|indigo)-\d{2,3}\b/g;
const RADIUS_RE = /\brounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full))?\b/g;
const CTA_RE = />\s*(Get Started|Start Now|Try Free|Sign Up Now|Learn More|Submit|Save Changes|Save|Apply)\s*</g;
const ICON_LIB_RE = /from\s+["'](lucide-react|@phosphor-icons\/react|@tabler\/icons-react|@heroicons\/react(?:\/[^"']+)?|@radix-ui\/react-icons|@iconify\/react|react-icons(?:\/[^"']+)?)["']/g;
const IMPORT_RE = /(?:import\s+(?:[\s\S]*?\s+from\s+)?|export\s+(?:\*|\{[\s\S]*?\})\s+from\s+)["']([^"']+)["']/g;
const ARROW_CTA_RE = /(?:\u2192|\u2197|&rarr;|ArrowRight(?:Icon)?)/g;
const MIDDLE_DOT_RE = /(?:\s\u00b7\s|&middot;)/g;
const OUTLINE_NONE_RE = /\boutline-none\b|outline\s*:\s*none\b/g;
const UNBOUNDED_PAGE_RE = /\b(?:page_size|pageSize|limit)\s*:\s*(?:50|100|200|250|500|1000)\b/g;
const HAS_PAGINATION_RE = /\b(?:setPage|Pagination|TablePagination|nextPage|prevPage|has_next|total_pages|totalPages|useVirtualizer)\b/;
const NATIVE_TITLE_BTN_RE = /<(?:button|Button|a)\b[^>]*\btitle\s*=\s*(?:"[^"]+"|\{[^}]+\})/g;
const CONFIRM_DIALOG_RE = /<(?:ConfirmDialog|AlertDialog)\b/g;
const ACCENT_DASH_FALLBACK_RE = /(?::|\|\||\?\?)\s*["'](?:\u2014|-)["'][\s\S]{0,1600}text-(?:cool|accent|primary)|text-(?:cool|accent|primary)[^>\n]*>\s*(?:\u2014|-)\s*</g;
const CSS_VAR_DECL_RE = /(--[a-zA-Z0-9_-]+)['"]?\s*:/g;
const JS_SET_CSS_VAR_RE = /setProperty\(\s*["'`](--[a-zA-Z0-9_-]+)["'`]/g;
// Names built from an object key: setProperty('--' + k), setProperty(`--${k}`), [`--${k}`] and `--${k}: ${v}`. Captures the static prefix.
const JS_DYNAMIC_CSS_VAR_RE = /(?:setProperty\(|\[)\s*["'](--[a-zA-Z0-9_-]*)["']\s*\+\s*[\w$.]+\s*[,\])]|(?:setProperty\(|\[)\s*`(--[a-zA-Z0-9_-]*)\$\{[^{}]*\}`|(?<![\w-])(--[a-zA-Z0-9_-]*)\$\{[^{}]*\}\s*:/g;
const OBJECT_KEY_RE = /(?:[{,]|^)\s*["']?([a-zA-Z0-9_-]+)["']?\s*:/gm;
const CSS_VAR_USE_NO_FALLBACK_RE = /var\(\s*(--[a-zA-Z0-9_-]+)\s*\)/g;
const FRAMEWORK_CSS_VAR_RE = /^--(?:tw|radix|font|next|shadcn|popover|vaul|cmdk|sonner|recharts|swiper|reach|chakra|mantine|mui|ant|ds|vercel|framer|webkit|moz)-/i;

function walk(dir, root, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.well-known') continue;
    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) walk(join(dir, entry.name), root, out);
    } else if (entry.isFile()) {
      if (/\.d\.ts$/i.test(entry.name)) continue;
      const full = join(dir, entry.name);
      const rel = relative(root, full).replace(/\\/g, '/');
      if (UI_EXTS.has(extname(entry.name).toLowerCase()) && !TEST_RE.test(rel)) {
        out.push({ full, rel });
      }
    }
  }
  return out;
}

function matchCandidate(base, fileSet) {
  if (fileSet.has(base)) return base;
  for (const ext of ['.tsx', '.ts', '.jsx', '.js', '.css', '.scss', '.vue', '.svelte']) {
    if (fileSet.has(base + ext)) return base + ext;
  }
  for (const ext of ['.tsx', '.ts', '.jsx', '.js']) {
    if (fileSet.has(`${base}/index${ext}`)) return `${base}/index${ext}`;
  }
  return null;
}

function resolveLocalImport(fromRel, spec, fileSet) {
  if (!spec) return null;
  if (spec.startsWith('.')) {
    const candidateBase = normalize(join(dirname(fromRel), spec)).replace(/\\/g, '/');
    return matchCandidate(candidateBase, fileSet);
  }
  if (spec.startsWith('@/')) {
    const tail = spec.slice(2);
    for (const prefix of ['', 'src/', 'app/', 'ui/src/']) {
      const found = matchCandidate(`${prefix}${tail}`, fileSet);
      if (found) return found;
    }
  }
  return null;
}

function detectConditionalTableActions(content) {
  let count = 0;
  if (!/<tbody\b|DataTable/.test(content)) return 0;
  // Inspect <td> blocks that contain buttons/actions
  for (const m of content.matchAll(/<td\b[^>]*>([\s\S]{0,3000}?)<\/td>/g)) {
    const cell = m[1];
    if (!/<(?:button|Button)\b/.test(cell)) continue;
    const hasCondBtn =
      /\{[^{}\n]{1,80}\?\s*\(?[\s\S]{0,550}<(?:button|Button)\b[\s\S]{0,550}\)?\s*:\s*\(?\s*(?:null|<span\b)/.test(cell) ||
      /\{[^{}\n]{1,80}&&\s*\(?\s*<(?:button|Button)\b/.test(cell);
    if (hasCondBtn) count++;
  }
  return count;
}

const SMALL_DOT_W_RE = /(?:^|[\s:])w-(?:0\.5|1|1\.5|2|2\.5|3|3\.5|4|\[(?:[1-9]|1[0-6])px\])(?=$|\s)/;
const SMALL_DOT_H_RE = /(?:^|[\s:])h-(?:0\.5|1|1\.5|2|2\.5|3|3\.5|4|\[(?:[1-9]|1[0-6])px\])(?=$|\s)/;
const SMALL_DOT_SIZE_RE = /(?:^|[\s:])size-(?:0\.5|1|1\.5|2|2\.5|3|3\.5|4|\[(?:[1-9]|1[0-6])px\])(?=$|\s)/;
const LARGE_FIXED_SIZE_RE = /(?:^|[\s:])(?:w|h|size)-(?:[5-9](?:\.\d+)?|[1-9]\d+(?:\.\d+)?|\d+\/\d+|screen|\[(?:1[7-9]|[2-9]\d|[1-9]\d{2,})px\]|\[(?:1\.[1-9]|[2-9]|\d{2,})rem\])(?=$|\s)/;

function detectPulsingDots(content) {
  let count = 0;
  const seenSpans = new Set();
  for (const m of content.matchAll(/\banimate-(pulse|ping)\b/gi)) {
    let start = m.index;
    while (start > 0 && !/["'\n`<>]/.test(content[start - 1])) start--;
    let end = m.index + m[0].length;
    while (end < content.length && !/["'\n`<>]/.test(content[end])) end++;
    const key = `${start}:${end}`;
    if (seenSpans.has(key)) continue;
    seenSpans.add(key);
    const span = content.slice(start, end);
    if (!/\brounded-full\b/i.test(span)) continue;
    if (LARGE_FIXED_SIZE_RE.test(span)) continue;
    const isSmallDot = SMALL_DOT_SIZE_RE.test(span) || (SMALL_DOT_W_RE.test(span) && SMALL_DOT_H_RE.test(span));
    if (isSmallDot || m[1].toLowerCase() === 'ping') count++;
  }
  for (const m of content.matchAll(/<circle\b([^>]*)>/gi)) {
    const attrs = m[1] || '';
    if (!/\bclass\s*=\s*["'][^"']*pulse[^"']*["']/i.test(attrs)) continue;
    const rM = attrs.match(/\br\s*=\s*["']?([\d.]+)/i);
    if (rM && Number(rM[1]) > 10) continue;
    count++;
  }
  return count;
}

function detectSvgSlop(content) {
  let systemFontHero = 0;
  let chipStrip = 0;
  for (const m of content.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/gi)) {
    const attrs = m[1] || '';
    const body = m[2] || '';
    const vb = attrs.match(/viewBox\s*=\s*["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
    const wAttr = attrs.match(/\bwidth\s*=\s*["']?(\d+)/i);
    const width = vb ? Number(vb[1]) : (wAttr ? Number(wAttr[1]) : 0);
    if (width < 480) continue;

    // Hand-coded SVG hero/banner typography falling back to generic OS system fonts
    for (const tm of body.matchAll(/<text\b([^>]*)>/gi)) {
      const ta = tm[1] || '';
      const fsM = ta.match(/font-size\s*=\s*["']?([\d.]+)/i);
      const ffM = ta.match(/font-family\s*=\s*["']([^"']+)["']/i);
      const fontSize = fsM ? Number(fsM[1]) : 0;
      const primary = ffM ? ffM[1].split(',')[0].replace(/^['"]|['"]$/g, '').trim().toLowerCase() : '';
      if (fontSize >= 20 && /^(?:-apple-system|blinkmacsystemfont|segoe ui|helvetica(?: neue)?|arial|sans-serif|serif|ui-monospace|sfmono-regular|menlo|consolas|monospace|system-ui)$/.test(primary)) {
        systemFontHero++;
        break;
      }
    }

    // Row of >=4 small rounded chip rects sharing the same y coordinate inside a hero SVG
    const rectsByY = new Map();
    for (const rm of body.matchAll(/<rect\b([^>]*)>/gi)) {
      const ra = rm[1] || '';
      const yM = ra.match(/\by\s*=\s*["']?([\d.]+)/i);
      const hM = ra.match(/\bheight\s*=\s*["']?([\d.]+)/i);
      const rxM = ra.match(/\brx\s*=\s*["']?([\d.]+)/i);
      if (!yM || !hM || !rxM) continue;
      const h = Number(hM[1]);
      const rx = Number(rxM[1]);
      if (h >= 18 && h <= 28 && rx >= 4 && rx <= 14) {
        const yKey = yM[1];
        rectsByY.set(yKey, (rectsByY.get(yKey) || 0) + 1);
      }
    }
    if ([...rectsByY.values()].some((count) => count >= 4)) chipStrip++;
  }
  return { systemFontHero, chipStrip };
}

function countClicheIcons(content) {
  let count = (content.match(CLICHE_ICON_JSX_RE) || []).length;
  for (const m of content.matchAll(CLICHE_ICON_IMPORT_RE)) {
    const names = m[1].match(CLICHE_ICON_IDENT_RE);
    if (names) count += names.length;
  }
  return count;
}

function scanSource(content, rel) {
  const isTokenFile = /(?:globals?|tokens?|theme|variables|index)\.s?css$/i.test(rel);
  const isNonUiLogic = NON_UI_PATH_RE.test(rel) || /\.d\.ts$/i.test(rel);
  const hits = {};
  const wave2Tells = new Set();
  const craftHits = {};
  const feUxHits = {};

  if (!isNonUiLogic) {
    const clicheCount = countClicheIcons(content);
    if (clicheCount > 0) hits['ai-cliche-icons'] = clicheCount;

    for (const r of WAVE1_RULES) {
      if (r.id === 'raw-hex-color' && isTokenFile) continue;
      const m = content.match(r.re);
      if (m && m.length) hits[r.id] = m.length;
    }

    for (const r of WAVE2_RULES) {
      const m = content.match(r.re);
      if (m && m.length) {
        hits[r.id] = m.length;
        wave2Tells.add(r.id);
      }
    }

    const arrowCount = (content.match(ARROW_CTA_RE) || []).length;
    if (arrowCount >= 3) {
      hits['arrow-cta-spam'] = arrowCount;
      wave2Tells.add('arrow-cta-spam');
    }
    const dotCount = (content.match(MIDDLE_DOT_RE) || []).length;
    if (dotCount >= 3) {
      hits['middle-dot-chain'] = dotCount;
      wave2Tells.add('middle-dot-chain');
    }

    const pulsingDots = detectPulsingDots(content);
    if (pulsingDots > 0) {
      hits['pulsing-dot'] = pulsingDots;
      wave2Tells.add('pulsing-dot');
    }

    const svgSlop = detectSvgSlop(content);
    if (svgSlop.systemFontHero > 0) {
      hits['svg-system-font-hero'] = svgSlop.systemFontHero;
      wave2Tells.add('svg-system-font-hero');
    }
    if (svgSlop.chipStrip > 0) {
      hits['svg-chip-strip'] = svgSlop.chipStrip;
      wave2Tells.add('svg-chip-strip');
    }

    for (const r of CRAFT_RULES) {
      const m = content.match(r.re);
      if (m && m.length) craftHits[r.id] = m.length;
    }

    const outlineNoneHits = (content.match(OUTLINE_NONE_RE) || []).length;
    if (outlineNoneHits > 0 && !/focus-visible/.test(content)) {
      craftHits['outline-none-no-focus'] = outlineNoneHits;
    }
  }

  // Senior Frontend UX checks
  const unboundedPages = (content.match(UNBOUNDED_PAGE_RE) || []).length;
  if (unboundedPages > 0 && !HAS_PAGINATION_RE.test(content)) {
    feUxHits['unbounded-pagination'] = unboundedPages;
  }

  const condRowActions = detectConditionalTableActions(content);
  if (condRowActions > 0) {
    feUxHits['conditional-row-action'] = condRowActions;
  }

  const nativeTitleBtns = (content.match(NATIVE_TITLE_BTN_RE) || []).length;
  if (nativeTitleBtns > 0) {
    feUxHits['native-title-tooltip'] = nativeTitleBtns;
  }

  const confirmDialogs = (content.match(CONFIRM_DIALOG_RE) || []).length;
  if (confirmDialogs > 0) {
    feUxHits['confirm-dialog'] = confirmDialogs;
  }

  const accentDash = (content.match(ACCENT_DASH_FALLBACK_RE) || []).length;
  if (accentDash > 0) {
    feUxHits['accent-colored-null-dash'] = accentDash;
  }

  const fetchesData = /\b(?:useQuery|useSWR|fetch\(|axios\.|getServerSideProps)\b/.test(content);
  const hasStates = /\b(?:isLoading|loading|Skeleton|isError|error|Empty|empty)\b/i.test(content);
  if (fetchesData && !hasStates && /\.(?:tsx|jsx|vue|svelte)$/.test(rel)) {
    hits['missing-ui-states'] = 1;
  }

  const greys = new Set();
  for (const m of content.matchAll(GREY_RE)) greys.add(m[1]);

  const accents = new Set();
  for (const m of content.matchAll(ACCENT_RE)) accents.add(m[1]);

  const radii = new Set();
  for (const m of content.matchAll(RADIUS_RE)) radii.add(m[0]);

  const ctas = new Set();
  for (const m of content.matchAll(CTA_RE)) ctas.add(m[1]);

  const iconLibs = new Set();
  for (const m of content.matchAll(ICON_LIB_RE)) {
    const base = m[1].startsWith('react-icons') ? 'react-icons'
      : m[1].startsWith('@heroicons/react') ? '@heroicons/react'
      : m[1];
    iconLibs.add(base);
  }
  const hasLucideStrokeOverride = /strokeWidth\s*=\s*\{?\s*["']?1\.[2-8]/.test(content);

  // Repo-wide craft & frontend capability flags
  const flags = {
    hasActiveScale: /active:scale-|whileTap|active\s*\{[^}]*scale\(/.test(content),
    hasTextWrapBalance: /text-wrap\s*:\s*balance|\btext-balance\b/.test(content),
    hasReducedMotion: /prefers-reduced-motion|motion-reduce:|useReducedMotion|reducedMotion/.test(content),
    hasTabularNums: /tabular-nums/.test(content),
    hasTableOrMetric: /<table\b|DataTable|StatStrip|KPI|metric/i.test(content),
    hasTable: /<table\b|<tbody\b|DataTable/.test(content),
    hasStartingStyle: /@starting-style|data-starting-style/.test(content),
    hasMotionTransition: /\btransition(?:-[a-z]+)?\b|@keyframes|animate-|motion\./.test(content),
    hasSquareIconButton: /size\s*===\s*["']icon["']|\bicon:\s*["'][^"']*(?:size-8|w-8\s+h-8|h-8\s+w-8)|\biconOnly\b/.test(content),
    hasToastUndo: /\b(?:ToastProvider|useToast|sonner|Toaster|<Toast\b)\b/.test(content),
    hasPaginationUi: HAS_PAGINATION_RE.test(content),
    hasColumnSort: /\b(?:aria-sort|sortBy|sortKey|sortDir|setSort)\b/.test(content),
    hasCommandMenu: /\b(?:CommandMenu|CommandPalette|CommandDialog|cmdk)\b|metaKey.*["']k["']/i.test(content),
    hasOptimisticUpdate: /\bonMutate\b/.test(content),
    hasMutations: /\buseMutation\b/.test(content),
    hasCustomTooltip: /\b(?:TooltipProvider|<Tooltip\b|role="tooltip"|data-instant)\b/.test(content),
    isRoutePage: /(?:^|\/)(?:pages|routes|app)\//.test(rel) && /\.(?:tsx|jsx|vue|svelte)$/.test(rel),
  };

  const imports = [];
  for (const m of content.matchAll(IMPORT_RE)) imports.push(m[1]);

  const wiring = { hrefs: [], testids: [], names: [], ids: [] };
  for (const m of content.matchAll(/\bhref\s*=\s*["']([^"'#][^"']*)["']/g)) wiring.hrefs.push(m[1]);
  for (const m of content.matchAll(/\bdata-testid\s*=\s*["']([^"']+)["']/g)) wiring.testids.push(m[1]);
  for (const m of content.matchAll(/<(?:input|select|textarea)\b[^>]*\bname\s*=\s*["']([^"']+)["']/gi)) wiring.names.push(m[1]);
  for (const m of content.matchAll(/<(?:form|input|select|textarea|button)\b[^>]*\bid\s*=\s*["']([^"']+)["']/gi)) wiring.ids.push(m[1]);

  const declaredVars = new Set();
  for (const m of content.matchAll(CSS_VAR_DECL_RE)) declaredVars.add(m[1]);
  for (const m of content.matchAll(JS_SET_CSS_VAR_RE)) declaredVars.add(m[1]);
  const dynamicVarPrefixes = new Set();
  for (const m of content.matchAll(JS_DYNAMIC_CSS_VAR_RE)) dynamicVarPrefixes.add(m[1] ?? m[2] ?? m[3]);
  const objectKeys = new Set();
  if (!/\.s?css$/.test(rel)) {
    // CSS declarations look like object keys, so leave style blocks out.
    for (const m of content.replace(/<style\b[\s\S]*?<\/style>/gi, '').matchAll(OBJECT_KEY_RE)) objectKeys.add(m[1]);
  }
  const usedVarsNoFallback = new Set();
  if (!isNonUiLogic) {
    for (const m of content.matchAll(CSS_VAR_USE_NO_FALLBACK_RE)) {
      if (!FRAMEWORK_CSS_VAR_RE.test(m[1])) usedVarsNoFallback.add(m[1]);
    }
  }

  return {
    hits,
    wave2Tells: [...wave2Tells].sort(),
    craftHits,
    feUxHits,
    greys,
    accents,
    radii,
    ctas,
    iconLibs,
    hasLucideStrokeOverride,
    flags,
    imports,
    wiring,
    isTokenFile,
    declaredVars,
    dynamicVarPrefixes,
    objectKeys,
    usedVarsNoFallback,
  };
}

export function scanDir(targetDir) {
  const target = resolve(targetDir);
  const isFile = statSync(target).isFile();
  const root = isFile ? dirname(target) : target;
  const files = isFile ? [{ full: target, rel: basename(target) }] : walk(root, root);
  const fileSet = new Set(files.map((f) => f.rel));

  const counts = {};
  const craftCounts = {};
  const feUxCounts = {};
  const perFile = [];
  const wave2PileupFiles = [];
  const fanIn = new Map();
  const tokenFiles = [];

  const greyFamilies = new Set();
  const accentHues = new Set();
  const radii = new Set();
  const ctaLabels = new Set();
  const iconLibs = new Set();
  let lucideFiles = 0;
  let lucideWithStroke = 0;
  let routePageCount = 0;

  const repoFlags = {
    anyActiveScale: false,
    anyTextWrapBalance: false,
    anyReducedMotion: false,
    anyTabularNums: false,
    anyTableOrMetric: false,
    anyTable: false,
    anyStartingStyle: false,
    anyMotionTransition: false,
    anySquareIconButton: false,
    anyToastUndo: false,
    anyPaginationUi: false,
    anyColumnSort: false,
    anyCommandMenu: false,
    anyOptimisticUpdate: false,
    anyMutations: false,
    anyCustomTooltip: false,
  };

  const wiring = { hrefs: new Set(), testids: new Set(), names: new Set(), ids: new Set() };
  const allDeclaredVars = new Set();
  const dynamicVarPrefixes = new Set();
  const objectKeys = new Set();
  const fileVarUses = [];

  for (const { full, rel } of files) {
    let content;
    try {
      if (statSync(full).size > 512_000) continue;
      content = readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    const res = scanSource(content, rel);
    for (const v of res.declaredVars) allDeclaredVars.add(v);
    for (const v of res.dynamicVarPrefixes) dynamicVarPrefixes.add(v);
    for (const v of res.objectKeys) objectKeys.add(v);
    if (res.usedVarsNoFallback.size) fileVarUses.push({ rel, vars: res.usedVarsNoFallback });
    if (res.isTokenFile) tokenFiles.push(rel);
    if (res.flags.isRoutePage) routePageCount++;

    let score = 0;
    for (const [k, v] of Object.entries(res.hits)) {
      counts[k] = (counts[k] || 0) + v;
      score += v;
    }
    for (const [k, v] of Object.entries(res.craftHits)) {
      craftCounts[k] = (craftCounts[k] || 0) + v;
      score += v;
    }
    for (const [k, v] of Object.entries(res.feUxHits)) {
      feUxCounts[k] = (feUxCounts[k] || 0) + v;
      if (k !== 'confirm-dialog') score += v;
    }
    if (score > 0) {
      perFile.push({
        file: rel,
        score,
        slop: res.hits,
        craft: res.craftHits,
        fe_ux: res.feUxHits,
        wave2_tells: res.wave2Tells,
      });
    }
    if (res.wave2Tells.length >= 3) {
      wave2PileupFiles.push({ file: rel, tell_count: res.wave2Tells.length, tells: res.wave2Tells });
    }

    for (const g of res.greys) greyFamilies.add(g);
    for (const a of res.accents) accentHues.add(a);
    for (const r of res.radii) radii.add(r);
    for (const c of res.ctas) ctaLabels.add(c);
    for (const l of res.iconLibs) iconLibs.add(l);
    if (res.iconLibs.has('lucide-react')) {
      lucideFiles++;
      if (res.hasLucideStrokeOverride) lucideWithStroke++;
    }

    if (res.flags.hasActiveScale) repoFlags.anyActiveScale = true;
    if (res.flags.hasTextWrapBalance) repoFlags.anyTextWrapBalance = true;
    if (res.flags.hasReducedMotion) repoFlags.anyReducedMotion = true;
    if (res.flags.hasTabularNums) repoFlags.anyTabularNums = true;
    if (res.flags.hasTableOrMetric) repoFlags.anyTableOrMetric = true;
    if (res.flags.hasTable) repoFlags.anyTable = true;
    if (res.flags.hasStartingStyle) repoFlags.anyStartingStyle = true;
    if (res.flags.hasMotionTransition) repoFlags.anyMotionTransition = true;
    if (res.flags.hasSquareIconButton) repoFlags.anySquareIconButton = true;
    if (res.flags.hasToastUndo) repoFlags.anyToastUndo = true;
    if (res.flags.hasPaginationUi && !NON_UI_PATH_RE.test(rel)) repoFlags.anyPaginationUi = true;
    if (res.flags.hasColumnSort) repoFlags.anyColumnSort = true;
    if (res.flags.hasCommandMenu) repoFlags.anyCommandMenu = true;
    if (res.flags.hasOptimisticUpdate) repoFlags.anyOptimisticUpdate = true;
    if (res.flags.hasMutations) repoFlags.anyMutations = true;
    if (res.flags.hasCustomTooltip) repoFlags.anyCustomTooltip = true;

    for (const spec of res.imports) {
      const target = resolveLocalImport(rel, spec, fileSet);
      if (target && target !== rel) {
        fanIn.set(target, (fanIn.get(target) || 0) + 1);
      }
    }

    for (const k of Object.keys(wiring)) {
      for (const v of res.wiring[k]) wiring[k].add(v);
    }
  }

  const undefinedCssVars = new Set();
  const jsPaletteCssVars = new Set();
  const setFromPalette = (v) => [...dynamicVarPrefixes].some((prefix) => v.startsWith(prefix) && objectKeys.has(v.slice(prefix.length)));
  if (allDeclaredVars.size > 0) {
    const perFileByRel = new Map(perFile.map((entry) => [entry.file, entry]));
    for (const { rel, vars } of fileVarUses) {
      const missing = [];
      for (const v of vars) {
        if (allDeclaredVars.has(v)) continue;
        if (setFromPalette(v)) jsPaletteCssVars.add(v);
        else missing.push(v);
      }
      if (!missing.length) continue;
      for (const v of missing) undefinedCssVars.add(v);
      feUxCounts['undefined-css-var'] = (feUxCounts['undefined-css-var'] || 0) + missing.length;
      const existing = perFileByRel.get(rel);
      if (existing) {
        existing.fe_ux['undefined-css-var'] = missing.length;
        existing.score += missing.length;
      } else {
        const added = { file: rel, score: missing.length, slop: {}, craft: {}, fe_ux: { 'undefined-css-var': missing.length }, wave2_tells: [] };
        perFile.push(added);
        perFileByRel.set(rel, added);
      }
    }
  }

  perFile.sort((a, b) => b.score - a.score);
  wave2PileupFiles.sort((a, b) => b.tell_count - a.tell_count);

  const sharedPrimitiveOwners = [...fanIn.entries()]
    .filter(([file]) => !NON_UI_PATH_RE.test(file) && /\.(?:tsx|jsx|vue|svelte|css|scss)$/i.test(file))
    .map(([file, importers]) => ({ file, importers }))
    .sort((a, b) => b.importers - a.importers)
    .slice(0, 8);

  const repoCraftGaps = [];
  if (!repoFlags.anyActiveScale) repoCraftGaps.push('missing-active-press-scale (no active:scale-96/97 or whileTap)');
  if (!repoFlags.anyTextWrapBalance) repoCraftGaps.push('missing-text-wrap-balance (headings lack text-wrap: balance)');
  if (repoFlags.anyMotionTransition && !repoFlags.anyReducedMotion) repoCraftGaps.push('missing-prefers-reduced-motion');
  if (repoFlags.anyTableOrMetric && !repoFlags.anyTabularNums) repoCraftGaps.push('missing-tabular-nums');
  if (!repoFlags.anyStartingStyle) repoCraftGaps.push('missing-starting-style (overlays lack interruptible CSS entry)');
  if (feUxCounts['unbounded-pagination'] > 0 && !repoFlags.anyPaginationUi) {
    repoCraftGaps.push(`missing-pagination-ui (${feUxCounts['unbounded-pagination']} hardcoded page_size/limit fetches with 0 pagination UI)`);
  }
  if (repoFlags.anyTable && !repoFlags.anySquareIconButton) {
    repoCraftGaps.push('missing-square-icon-button (no size="icon" square variant; risk of misaligned row action slots)');
  }
  if (feUxCounts['confirm-dialog'] >= 3 && !repoFlags.anyToastUndo) {
    repoCraftGaps.push(`missing-toast-undo-system (${feUxCounts['confirm-dialog']} ConfirmDialogs with 0 Toast/Undo primitive)`);
  }
  if (feUxCounts['native-title-tooltip'] >= 5 && !repoFlags.anyCustomTooltip) {
    repoCraftGaps.push(`native-title-tooltip-spam (${feUxCounts['native-title-tooltip']} slow OS title= tooltips on controls; use instant accessible Tooltip)`);
  }
  if (repoFlags.anyTable && !repoFlags.anyColumnSort) {
    repoCraftGaps.push('missing-table-column-sorting (tables have 0 aria-sort / sort controls)');
  }
  if (repoFlags.anyMutations && !repoFlags.anyOptimisticUpdate) {
    repoCraftGaps.push('missing-optimistic-updates (mutations have 0 onMutate optimistic state)');
  }
  if (routePageCount >= 4 && !repoFlags.anyCommandMenu) {
    repoCraftGaps.push(`missing-command-palette (${routePageCount} pages with no Cmd+K CommandMenu)`);
  }

  const designMdPresent = [root, dirname(root), dirname(dirname(root))].some(
    (d) =>
      existsSync(join(d, 'DESIGN.md')) ||
      existsSync(join(d, 'design.md')) ||
      existsSync(join(d, 'docs', 'DESIGN.md')) ||
      existsSync(join(d, 'docs', 'design.md')),
  );
  const lucideDefaultStrokeWarning = lucideFiles > 0 && lucideWithStroke === 0;

  return {
    root,
    ui_file_count: files.length,
    route_page_count: routePageCount,
    audit_mode: files.length < 40 ? 'inline' : 'group by shared owner',
    design_md_present: designMdPresent,
    token_files: tokenFiles.sort(),
    shared_primitive_owners: sharedPrimitiveOwners,
    grey_families: [...greyFamilies].sort(),
    mixed_grey_warning: greyFamilies.size > 1,
    accent_hues: [...accentHues].sort(),
    distinct_radii: [...radii].sort(),
    icon_libraries: [...iconLibs].sort(),
    mixed_icon_libs_warning: iconLibs.size > 1,
    lucide_default_stroke_warning: lucideDefaultStrokeWarning,
    cta_labels: [...ctaLabels].sort(),
    slop_counts: counts,
    craft_lint_counts: craftCounts,
    frontend_ux_lint_counts: feUxCounts,
    undefined_css_vars: [...undefinedCssVars].sort(),
    js_palette_css_vars: [...jsPaletteCssVars].sort(),
    repo_craft_gaps: repoCraftGaps,
    wave2_pileup_files: wave2PileupFiles,
    top_hotspot_files: perFile.slice(0, 10),
    wiring: {
      hrefs: [...wiring.hrefs].sort(),
      testids: [...wiring.testids].sort(),
      names: [...wiring.names].sort(),
      ids: [...wiring.ids].sort(),
    },
  };
}

export function defaultSnapshotPath(targetDir) {
  const abs = resolve(targetDir);
  const parentSlug = basename(dirname(abs)).replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 24);
  const dirSlug = basename(abs).replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 16);
  const hash = createHash('sha256').update(abs).digest('hex').slice(0, 8);
  return join(tmpdir(), `recast-before-${parentSlug}-${dirSlug}-${hash}.json`);
}

export function diffKept(beforeSnap, current, { allowDirMismatch = false } = {}) {
  const fields = ['hrefs', 'testids', 'names', 'ids'];
  if (typeof beforeSnap?.root !== 'string' || !beforeSnap.root.trim() || fields.some(k =>
    !Array.isArray(beforeSnap.wiring?.[k]) || beforeSnap.wiring[k].some(x => typeof x !== 'string')
  )) throw new Error('Invalid wiring snapshot. Supply the original --before output.');
  if (!allowDirMismatch && resolve(beforeSnap.root) !== resolve(current.root)) {
    throw new Error(
      `SNAPSHOT DIR MISMATCH: snapshot is for "${beforeSnap.root}" but current scan is "${current.root}". ` +
      `Do not share a global /tmp/recast-before.json across parallel runs; omit the path ("--before" / "--kept") to auto-isolate per repo (or pass --allow-dir-mismatch).`
    );
  }
  const dropped = {};
  let totalBefore = 0;
  let totalDropped = 0;
  for (const k of fields) {
    const prev = beforeSnap.wiring[k];
    const now = new Set(current.wiring[k]);
    totalBefore += prev.length;
    const missing = prev.filter((x) => !now.has(x));
    if (missing.length) {
      dropped[k] = missing;
      totalDropped += missing.length;
    }
  }
  return { preserved: totalBefore - totalDropped, total_before: totalBefore, dropped_count: totalDropped, dropped };
}

function selfTest() {
  const sample = `
    import { Sparkles, Bot } from "lucide-react";
    import { House } from "@phosphor-icons/react";
    export function Dash() {
      const q = useQuery({ queryFn: () => fetch('/api/items?page=1&page_size=100'), page_size: 100 });
      const url = item.url || "\u2014";
      const onDel = () => window.confirm('Delete?');
      return (
        <div className="w-screen h-screen w-[640px] bg-slate-900 text-zinc-100 border-l-4 from-indigo-500 transition-all ease-in scale-0 hover:scale-105 backdrop-blur-md">
          <span>01 /</span>
          <h1 className="uppercase tracking-widest" style={{ fontFamily: 'Instrument Serif', background: '#F4F1EA' }}>Good morning, User! \u{1F680}</h1>
          <span className="size-2 rounded-full animate-pulse" />
          <p>On \u00b7 8 chunks \u00b7 live \u00b7 supercharge your workflow</p>
          <div className="text-cool-ink">{url}</div>
          <div className="grid grid-cols-3">
            <button className="outline-none" title="Run now">Run probe \u2192</button>
            <button>Check \u2192</button>
            <button>Inspect \u2192</button>
          </div>
          <table><tbody><tr><td>
            <Button>Probe</Button>
            {!row.isDefault ? (<Button title="Set default">Star</Button>) : (<span className="w-8" />)}
          </td></tr></tbody></table>
          <ConfirmDialog open={false} />
          <div className="bg-indigo-50 rounded-xl p-3"><Bot /></div>
          <div onClick={onDel}>Clickable div</div>
          <Sparkles />
          <a href="/settings" data-testid="nav-settings">Settings</a>
          <a href="#">Broken</a>
          <button onClick={() => {}}>Get Started</button>
          <input name="email" id="email-input" style={{ color: '#777777' }} />
        </div>
      );
    }
  `;
  const r = scanSource(sample, 'src/pages/Dash.tsx');
  const expectedSlop = [
    'border-l-stripe', 'purple-gradient', 'tracked-caps', 'backdrop-blur',
    'ai-cliche-icons', 'icon-tile-box', 'raw-hex-color', 'inert-control',
    'emoji-chrome', 'generic-greeting', 'viewport-100vw', 'unbounded-fixed-box',
    'missing-ui-states', 'pulsing-dot', 'cream-editorial', 'three-card-grid',
    'hype-copy', 'numbered-section-cliche', 'arrow-cta-spam', 'middle-dot-chain',
  ];
  for (const id of expectedSlop) {
    if (!r.hits[id]) throw new Error(`Self-test failed: missed slop rule ${id}`);
  }
  const expectedCraft = [
    'transition-all', 'ease-in-ui', 'scale-zero-enter', 'window-confirm-alert',
    'div-onclick', 'viewport-100vh', 'hover-scale-card', 'outline-none-no-focus',
  ];
  for (const id of expectedCraft) {
    if (!r.craftHits[id]) throw new Error(`Self-test failed: missed craft rule ${id}`);
  }
  const expectedFeUx = [
    'unbounded-pagination', 'conditional-row-action', 'native-title-tooltip',
    'confirm-dialog', 'accent-colored-null-dash',
  ];
  for (const id of expectedFeUx) {
    if (!r.feUxHits[id]) throw new Error(`Self-test failed: missed fe_ux rule ${id}`);
  }
  if (r.wave2Tells.length < 3) throw new Error(`Self-test failed: expected wave2 pileup >=3, got ${r.wave2Tells.length}`);
  if (r.greys.size !== 2) throw new Error(`Self-test failed: expected 2 greys, got ${r.greys.size}`);
  if (r.iconLibs.size !== 2) throw new Error(`Self-test failed: expected 2 icon libs, got ${r.iconLibs.size}`);
  if (!r.wiring.hrefs.includes('/settings') || !r.wiring.testids.includes('nav-settings') || !r.wiring.names.includes('email')) {
    throw new Error('Self-test failed: wiring snapshot incomplete');
  }
  // Regression test: domain word "Bot" & non-UI api/schema files must NOT trigger ai-cliche-icons
  const domainBot = scanSource('export function BotLabPage() { const bot = "Bot Detection"; return <h1>{bot}</h1>; }', 'src/pages/BotLabPage.tsx');
  if (domainBot.hits['ai-cliche-icons']) {
    throw new Error(`Self-test failed: false-positive ai-cliche-icons on domain BotLabPage (${domainBot.hits['ai-cliche-icons']})`);
  }
  const schemaApi = scanSource('export type BotResult = { Bot: string; Sparkles: boolean };', 'src/api/schema.d.ts');
  if (schemaApi.hits['ai-cliche-icons']) {
    throw new Error('Self-test failed: non-UI src/api/schema.d.ts should not trigger ai-cliche-icons');
  }
  // Regression test: large circular/pill skeleton loaders must NOT trigger pulsing-dot, while small dots still do
  const skeletonMarkup = `
    <div className="h-28 w-28 animate-pulse rounded-full bg-muted" />
    <div className="h-12 w-12 rounded-full animate-pulse bg-muted" />
    <div className="size-16 rounded-full animate-pulse bg-muted" />
    <div className="h-4 w-32 rounded-full animate-pulse bg-muted" />
    <svg><circle class="skeleton-pulse" cx="56" cy="56" r="56"/></svg>
  `;
  const skelRes = scanSource(skeletonMarkup, 'src/components/AvatarSkeleton.tsx');
  if (skelRes.hits['pulsing-dot']) {
    throw new Error(`Self-test failed: false-positive pulsing-dot on circular skeleton loader (${skelRes.hits['pulsing-dot']})`);
  }
  for (const smallDot of [
    '<span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />',
    '<span className="w-1.5 h-1.5 rounded-full animate-pulse" />',
    '<span className="w-4 h-4 rounded-full animate-pulse" />',
    '<span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400" />',
  ]) {
    const dotRes = scanSource(smallDot, 'src/components/Status.tsx');
    if (!dotRes.hits['pulsing-dot']) {
      throw new Error(`Self-test failed: missed pulsing-dot on ${smallDot}`);
    }
  }
  // Regression test: per-repo auto snapshot isolation & root-mismatch protection
  const snapA = defaultSnapshotPath('/tmp/repo-alpha/ui');
  const snapB = defaultSnapshotPath('/tmp/repo-beta/ui');
  if (snapA === snapB) throw new Error('Self-test failed: distinct repos got identical auto snapshot path');
  let mismatchCaught = false;
  try {
    diffKept({ root: '/tmp/app-alpha/ui', wiring: { hrefs: [], testids: [], names: [], ids: [] } }, { root: '/tmp/app-beta/ui', wiring: { hrefs: [], testids: [], names: [], ids: [] } });
  } catch (err) {
    mismatchCaught = /SNAPSHOT DIR MISMATCH/.test(String(err.message));
  }
  if (!mismatchCaught) throw new Error('Self-test failed: diffKept failed to block cross-repo snapshot collision');

  // Regression test: undeclared CSS var detection (ignores declared vars, fallback vars, and framework --tw-* vars)
  const cssTest = scanSource(':root { --surface: #111; } .a { color: var(--surface); border-color: var(--missing-border); background: var(--opt, #fff); gap: var(--tw-gap); }', 'src/styles/app.css');
  const undeclared = [...cssTest.usedVarsNoFallback].filter((v) => !cssTest.declaredVars.has(v));
  if (undeclared.length !== 1 || undeclared[0] !== '--missing-border') {
    throw new Error(`Self-test failed: expected only --missing-border undeclared, got ${undeclared.join(', ')}`);
  }

  // Regression test: hand-coded SVG hero slop (system font + radial glow + pulsing circle + chip strip + tracked caps) triggers Wave-2 pile-up
  const svgSlopHtml = `
    <svg viewBox="0 0 980 250" width="980" height="250">
      <defs><radialGradient id="g"><stop offset="0%" stop-color="#fbb927"/><stop offset="100%" stop-opacity="0"/></radialGradient></defs>
      <circle cx="100" cy="40" r="220" fill="url(#g)"/>
      <text x="30" y="90" font-family="-apple-system,Segoe UI,sans-serif" font-size="30">Banner Title</text>
      <text x="580" y="24" letter-spacing="1.1">PUBLISHED ECOSYSTEM</text>
      <circle class="ad-pulse" cx="920" cy="22" r="4"/>
      <rect x="30" y="190" width="60" height="24" rx="6"/>
      <rect x="100" y="190" width="60" height="24" rx="6"/>
      <rect x="170" y="190" width="60" height="24" rx="6"/>
      <rect x="240" y="190" width="60" height="24" rx="6"/>
    </svg>
  `;
  const svgRes = scanSource(svgSlopHtml, 'preview.html');
  for (const id of ['svg-system-font-hero', 'svg-chip-strip', 'ambient-glow-orb', 'pulsing-dot', 'tracked-caps']) {
    if (!svgRes.hits[id]) throw new Error(`Self-test failed: missed HTML/SVG slop rule ${id}`);
  }
  if (svgRes.wave2Tells.length < 5) {
    throw new Error(`Self-test failed: expected >=5 SVG wave2 tells, got ${svgRes.wave2Tells.join(', ')}`);
  }

  console.log(`slop-scan.mjs self-test PASSED (${expectedSlop.length} slop + 5 SVG/HTML slop + ${expectedCraft.length} craft + ${expectedFeUx.length} frontend-UX + undefined-css-var + wave2 pile-up (${r.wave2Tells.length}) + wiring + domain/non-UI false-positive + parallel-snapshot isolation)`);
}

function getOptionalPathFlag(args, flag, fallbackPath) {
  const i = args.indexOf(flag);
  if (i < 0) return null;
  const next = args[i + 1];
  if (!next || next.startsWith('-') || next === 'auto') return fallbackPath;
  return next;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  if (!args.length || args[0].startsWith('-')) {
    console.error('Usage: node slop-scan.mjs <ui-dir | file> [--before [snap.json|auto]] [--kept [snap.json|auto]] [--allow-dir-mismatch] [--json] | --self-test');
    process.exit(2);
  }
  const target = args[0];
  const autoPath = defaultSnapshotPath(target);
  const beforePath = getOptionalPathFlag(args, '--before', autoPath);
  const keptPath = getOptionalPathFlag(args, '--kept', autoPath);
  const allowDirMismatch = args.includes('--allow-dir-mismatch');
  const asJson = args.includes('--json');

  if (beforePath && keptPath) throw new Error('Run --before and --kept separately.');
  const report = scanDir(target);
  if (beforePath) {
    writeFileSync(beforePath, JSON.stringify(report, null, 2), { flag: 'wx', mode: 0o600 });
    report.snapshot_path = beforePath;
  }

  let kept = null;
  if (keptPath) {
    if (!existsSync(keptPath)) {
      console.error(`Snapshot file not found: ${keptPath} (run with --before first).`);
      process.exit(2);
    }
    const prev = JSON.parse(readFileSync(keptPath, 'utf8'));
    try {
      kept = diffKept(prev, report, { allowDirMismatch });
    } catch (err) {
      console.error(err.message);
      process.exit(2);
    }
    report.kept_check = kept;
    if (kept.dropped_count > 0) process.exitCode = 1;
  }

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Recast Pareto Repo Scan: ${report.root}`);
    if (report.snapshot_path) console.log(`  Snapshot saved: ${report.snapshot_path}`);
    console.log(`  UI files: ${report.ui_file_count} (${report.route_page_count} route pages) -> ${report.audit_mode} | DESIGN.md: ${report.design_md_present ? 'FOUND' : 'MISSING'}`);
    if (report.token_files.length) {
      console.log(`  Token CSS: ${report.token_files.join(', ')}`);
    }
    if (report.shared_primitive_owners.length) {
      console.log('  Shared Primitive Owners (20% files controlling 80% of UI):');
      for (const o of report.shared_primitive_owners.slice(0, 6)) {
        console.log(`    ${String(o.importers).padStart(3)} importers  ${o.file}`);
      }
    }
    console.log(`  Grey families (${report.grey_families.length}): ${report.grey_families.join(', ') || 'none'}${report.mixed_grey_warning ? '  [MIXED GREYS]' : ''}`);
    console.log(`  Icon libs (${report.icon_libraries.length}): ${report.icon_libraries.join(', ') || 'none'}${report.mixed_icon_libs_warning ? '  [MIXED ICON LIBS]' : ''}${report.lucide_default_stroke_warning ? '  [LUCIDE 2PX DEFAULT]' : ''}`);
    console.log(`  Slop counts: ${JSON.stringify(report.slop_counts)}`);
    console.log(`  Craft lints: ${JSON.stringify(report.craft_lint_counts)}`);
    console.log(`  Frontend UX lints: ${JSON.stringify(report.frontend_ux_lint_counts)}`);
    if (report.wave2_pileup_files.length) {
      console.log('  WAVE-2 SLOP PILE-UP FILES (>=3 tells):');
      for (const f of report.wave2_pileup_files.slice(0, 6)) {
        console.log(`    [${f.tell_count} tells] ${f.file} -> ${f.tells.join(', ')}`);
      }
    }
    if (report.repo_craft_gaps.length) {
      console.log('  Repo-wide senior craft & frontend UX gaps:');
      for (const g of report.repo_craft_gaps) console.log(`    - ${g}`);
    }
    if (report.top_hotspot_files.length) {
      console.log('  Top hotspot files:');
      for (const f of report.top_hotspot_files.slice(0, 6)) {
        console.log(`    ${String(f.score).padStart(3)}  ${f.file}  slop=${JSON.stringify(f.slop)} craft=${JSON.stringify(f.craft)} fe_ux=${JSON.stringify(f.fe_ux)}`);
      }
    }
    if (kept) {
      console.log(`  Wiring --kept: ${kept.preserved}/${kept.total_before} preserved (dropped=${kept.dropped_count})`);
      if (kept.dropped_count > 0) {
        console.log('  DROPPED WIRING:', JSON.stringify(kept.dropped));
      }
    }
  }
}

main();
