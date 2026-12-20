#!/usr/bin/env node
// Zero-dep read-only Reference Vault scanner & recommender for `recast`.
// Uses only node:fs, node:path, node:os, and optional built-in fetch (zero child_process, zero secret scraping).
//
// Purpose:
//   1. Read machine-local `~/.agents/vaults/recast/catalog.md` (if present) to classify
//      every local pack as: INDEXED | BLOCKLISTED | NEW_UNINDEXED.
//   2. Recommend top curated local Shipped / Tier S / Tier A packs for a target surface,
//      polarity, and domain (`--recommend <surface> [--polarity ...] [--domain ...]`),
//      validating on-disk entrypoints and falling back transparently to Recast's
//      principle-based Phase 2 guide (`references/audit-and-direction.md`) when no
//      usable local vault matches exist (or `--no-vault` is passed).
//   3. Deterministically audit every DESIGN.md and HTML file for hygiene traps
//      (Material-3 token bloat, pure #000/#FFF, Tailwind CDN, icon lib, transition-all, hover:scale-).
//   4. Optionally bulk-score screenshots of NEW_UNINDEXED packs via Jev (`--jev`) ONLY
//      when `--allow-external-upload` is explicitly passed AND RECAST_VISION_API_KEY or
//      TYPESAFE_API_KEY is present in env (never upload private/unclear-rights vault images).
//
// Usage:
//   node vault-sync.mjs [vault-dir] [--jev --allow-external-upload] [--all] [--json]
//   node vault-sync.mjs --recommend <dashboard|landing|portfolio|mobile|system|all> [--polarity <light|dark|both|any>] [--domain <words>] [--vault-root <dir>] [--no-vault] [--json]
//   node vault-sync.mjs --self-test

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KNOWN_SURFACES = new Set(['dashboard', 'landing', 'portfolio', 'mobile', 'system', 'all']);
export const KNOWN_POLARITIES = new Set(['light', 'dark', 'both', 'any']);

const SURFACE_ALIASES = {
  app: 'dashboard', saas: 'dashboard', console: 'dashboard', admin: 'dashboard',
  ops: 'dashboard', fintech: 'dashboard', analytics: 'dashboard',
  marketing: 'landing', website: 'landing', web: 'landing',
  docs: 'system', components: 'system', tokens: 'system',
  showcase: 'portfolio', agency: 'portfolio',
  pwa: 'mobile', ios: 'mobile', android: 'mobile',
};

const MAX_DOMAIN_TOKENS = 8;
const MAX_DOMAIN_SCORE = 12;

export function parseSurface(surface) {
  const raw = String(surface ?? '').trim().toLowerCase();
  if (!raw) return { raw: '', value: 'all', valid: true };
  const mapped = SURFACE_ALIASES[raw] || raw;
  if (KNOWN_SURFACES.has(mapped)) return { raw, value: mapped, valid: true };
  return { raw, value: null, valid: false };
}

export function parsePolarity(polarity) {
  const raw = String(polarity ?? '').trim().toLowerCase();
  if (!raw) return { raw: '', value: 'any', valid: true };
  if (KNOWN_POLARITIES.has(raw)) return { raw, value: raw, valid: true };
  return { raw, value: null, valid: false };
}

export function tokenizeDomain(domain) {
  const seen = new Set();
  const out = [];
  for (const part of String(domain || '').toLowerCase().split(/[^a-z0-9-]+/)) {
    const tok = part.trim();
    if (tok.length < 2 || seen.has(tok)) continue;
    seen.add(tok);
    out.push(tok);
    if (out.length >= MAX_DOMAIN_TOKENS) break;
  }
  return out;
}

const FALLBACK_GUIDE_DOC = 'references/audit-and-direction.md';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REL_VAULT_ROOT = resolve(__dirname, '..', '..', '..', 'vaults', 'recast');
const HOME_VAULT_ROOT = join(homedir(), '.agents', 'vaults', 'recast');
const VAULT_ROOT = existsSync(REL_VAULT_ROOT) ? REL_VAULT_ROOT : HOME_VAULT_ROOT;
const LOCAL_CATALOG_MD = join(VAULT_ROOT, 'catalog.md');
const FALLBACK_VAULT_MD = resolve(__dirname, '..', 'references', 'reference-vault.md');
const DEFAULT_VAULT_DIR = join(VAULT_ROOT, 'stitch');

const IMG_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const IGNORE_NAMES = new Set(['.DS_Store', '__MACOSX', '.git', 'node_modules']);

const M3_TOKENS = [
  'surface_container_lowest',
  'surface_container_low',
  'surface_container_high',
  'surface_container_highest',
  'on_primary_container',
  'on_secondary_container',
  'on_tertiary_container',
  'outline_variant',
  'inverse_on_surface',
  'surface_tint',
];

const API_URL = 'https://api.typesafe.ai/v1/systemone';
const DEFAULT_MODEL = 'jev-latest';

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_NAMES.has(entry.name) || entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

export function parseVaultCatalog(mdText) {
  const indexed = new Set();
  const blocklisted = new Set();
  const recommendations = [];

  const blockSplit = mdText.split(/###\s+D\.\s+Skip Blocklist/i);
  const keepPart = blockSplit[0] || '';
  const afterD = blockSplit[1] || '';
  const skipPart = afterD.split(/###\s+E\.|##\s+3\./)[0] || '';
  const shippedPart = afterD.split(/###\s+E\./)[1] || '';

  const tokenRe = /\x60([a-z0-9][a-z0-9_./-]*\.(?:html|htm)|stitch_[a-z0-9_.-]+|shipped\/[a-z0-9_.-]+)\x60/gi;
  for (const m of (keepPart + '\n' + shippedPart).matchAll(tokenRe)) indexed.add(m[1]);
  for (const m of skipPart.matchAll(tokenRe)) blocklisted.add(m[1]);
  if (indexed.has('dist/index.html')) indexed.add('dist');

  // Parse Tier S / Hidden Gems table rows for --recommend <surface>
  const tierSSection = (keepPart.split(/###\s+A\./i)[1] || '').split(/###\s+C\./i)[0] || '';
  for (const line of tierSSection.split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cols = line.split('|').map((c) => c.trim()).filter(Boolean);
    if (cols.length < 5 || /^archetype$/i.test(cols[0]) || /^---/.test(cols[0])) continue;
    const packMatch = cols[3].match(/\x60([^\x60]+)\x60/);
    if (!packMatch) continue;
    recommendations.push({
      tier: 'tier_s',
      source: 'local-vault',
      archetype: cols[0].replace(/\*\*/g, ''),
      surfaces: cols[1].replace(/\x60/g, '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean),
      polarity: cols[2].replace(/\x60/g, ''),
      pack: packMatch[1],
      dna: cols[4],
      strip: cols[5] || '',
    });
  }

  // Parse Tier A bullet entries (- **Name (surface):** pack ...)
  const tierASection = (keepPart.split(/###\s+C\./i)[1] || '');
  for (const line of tierASection.split('\n')) {
    if (!line.trim().startsWith('-')) continue;
    const surfM = line.match(/\(\x60([^\x60]+)\x60\)/);
    const packM = line.match(/\*\*[^*]*\*\*\s*\x60([^\x60]+)\x60/);
    if (!packM) continue;
    const labelM = line.match(/\*\*([^(]+?)(?:\s*\(|:\*\*)/);
    recommendations.push({
      tier: 'tier_a',
      source: 'local-vault',
      archetype: labelM ? labelM[1].trim() : packM[1],
      surfaces: surfM ? surfM[1].toLowerCase().split(',').map((s) => s.trim()).filter(Boolean) : ['general'],
      polarity: /dark/i.test(line) ? 'dark' : 'light',
      pack: packM[1],
      dna: line.replace(/^-\s*/, '').slice(0, 140),
      strip: '',
    });
  }

  // Parse Section E Personal Shipped Flagship Winners (supports both 5-col legacy and 6-col polarity tables)
  for (const line of shippedPart.split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cols = line.split('|').map((c) => c.trim()).filter(Boolean);
    if (cols.length < 4 || /^date$/i.test(cols[0]) || /^---/.test(cols[0]) || /ready for first promoted ship/i.test(line)) continue;
    const hasPolarityCol = cols.length >= 6;
    const surfaceCol = cols[1];
    const polarityCol = hasPolarityCol ? cols[2].replace(/\x60/g, '').toLowerCase() : (/dark/i.test(line) ? 'dark' : 'light');
    const archCol = hasPolarityCol ? cols[3] : cols[2];
    const dnaCol = hasPolarityCol ? cols[4] : cols[3];
    const slugMatch = archCol.match(/\x60(shipped\/[a-z0-9_.-]+)\x60/i) || line.match(/\x60(shipped\/[a-z0-9_.-]+)\x60/i);
    const cleanArch = archCol.replace(/\*\*/g, '').replace(/\(\x60shipped\/[^\x60]+\x60\)/i, '').trim();
    const pack = slugMatch ? slugMatch[1] : 'shipped/' + cleanArch.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    recommendations.push({
      tier: 'shipped',
      source: 'local-shipped',
      archetype: cleanArch || pack,
      surfaces: surfaceCol.replace(/\x60/g, '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean),
      polarity: polarityCol || 'dark',
      pack,
      dna: dnaCol || '',
      strip: '',
    });
  }

  return { indexed, blocklisted, recommendations };
}

export function scoreEntryForSurface(relPath, surface) {
  const lower = relPath.toLowerCase();
  const s = (surface || 'dashboard').toLowerCase();
  const preferBySurface = {
    dashboard: [/dashboard/, /overview/, /table/, /monitor/, /analytics/, /bento/, /home/, /utility/, /system/],
    system: [/system/, /token/, /table/, /component/, /button/, /badge/, /input/, /toast/],
    landing: [/landing/, /hero/, /home/, /editorial/, /marketing/, /showcase/],
    portfolio: [/portfolio/, /hero/, /home/, /work/, /project/, /case/],
    mobile: [/mobile/, /home/, /bill/, /feed/, /app/],
  };
  const avoidBySurface = {
    dashboard: [/pricing/, /\b404\b/, /brutalist/, /error/, /login/, /signup/],
    system: [/pricing/, /\b404\b/],
    landing: [/\b404\b/, /login/],
    portfolio: [/\b404\b/, /pricing/],
    mobile: [/\b404\b/, /pricing/],
  };
  let score = 0;
  for (const re of (preferBySurface[s] || preferBySurface.dashboard)) {
    if (re.test(lower)) score += 3;
  }
  let offSurface = false;
  for (const re of (avoidBySurface[s] || [])) {
    if (re.test(lower)) {
      score -= 5;
      offSurface = true;
    }
  }
  return { score, offSurface };
}

const HTML_EXTS = new Set(['.html', '.htm']);

function isUsableTextFile(filePath) {
  try {
    const st = statSync(filePath);
    if (!st.isFile() || st.size === 0) return false;
    return readFileSync(filePath, 'utf8').trim().length > 0;
  } catch {
    return false;
  }
}

function isUsableImageFile(filePath) {
  try {
    const st = statSync(filePath);
    return st.isFile() && st.size > 0 && IMG_EXTS.has(extname(filePath).toLowerCase());
  } catch {
    return false;
  }
}

export function resolvePackEntrypoints(packFullPath, surface = 'dashboard') {
  if (!existsSync(packFullPath)) return { design_md: null, design_md_off_surface: false, screens: [] };
  const st = statSync(packFullPath);
  if (st.isFile()) {
    const ext = extname(packFullPath).toLowerCase();
    const base = basename(packFullPath).toLowerCase();
    if (base === 'design.md') {
      if (!isUsableTextFile(packFullPath)) return { design_md: null, design_md_off_surface: false, screens: [] };
      return {
        design_md: packFullPath,
        design_md_off_surface: scoreEntryForSurface(base, surface).offSurface,
        screens: [],
      };
    }
    if (isUsableImageFile(packFullPath) || (HTML_EXTS.has(ext) && isUsableTextFile(packFullPath))) {
      return { design_md: null, design_md_off_surface: false, screens: [packFullPath] };
    }
    return { design_md: null, design_md_off_surface: false, screens: [] };
  }
  if (!st.isDirectory()) return { design_md: null, design_md_off_surface: false, screens: [] };
  const files = walkFiles(packFullPath);
  const mds = files
    .filter((f) => basename(f).toLowerCase() === 'design.md' && isUsableTextFile(f))
    .map((f) => ({ path: f, ...scoreEntryForSurface(relative(packFullPath, f), surface) }))
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  const imgs = files
    .filter((f) => isUsableImageFile(f))
    .map((f) => ({ path: f, ...scoreEntryForSurface(relative(packFullPath, f), surface) }))
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  return {
    design_md: mds[0]?.path || null,
    design_md_off_surface: Boolean(mds[0]?.offSurface),
    screens: imgs.slice(0, 2).map((x) => x.path),
  };
}

function isCatalogPolarityCompatible(entryPolarity, requested) {
  if (requested === 'any') return true;
  const pol = String(entryPolarity || '').toLowerCase();
  const hasDark = /\bdark\b/.test(pol);
  const hasLight = /\blight\b/.test(pol);
  const isDual = pol === 'both' || (hasDark && hasLight);
  if (requested === 'both') return isDual;
  if (requested === 'dark') return hasDark || isDual;
  if (requested === 'light') return hasLight || isDual;
  return true;
}

export function recommendForSurface(catalog, surface, { polarity = 'any', domain = '' } = {}) {
  const parsedSurface = parseSurface(surface);
  const parsedPolarity = parsePolarity(polarity);
  if (!parsedSurface.valid || !parsedPolarity.valid) return [];
  const target = parsedSurface.value;
  const wantPolarity = parsedPolarity.value;
  const domainTokens = tokenizeDomain(domain);
  const tierRank = { shipped: 3, tier_s: 2, tier_a: 1 };

  return catalog.recommendations
    .filter((r) => !catalog.blocklisted?.has(r.pack))
    .filter((r) =>
      target === 'all' || r.surfaces.some((s) => s.includes(target) || target.includes(s))
    )
    .filter((r) => isCatalogPolarityCompatible(r.polarity, wantPolarity))
    .map((r) => {
      let score = (tierRank[r.tier] || 0) * 5;
      const pol = (r.polarity || '').toLowerCase();
      if (wantPolarity !== 'any') {
        if (pol === wantPolarity) score += 6;
        else if (pol === 'both' || pol.includes('+')) score += 3;
      }
      if (domainTokens.length) {
        const hay = (r.archetype + ' ' + r.dna + ' ' + r.pack).toLowerCase();
        let domScore = 0;
        for (const tok of domainTokens) {
          if (hay.includes(tok)) domScore += 4;
        }
        score += Math.min(domScore, MAX_DOMAIN_SCORE);
      }
      return { ...r, _score: score };
    })
    .sort((a, b) => b._score - a._score)
    .map(({ _score, ...rest }) => rest);
}

export function resolveRecommendations({
  surface = 'all',
  polarity = 'any',
  domain = '',
  vaultRoot = VAULT_ROOT,
  noVault = false,
} = {}) {
  const parsedSurface = parseSurface(surface);
  const parsedPolarity = parsePolarity(polarity);
  const domainTokens = tokenizeDomain(domain);
  const resolvedVaultRoot = resolve(vaultRoot);
  const catalogPath = join(resolvedVaultRoot, 'catalog.md');
  const stitchDir = join(resolvedVaultRoot, 'stitch');

  if (!parsedSurface.valid) {
    return {
      selection_mode: 'invalid-input',
      valid_input: false,
      fallback_used: false,
      fallback_reason: 'invalid-surface',
      catalog_source: null,
      vault_root: resolvedVaultRoot,
      vault_dir: stitchDir,
      surface: parsedSurface.raw,
      polarity: parsedPolarity.valid ? parsedPolarity.value : parsedPolarity.raw,
      domain,
      domain_tokens: domainTokens,
      matches: [],
      stale_skipped: [],
      fallback_guide: FALLBACK_GUIDE_DOC,
      note: 'Unknown surface "' + parsedSurface.raw + '". Supported surfaces: ' + [...KNOWN_SURFACES].join(', ') + '.',
    };
  }
  if (!parsedPolarity.valid) {
    return {
      selection_mode: 'invalid-input',
      valid_input: false,
      fallback_used: false,
      fallback_reason: 'invalid-polarity',
      catalog_source: null,
      vault_root: resolvedVaultRoot,
      vault_dir: stitchDir,
      surface: parsedSurface.value,
      polarity: parsedPolarity.raw,
      domain,
      domain_tokens: domainTokens,
      matches: [],
      stale_skipped: [],
      fallback_guide: FALLBACK_GUIDE_DOC,
      note: 'Invalid polarity "' + parsedPolarity.raw + '". Supported polarities: ' + [...KNOWN_POLARITIES].join(', ') + '.',
    };
  }

  const normSurface = parsedSurface.value;
  const normPolarity = parsedPolarity.value;

  const makeNoLocalResult = ({ selectionMode, catalogSource, fallbackReason, staleSkipped }) => ({
    selection_mode: selectionMode,
    valid_input: true,
    fallback_used: true,
    fallback_reason: fallbackReason,
    catalog_source: catalogSource,
    vault_root: resolvedVaultRoot,
    vault_dir: stitchDir,
    surface: normSurface,
    polarity: normPolarity,
    domain,
    domain_tokens: domainTokens,
    matches: [],
    stale_skipped: staleSkipped,
    fallback_guide: FALLBACK_GUIDE_DOC,
    note:
      'No usable local vault matches for surface="' + normSurface + '" polarity="' + normPolarity +
      '" (reason=' + fallbackReason + '). Present 3 contrasting fresh flagship directions grounded in ' +
      FALLBACK_GUIDE_DOC + ' (5 Wow Levers, 10 Golden Rules, Visitor Modes, OKLCH parity) or use a user-supplied reference.',
  });

  if (noVault || !existsSync(catalogPath)) {
    return makeNoLocalResult({
      selectionMode: 'no-local-vault',
      catalogSource: null,
      fallbackReason: noVault ? 'no-vault-requested' : 'no-local-catalog',
      staleSkipped: [],
    });
  }

  const catalog = parseVaultCatalog(readFileSync(catalogPath, 'utf8'));
  const candidates = recommendForSurface(catalog, normSurface, { polarity: normPolarity, domain });
  const usableMatches = [];
  const staleSkipped = [];

  for (const m of candidates) {
    const fullPath = m.pack.startsWith('shipped/')
      ? join(resolvedVaultRoot, m.pack)
      : join(stitchDir, m.pack);
    if (!existsSync(fullPath)) {
      staleSkipped.push({ pack: m.pack, archetype: m.archetype, path: fullPath, reason: 'missing-path' });
      continue;
    }
    const entrypoints = resolvePackEntrypoints(fullPath, normSurface);
    const hasUsableEntrypoint = Boolean(entrypoints.design_md) || entrypoints.screens.length > 0;
    if (!hasUsableEntrypoint) {
      staleSkipped.push({ pack: m.pack, archetype: m.archetype, path: fullPath, reason: 'no-usable-entrypoints' });
      continue;
    }
    usableMatches.push({ ...m, path: fullPath, entrypoints });
  }

  if (!usableMatches.length) {
    const fallbackReason = staleSkipped.length > 0
      ? 'all-local-matches-stale-or-empty'
      : 'no-matching-local-entry';
    return makeNoLocalResult({
      selectionMode: 'no-usable-local-match',
      catalogSource: catalogPath,
      fallbackReason,
      staleSkipped,
    });
  }

  return {
    selection_mode: 'local-vault',
    valid_input: true,
    fallback_used: false,
    fallback_reason: null,
    catalog_source: catalogPath,
    vault_root: resolvedVaultRoot,
    vault_dir: stitchDir,
    surface: normSurface,
    polarity: normPolarity,
    domain,
    domain_tokens: domainTokens,
    matches: usableMatches,
    stale_skipped: staleSkipped,
    fallback_guide: FALLBACK_GUIDE_DOC,
    note: null,
  };
}

export function scanDesignMd(content) {
  const lower = content.toLowerCase();
  let m3Hits = 0;
  for (const tok of M3_TOKENS) {
    let idx = 0;
    while ((idx = lower.indexOf(tok, idx)) !== -1) {
      m3Hits++;
      idx += tok.length;
    }
  }
  return {
    words: content.trim() ? content.trim().split(/\s+/).length : 0,
    m3_token_hits: m3Hits,
    has_pure_black: /#000000\b|#000\b/.test(lower),
    has_pure_white: /#ffffff\b|#fff\b/.test(lower),
  };
}

export function scanHtmlHygiene(content) {
  const lower = content.toLowerCase();
  const titleMatch = content.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  const gfonts = new Set();
  for (const m of content.matchAll(/fonts\.googleapis\.com\/css2\?([^"'\s>]+)/g)) {
    for (const fm of m[1].matchAll(/family=([^&;]+)/g)) {
      gfonts.add(fm[1].replace(/\+/g, ' ').split(':')[0]);
    }
  }
  const icons = [];
  if (/material-symbols|material\+symbols|material-icons/.test(lower)) icons.push('material-symbols');
  if (lower.includes('lucide')) icons.push('lucide');
  if (lower.includes('phosphor')) icons.push('phosphor');
  if (lower.includes('tabler')) icons.push('tabler');

  return {
    title,
    tailwind_cdn: lower.includes('cdn.tailwindcss.com'),
    fonts: [...gfonts].sort(),
    icons,
    hover_scale: (lower.match(/hover:scale-/g) || []).length,
    transition_all: (lower.match(/transition-all\b/g) || []).length,
    animate_pulse: (lower.match(/animate-pulse\b/g) || []).length,
  };
}

function classifyPackStatus(name, catalog) {
  if (name === 'Skill') return 'TOOLING';
  if (catalog.indexed.has(name)) return 'INDEXED';
  if (catalog.blocklisted.has(name)) return 'BLOCKLISTED';
  return 'NEW_UNINDEXED';
}

function scanPack(packName, files, rootDir, catalog) {
  const images = [];
  const designMds = [];
  const htmls = [];
  const zips = [];

  for (const f of files) {
    const ext = extname(f).toLowerCase();
    const base = basename(f);
    if (ext === '.zip') zips.push(relative(rootDir, f));
    else if (IMG_EXTS.has(ext)) images.push(f);
    else if (base.toLowerCase() === 'design.md') designMds.push(f);
    else if (ext === '.html' || ext === '.htm') htmls.push(f);
  }

  let m3Total = 0;
  let pureBlack = false;
  let pureWhite = false;
  for (const md of designMds) {
    const res = scanDesignMd(readFileSync(md, 'utf8'));
    m3Total += res.m3_token_hits;
    if (res.has_pure_black) pureBlack = true;
    if (res.has_pure_white) pureWhite = true;
  }

  let hoverScale = 0;
  let transitionAll = 0;
  let animatePulse = 0;
  let tailwindCdn = 0;
  const fonts = new Set();
  const icons = new Set();
  const titles = [];

  for (const h of htmls) {
    const res = scanHtmlHygiene(readFileSync(h, 'utf8'));
    hoverScale += res.hover_scale;
    transitionAll += res.transition_all;
    animatePulse += res.animate_pulse;
    if (res.tailwind_cdn) tailwindCdn++;
    for (const fnt of res.fonts) fonts.add(fnt);
    for (const ic of res.icons) icons.add(ic);
    if (res.title && titles.length < 3) titles.push(res.title);
  }

  return {
    name: packName,
    status: classifyPackStatus(packName, catalog),
    images: images.length,
    sample_images: images.slice(0, 3).map((p) => relative(rootDir, p)),
    design_mds: designMds.length,
    htmls: htmls.length,
    unextracted_zips: zips,
    titles,
    hygiene: {
      m3_token_hits: m3Total,
      pure_black_md: pureBlack,
      pure_white_md: pureWhite,
      tailwind_cdn_htmls: tailwindCdn,
      hover_scale: hoverScale,
      transition_all: transitionAll,
      animate_pulse: animatePulse,
      fonts: [...fonts].sort(),
      icons: [...icons].sort(),
    },
  };
}

async function scoreWithJev(apiKey, rootDir, pack) {
  const scored = [];
  for (const relImg of pack.sample_images) {
    const full = join(rootDir, relImg);
    const ext = extname(full).toLowerCase();
    const fmt = ext === '.jpg' || ext === '.jpeg' ? 'jpg' : ext === '.webp' ? 'webp' : 'png';
    const b64 = readFileSync(full).toString('base64');
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'TypeSafe-Danger-Zone-Images': 'true',
        },
        body: JSON.stringify({
          model: DEFAULT_MODEL,
          assets: { img: { type: 'image', format: fmt, data_base64: b64 } },
          state: { pack: pack.name, file: relImg, screenshot: 'img' },
          questions: {
            visual_tier: {
              type: 'choice',
              instructions: 'Rate visual craft of this UI reference screen.',
              criteria: {
                tier_s: 'Flagship senior craft: crisp hierarchy, distinctive wow aesthetic, balanced density.',
                tier_a: 'Clean solid UI with good spacing and modest distinction.',
                tier_b: 'Playful or niche style with uneven polish.',
                tier_c: 'Generic template, AI slop, clutter, or non-UI raw graphic.',
              },
            },
            wow_factor: {
              type: 'noul',
              instructions: 'Does this screen feel memorable and flagship-grade rather than generic?',
            },
            ai_slop: {
              type: 'noul',
              instructions: 'Does this screen show generic AI slop tells (neon purple glow, cluttered boxes, weak hierarchy)?',
            },
          },
        }),
      });
      if (!res.ok) {
        const errTxt = (await res.text().catch(() => '')).slice(0, 140);
        scored.push({ file: relImg, error: `HTTP ${res.status}: ${errTxt}` });
        continue;
      }
      const data = await res.json();
      const ans = data.answers || data.results || data;
      scored.push({
        file: relImg,
        tier: ans.visual_tier?.choice || 'unknown',
        wow: Number((ans.wow_factor?.noul ?? 0).toFixed(2)),
        slop: Number((ans.ai_slop?.noul ?? 0).toFixed(2)),
      });
    } catch (err) {
      scored.push({ file: relImg, error: String(err.message || err) });
    }
  }
  return scored;
}

function loadActiveCatalog(vaultRoot = VAULT_ROOT) {
  const localCatalog = join(resolve(vaultRoot), 'catalog.md');
  if (existsSync(localCatalog)) {
    return { source: localCatalog, catalog: parseVaultCatalog(readFileSync(localCatalog, 'utf8')) };
  }
  if (existsSync(FALLBACK_VAULT_MD)) {
    return { source: FALLBACK_VAULT_MD, catalog: parseVaultCatalog(readFileSync(FALLBACK_VAULT_MD, 'utf8')) };
  }
  return { source: null, catalog: { indexed: new Set(), blocklisted: new Set(), recommendations: [] } };
}

function runSelfTest() {
  const sampleMd = `
### A. Tier S -- Flagship Winners
| Archetype | Surface | Polarity | Pack / File | Fonts & Visual DNA | Known Bugs |
|---|---|---|---|---|---|
| **Ops Bento** | \`dashboard\` | \`dark\` | \`stitch_alpha\` | Geist + lime | Fix overflow |
### B. Hidden HTML Gems
| Archetype | Surface | Polarity | File | Visual DNA |
|---|---|---|---|---|
| **Notebook** | \`landing\` | \`light\` | \`dist/index.html\` | Grid paper |
### C. Tier A
- **Clean Mobile (` + '`mobile`' + `):** \`stitch_mobile_ok\` -- crisp billing flow.
### D. Skip Blocklist
- \`stitch_slop_one\`
### E. Personal Shipped Flagship Winners
| Date | Surface | Polarity | Archetype & Project | Visual DNA & Key Wins | Source Reference |
|---|---|---|---|---|---|
| 2026-12-20 | \`dashboard\` | \`light\` | **Verified Ledger Bento** (\`shipped/ledger-bento\`) | Warm off-white + single cobalt focal KPI | recast-run |
`;
  const cat = parseVaultCatalog(sampleMd);
  const recs = recommendForSurface(cat, 'saas');
  const lightRecs = recommendForSurface(cat, 'dashboard', { polarity: 'light' });
  const darkRecs = recommendForSurface(cat, 'dashboard', { polarity: 'dark' });
  const noVaultFallback = resolveRecommendations({ surface: 'dashboard', polarity: 'light', domain: 'fintech fintech fintech', noVault: true });
  const badSurface = resolveRecommendations({ surface: 'vr-headset', noVault: true });
  const badPolarity = resolveRecommendations({ surface: 'dashboard', polarity: 'neon', noVault: true });

  // Stale catalog, missing pack, empty folder, 0-byte image, blank DESIGN.md, non-image file, valid HTML file, and locked-polarity fallback checks
  const tmpVault = mkdtempSync(join(tmpdir(), 'recast-vault-stale-test-'));
  let staleMissingRes;
  let staleEmptyDirRes;
  let staleZeroByteRes;
  let staleNonImageFileRes;
  let validHtmlFileRes;
  let lockedPolFallbackRes;
  try {
    mkdirSync(join(tmpVault, 'stitch', 'stitch_empty_dir'), { recursive: true });
    mkdirSync(join(tmpVault, 'stitch', 'stitch_zero_byte'), { recursive: true });
    writeFileSync(join(tmpVault, 'stitch', 'stitch_zero_byte', 'DESIGN.md'), '   \n\t  ');
    writeFileSync(join(tmpVault, 'stitch', 'stitch_zero_byte', 'screen.png'), '');
    writeFileSync(join(tmpVault, 'stitch', 'notes.txt'), 'plain text is not a visual reference');
    mkdirSync(join(tmpVault, 'stitch', 'dist'), { recursive: true });
    writeFileSync(join(tmpVault, 'stitch', 'dist', 'index.html'), '<!doctype html><title>Valid HTML Gem</title><main>Craft</main>');
    mkdirSync(join(tmpVault, 'stitch', 'stitch_dark_only'), { recursive: true });
    writeFileSync(join(tmpVault, 'stitch', 'stitch_dark_only', 'DESIGN.md'), '# Dark Ops\nObsidian palette');
    const bt = '`';
    const staleCat = [
      '### A. Tier S -- Flagship Winners',
      '| Archetype | Surface | Polarity | Pack / File | Fonts & Visual DNA | Known Bugs |',
      '|---|---|---|---|---|---|',
      '| **Missing Pack** | ' + bt + 'landing' + bt + ' | ' + bt + 'light' + bt + ' | ' + bt + 'stitch_deleted_pack' + bt + ' | Lost on disk | none |',
      '| **Empty Dir** | ' + bt + 'portfolio' + bt + ' | ' + bt + 'light' + bt + ' | ' + bt + 'stitch_empty_dir' + bt + ' | Completely empty folder | none |',
      '| **Zero Byte Pack** | ' + bt + 'system' + bt + ' | ' + bt + 'dark' + bt + ' | ' + bt + 'stitch_zero_byte' + bt + ' | 0-byte screen + blank DESIGN.md | none |',
      '| **Non-Image File** | ' + bt + 'mobile' + bt + ' | ' + bt + 'light' + bt + ' | ' + bt + 'notes.txt' + bt + ' | Wrong file type | none |',
      '| **Dark Only Ops** | ' + bt + 'dashboard' + bt + ' | ' + bt + 'dark' + bt + ' | ' + bt + 'stitch_dark_only' + bt + ' | Obsidian dark | none |',
      '### B. Hidden HTML Gems',
      '| Archetype | Surface | Polarity | File | Visual DNA |',
      '|---|---|---|---|---|',
      '| **Valid HTML Gem** | ' + bt + 'landing' + bt + ' | ' + bt + 'dark' + bt + ' | ' + bt + 'dist/index.html' + bt + ' | Editorial grid |',
    ].join('\n');
    writeFileSync(join(tmpVault, 'catalog.md'), staleCat);
    staleMissingRes = resolveRecommendations({ surface: 'landing', polarity: 'light', vaultRoot: tmpVault });
    staleEmptyDirRes = resolveRecommendations({ surface: 'portfolio', vaultRoot: tmpVault });
    staleZeroByteRes = resolveRecommendations({ surface: 'system', vaultRoot: tmpVault });
    staleNonImageFileRes = resolveRecommendations({ surface: 'mobile', vaultRoot: tmpVault });
    validHtmlFileRes = resolveRecommendations({ surface: 'landing', polarity: 'dark', vaultRoot: tmpVault });
    lockedPolFallbackRes = resolveRecommendations({ surface: 'dashboard', polarity: 'light', vaultRoot: tmpVault });
  } finally {
    rmSync(tmpVault, { recursive: true, force: true });
  }

  const mdRes = scanDesignMd('surface_container_low surface_container_high #000000 #ffffff');
  const htmlRes = scanHtmlHygiene(
    '<title>Demo</title><script src="https://cdn.tailwindcss.com"></script>' +
    '<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400&family=Inter:wght@500">' +
    '<div class="transition-all hover:scale-105 animate-pulse">lucide</div>'
  );
  const checks = [
    ['indexed stitch_alpha', cat.indexed.has('stitch_alpha')],
    ['indexed dist from dist/index.html', cat.indexed.has('dist')],
    ['indexed shipped/ledger-bento from Section E', cat.indexed.has('shipped/ledger-bento')],
    ['blocklisted stitch_slop_one', cat.blocklisted.has('stitch_slop_one')],
    ['classify NEW_UNINDEXED', classifyPackStatus('stitch_brand_new', cat) === 'NEW_UNINDEXED'],
    ['recommend saas -> dashboard includes shipped winner + tier_s',
      recs.length === 2 && recs[0].tier === 'shipped' && recs[1].pack === 'stitch_alpha'],
    ['recommend locked polarity=light strictly excludes dark-only entries',
      lightRecs.length === 1 && lightRecs[0].pack === 'shipped/ledger-bento'],
    ['recommend locked polarity=dark strictly excludes light-only entries',
      darkRecs.length === 1 && darkRecs[0].pack === 'stitch_alpha'],
    ['stale catalog missing pack falls back cleanly and reports stale_skipped',
      staleMissingRes.fallback_used === true && staleMissingRes.selection_mode === 'no-usable-local-match' &&
      staleMissingRes.fallback_reason === 'all-local-matches-stale-or-empty' && staleMissingRes.matches.length === 0 &&
      staleMissingRes.stale_skipped.some((s) => s.pack === 'stitch_deleted_pack' && s.reason === 'missing-path')],
    ['empty folder pack falls back cleanly and reports no-usable-entrypoints',
      staleEmptyDirRes.fallback_used === true && staleEmptyDirRes.fallback_reason === 'all-local-matches-stale-or-empty' &&
      staleEmptyDirRes.matches.length === 0 &&
      staleEmptyDirRes.stale_skipped.some((s) => s.pack === 'stitch_empty_dir' && s.reason === 'no-usable-entrypoints')],
    ['0-byte screen.png + whitespace-only DESIGN.md rejected as no-usable-entrypoints and falls back',
      staleZeroByteRes.fallback_used === true && staleZeroByteRes.matches.length === 0 &&
      staleZeroByteRes.stale_skipped.some((s) => s.pack === 'stitch_zero_byte' && s.reason === 'no-usable-entrypoints')],
    ['non-image/non-HTML single file rejected as no-usable-entrypoints and falls back',
      staleNonImageFileRes.fallback_used === true && staleNonImageFileRes.matches.length === 0 &&
      staleNonImageFileRes.stale_skipped.some((s) => s.pack === 'notes.txt' && s.reason === 'no-usable-entrypoints')],
    ['valid non-empty HTML single-file gem still works as local match',
      validHtmlFileRes.fallback_used === false && validHtmlFileRes.selection_mode === 'local-vault' &&
      validHtmlFileRes.matches.length === 1 &&
      validHtmlFileRes.matches[0].pack === 'dist/index.html' && validHtmlFileRes.matches[0].entrypoints.screens.length === 1],
    ['locked polarity mismatch on dark-only local vault returns honest no-usable-local-match (never returns dark pack)',
      lockedPolFallbackRes.fallback_used === true && lockedPolFallbackRes.selection_mode === 'no-usable-local-match' &&
      lockedPolFallbackRes.fallback_reason === 'no-matching-local-entry' && lockedPolFallbackRes.matches.length === 0],
    ['no-vault fallback returns honest no-local-vault directing to audit-and-direction.md with deduped domain tokens',
      noVaultFallback.fallback_used === true && noVaultFallback.selection_mode === 'no-local-vault' &&
      noVaultFallback.matches.length === 0 && noVaultFallback.fallback_guide === FALLBACK_GUIDE_DOC &&
      noVaultFallback.domain_tokens.length === 1],
    ['invalid surface and polarity rejected cleanly',
      badSurface.valid_input === false && badSurface.fallback_reason === 'invalid-surface' &&
      badPolarity.valid_input === false && badPolarity.fallback_reason === 'invalid-polarity'],
    ['surface scorer prefers table/overview over pricing/404',
      scoreEntryForSurface('pixels_studio_table_showcase/screen.png', 'dashboard').score >
      scoreEntryForSurface('pixels_studio_pricing_spec/DESIGN.md', 'dashboard').score &&
      scoreEntryForSurface('pixels_studio_pricing_spec/DESIGN.md', 'dashboard').offSurface === true],
    ['M3 hits == 2', mdRes.m3_token_hits === 2 && mdRes.has_pure_black && mdRes.has_pure_white],
    ['HTML hygiene counts', htmlRes.tailwind_cdn && htmlRes.hover_scale === 1 && htmlRes.transition_all === 1 && htmlRes.animate_pulse === 1 && htmlRes.fonts.length === 2 && htmlRes.icons.includes('lucide')],
  ];
  let pass = true;
  for (const [label, ok] of checks) {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
    if (!ok) pass = false;
  }
  process.exit(pass ? 0 : 1);
}

function getFlagValue(args, flag, fallback = '') {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) runSelfTest();

  const wantJev = args.includes('--jev');
  const wantAll = args.includes('--all');
  const wantJson = args.includes('--json');
  const noVault = args.includes('--no-vault');
  const vaultRoot = getFlagValue(args, '--vault-root', VAULT_ROOT);

  const recIdx = args.indexOf('--recommend');
  if (recIdx !== -1) {
    const surface = args[recIdx + 1] && !args[recIdx + 1].startsWith('--') ? args[recIdx + 1] : 'all';
    const polarity = getFlagValue(args, '--polarity', 'any');
    const domain = getFlagValue(args, '--domain', '');
    const result = resolveRecommendations({ surface, polarity, domain, vaultRoot, noVault });
    if (wantJson) {
      console.log(JSON.stringify(result, null, 2));
      if (!result.valid_input) process.exit(2);
      return;
    }
    if (!result.valid_input) {
      console.error(`Invalid recommendation filter (${result.fallback_reason}): ${result.note}`);
      process.exit(2);
    }
    if (result.fallback_used) {
      console.log(`No usable local vault matches (${result.selection_mode}) for "${result.surface}" (polarity=${result.polarity}${domain ? `, domain="${domain}"` : ''}; reason=${result.fallback_reason}).`);
      if (result.note) console.log(`  Guide: ${result.note}`);
      if (result.stale_skipped.length) {
        console.log('  Skipped stale/unusable local catalog entries:');
        for (const s of result.stale_skipped) console.log(`    - ${s.pack} (${s.reason})`);
      }
      return;
    }
    console.log(`Vault Recommendations for "${result.surface}" (${result.matches.length} local match(es) from ${result.catalog_source}):`);
    if (result.stale_skipped.length) {
      console.log('  Note — skipped stale/unusable local entries:');
      for (const s of result.stale_skipped) console.log(`    - ${s.pack} (${s.reason})`);
    }
    for (const m of result.matches) {
      console.log(`  [${m.tier.toUpperCase()} | ${m.polarity}] ${m.archetype} -> ${m.path}`);
      if (m.entrypoints.design_md) {
        const warn = m.entrypoints.design_md_off_surface ? '  [OFF-SURFACE SPEC: tokens only; use screens below for layout]' : '';
        console.log(`     DESIGN.md: ${m.entrypoints.design_md}${warn}`);
      }
      if (m.entrypoints.screens.length) {
        console.log(`     Screens:   ${m.entrypoints.screens.join(' , ')}`);
      }
      console.log(`     DNA: ${m.dna}`);
      if (m.strip) console.log(`     Strip: ${m.strip}`);
    }
    console.log(`\nFor Option 3 (fresh non-vault direction), use ${result.fallback_guide} (5 Wow Levers, 10 Golden Rules, Visitor Modes, OKLCH parity).`);
    return;
  }

  const positional = [];
  for (let i = 0; i < args.length; i++) {
    if (['--vault-root', '--polarity', '--domain'].includes(args[i])) { i++; continue; }
    if (!args[i].startsWith('--')) positional.push(args[i]);
  }
  const vaultDir = positional.length ? resolve(positional[0]) : join(resolve(vaultRoot), 'stitch');
  if (!existsSync(vaultDir) || !statSync(vaultDir).isDirectory()) {
    if (wantJson) {
      console.log(JSON.stringify({ summary: { vault_dir: vaultDir, exists: false, new_unindexed: 0, fallback_guide: FALLBACK_GUIDE_DOC } }, null, 2));
      return;
    }
    console.log(`No local vault directory at ${vaultDir}. Use ${FALLBACK_GUIDE_DOC} for fresh Phase 2 directions, or create the folder to enable a local BYO vault.`);
    return;
  }

  const { source, catalog } = loadActiveCatalog(vaultRoot);
  const packs = [];
  const rootZips = [];
  const standaloneHtmls = [];

  for (const entry of readdirSync(vaultDir, { withFileTypes: true })) {
    if (IGNORE_NAMES.has(entry.name) || entry.name.startsWith('.')) continue;
    const full = join(vaultDir, entry.name);
    if (entry.isDirectory()) {
      const files = walkFiles(full);
      packs.push(scanPack(entry.name, files, vaultDir, catalog));
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase();
      if (ext === '.zip') rootZips.push(entry.name);
      else if (ext === '.html' || ext === '.htm') {
        standaloneHtmls.push(scanPack(entry.name, [full], vaultDir, catalog));
      }
    }
  }

  packs.sort((a, b) => a.name.localeCompare(b.name));
  standaloneHtmls.sort((a, b) => a.name.localeCompare(b.name));

  const apiKey = process.env.RECAST_VISION_API_KEY || process.env.TYPESAFE_API_KEY || '';
  const allowExternalUpload = args.includes('--allow-external-upload');
  if (wantJev) {
    if (!allowExternalUpload) {
      console.error(
        'BLOCKED: --jev sends base64 screenshots + filenames to ' + API_URL +
        '. Pass --allow-external-upload ONLY for non-private, rights-cleared assets; returning local deterministic scan only.'
      );
      process.exitCode = 2;
    } else if (!apiKey) {
      console.error('Note: --jev requested but RECAST_VISION_API_KEY / TYPESAFE_API_KEY is not set; returning deterministic scan only.');
    } else {
      const targets = packs.filter((p) => p.images > 0 && (wantAll || p.status === 'NEW_UNINDEXED'));
      for (const p of targets) {
        p.jev_samples = await scoreWithJev(apiKey, vaultDir, p);
      }
    }
  }

  const allEntries = [...packs, ...standaloneHtmls];
  const summary = {
    catalog_source: source,
    vault_dir: vaultDir,
    total_folders: packs.length,
    total_standalone_htmls: standaloneHtmls.length,
    root_unextracted_zips: rootZips,
    indexed: allEntries.filter((p) => p.status === 'INDEXED').length,
    blocklisted: allEntries.filter((p) => p.status === 'BLOCKLISTED').length,
    tooling: allEntries.filter((p) => p.status === 'TOOLING').length,
    new_unindexed: allEntries.filter((p) => p.status === 'NEW_UNINDEXED').length,
    new_pack_names: allEntries.filter((p) => p.status === 'NEW_UNINDEXED').map((p) => p.name),
  };

  if (wantJson) {
    console.log(JSON.stringify({ summary, packs, standalone_htmls: standaloneHtmls }, null, 2));
    return;
  }

  console.log(`Recast Vault Sync -- ${vaultDir}`);
  console.log(`Catalog: ${source || 'none'}`);
  console.log(
    `Folders: ${summary.total_folders} | Standalone HTML: ${summary.total_standalone_htmls} | ` +
    `INDEXED: ${summary.indexed} | BLOCKLISTED: ${summary.blocklisted} | NEW_UNINDEXED: ${summary.new_unindexed}`
  );
  if (rootZips.length) {
    console.log(`WARNING: ${rootZips.length} unextracted .zip file(s) in vault root: ${rootZips.join(', ')}`);
  }
  const newEntries = allEntries.filter((p) => p.status === 'NEW_UNINDEXED');
  if (!newEntries.length) {
    console.log('All discovered packs are accounted for (0 new unindexed packs).');
  } else {
    console.log('\nNEW_UNINDEXED packs ready for Jev triage + pixel verification:');
    for (const p of newEntries) {
      const h = p.hygiene;
      console.log(
        `  - ${p.name} | imgs=${p.images} mds=${p.design_mds} htmls=${p.htmls} | ` +
        `M3=${h.m3_token_hits} hscale=${h.hover_scale} transAll=${h.transition_all} | fonts=${h.fonts.slice(0, 4).join(',') || '-'}`
      );
      if (p.jev_samples) {
        console.log(`    jev: ${JSON.stringify(p.jev_samples)}`);
      }
    }
  }
}

main();
