#!/usr/bin/env node
// Zero-dep metadata validator, self-reported quality threshold checker, and heuristic
// privacy/secret pattern pre-screen for `recast`.
// Pure JS (node:fs, node:path only -- zero network, zero child_process, zero env reads).
//
// LIMITATIONS:
//   - Privacy scanning uses bounded regex heuristics for common secret/PII/path patterns.
//     It is ONLY a pre-screen, NOT a guarantee of privacy, PII removal, or IP clearance.
//   - Quality checks evaluate caller-supplied evidence JSON; human reviewers must
//     independently verify builds, DOM/a11y/responsive/performance checks, and licensing.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';

export const ALLOWED_PUBLIC_LICENSES = new Set(['MIT', 'CC0-1.0', 'Apache-2.0', 'CC-BY-4.0']);
export const ALLOWED_SURFACES = new Set(['dashboard', 'landing', 'portfolio', 'mobile', 'system']);
export const ALLOWED_POLARITIES = new Set(['light', 'dark', 'both']);

export const PRIVACY_DISCLAIMER =
  'Heuristic pattern pre-screen only (not a guarantee of privacy, PII removal, or IP/licensing clearance); mandatory human review required.';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,48}$/;
const TEXT_EXTS = new Set(['.md', '.txt', '.json', '.mjs', '.js', '.ts', '.tsx', '.jsx', '.css', '.html', '.yml', '.yaml']);
const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', '.next']);

const SECRET_RULES = [
  { id: 'private-key-block', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g, msg: 'Private key material detected' },
  { id: 'openai-or-sk-key', re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g, msg: 'Secret sk- API key detected' },
  { id: 'github-token', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, msg: 'GitHub personal/OAuth token detected' },
  { id: 'gitlab-token', re: /\bglpat-[A-Za-z0-9_-]{16,}\b/g, msg: 'GitLab token detected' },
  { id: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{30,}\b/g, msg: 'Google API key detected' },
  { id: 'slack-token', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g, msg: 'Slack token detected' },
  { id: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/g, msg: 'AWS access key ID detected' },
  { id: 'bearer-secret', re: /\bBearer\s+(?!<|YOUR_|REDACTED|EXAMPLE|TOKEN\b)[A-Za-z0-9._-]{24,}\b/gi, msg: 'Hardcoded Bearer credential detected' },
  { id: 'url-basic-auth', re: /https?:\/\/[^/\s:@]+:[^/\s@]+@[a-zA-Z0-9.-]+/g, msg: 'URL with embedded credentials detected' },
  {
    id: 'env-secret-assignment',
    re: /\b(?:RECAST_VISION_API_KEY|TYPESAFE_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY|DATABASE_URL|API_SECRET|ACCESS_TOKEN)\s*[:=]\s*[\x22\x27]?(?!<|YOUR_|REDACTED|EXAMPLE|\*+|\x24\x7b)[A-Za-z0-9._:/@-]{12,}/gi,
    msg: 'Hardcoded environment secret assignment detected',
  },
];

const PUBLIC_HYGIENE_RULES = [
  { id: 'local-home-path', re: /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|C:\\Users\\[A-Za-z0-9._-]+)/g, msg: 'Machine-specific local user path detected' },
  { id: 'raw-stitch-pack-ref', re: /\bstitch_[a-z0-9_]{3,}\b/gi, msg: 'Raw local Stitch vault pack identifier detected' },
  { id: 'private-vault-stitch-path', re: /~\/\.agents\/vaults\/recast\/stitch\b/g, msg: 'Direct local Stitch vault path detected' },
  {
    id: 'non-example-email',
    re: /\b[A-Za-z0-9._%+-]+@(?!(?:[A-Za-z0-9-]+\.)*example\.(?:com|org|net)\b|users\.noreply\.github\.com\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    msg: 'Potential personal/customer email address detected',
  },
  {
    id: 'private-network-host',
    re: /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|[a-z0-9-]+\.(?:internal|corp|lan|local))\b/gi,
    msg: 'Private/internal network address detected',
  },
  { id: 'embedded-data-image', re: /data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{120,}/gi, msg: 'Embedded base64 image payload detected (keep public proposals abstract text only)' },
];

export function scanPrivacy(text, { strictPublic = false, sourcePath = '' } = {}) {
  const blocking = [];
  const warnings = [];
  const src = sourcePath || '<input>';

  for (const rule of SECRET_RULES) {
    const matches = text.match(rule.re);
    if (matches && matches.length) {
      blocking.push({ id: rule.id, count: matches.length, source: src, msg: rule.msg });
    }
  }

  for (const rule of PUBLIC_HYGIENE_RULES) {
    const matches = text.match(rule.re);
    if (matches && matches.length) {
      const finding = { id: rule.id, count: matches.length, source: src, msg: rule.msg };
      if (strictPublic) blocking.push(finding);
      else warnings.push(finding);
    }
  }

  return {
    ok: blocking.length === 0,
    strict_public: strictPublic,
    heuristic_only: true,
    note: PRIVACY_DISCLAIMER,
    blocking,
    warnings,
  };
}

export function scanPathPrivacy(targetPath, { strictPublic = false } = {}) {
  const abs = resolve(targetPath);
  const st = statSync(abs);
  const files = [];
  if (st.isFile()) {
    files.push(abs);
  } else {
    const walk = (dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || IGNORE_DIRS.has(entry.name)) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile() && TEXT_EXTS.has(extname(entry.name).toLowerCase())) files.push(full);
      }
    };
    walk(abs);
  }

  const blocking = [];
  const warnings = [];
  for (const f of files) {
    const rel = st.isFile() ? basename(f) : relative(abs, f).replace(/\\/g, '/');
    const res = scanPrivacy(readFileSync(f, 'utf8'), { strictPublic, sourcePath: rel });
    blocking.push(...res.blocking);
    warnings.push(...res.warnings);
  }
  return {
    ok: blocking.length === 0,
    strict_public: strictPublic,
    heuristic_only: true,
    note: PRIVACY_DISCLAIMER,
    files_scanned: files.length,
    blocking,
    warnings,
  };
}

export function validateMetadataFields({ slug, surface, polarity, archetype, domain = '', sourceRef = '' }) {
  const errors = [];
  if (!SLUG_RE.test(slug || '')) {
    errors.push('Invalid slug "' + (slug || '') + '": use 2-49 lowercase letters, numbers, and hyphens.');
  }
  const surfaces = String(surface || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  if (!surfaces.length || surfaces.some((s) => !ALLOWED_SURFACES.has(s))) {
    errors.push('Invalid surface "' + (surface || '') + '": allowed values are ' + [...ALLOWED_SURFACES].join(', ') + '.');
  }
  const normPolarity = String(polarity || '').toLowerCase().trim();
  if (!ALLOWED_POLARITIES.has(normPolarity)) {
    errors.push('Invalid polarity "' + (polarity || '') + '": allowed values are ' + [...ALLOWED_POLARITIES].join(', ') + '.');
  }
  const cleanArchetype = String(archetype || '').trim();
  if (!cleanArchetype || cleanArchetype.length > 80 || /[\r\n|\x60]/.test(cleanArchetype)) {
    errors.push('Invalid archetype: required, <= 80 chars, single-line without pipe/backtick characters.');
  }
  const cleanDomain = String(domain || '').trim();
  if (cleanDomain.length > 120 || /[\r\n|\x60]/.test(cleanDomain)) {
    errors.push('Invalid domain: <= 120 chars, single-line without pipe/backtick characters.');
  }
  const cleanSourceRef = String(sourceRef || '').trim();
  if (cleanSourceRef.length > 100 || /[\r\n|\x60]/.test(cleanSourceRef)) {
    errors.push('Invalid sourceRef: <= 100 chars, single-line without pipe/backtick characters.');
  }
  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      slug,
      surface: surfaces.join(','),
      polarity: normPolarity,
      archetype: cleanArchetype,
      domain: cleanDomain,
      sourceRef: cleanSourceRef || 'recast-run',
    },
  };
}

/** @param {Record<string, unknown>} [evidence] */
export function evaluateQualityGate(evidence = {}) {
  const passed = [];
  const failed = [];
  let defect = false;
  function check(id, ok, broken = false) {
    (ok ? passed : failed).push(id);
    if (broken) defect = true;
  }
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const data = evidence && typeof evidence === 'object' && !Array.isArray(evidence) ? evidence : {};
  for (const id of ['dom_audit_pass', 'project_checks_pass', 'rendered_ui_pass', 'accessibility_pass', 'responsive_pass', 'performance_pass']) {
    check(id, data[id] === true, data[id] === false);
  }
  for (const id of ['dom_issues_count', 'unresolved_reviews_count', 'wiring_dropped', 'wave2_pileup_files']) {
    const count = data[id];
    check(id, count === 0, id !== 'unresolved_reviews_count' && typeof count === 'number' && Number.isInteger(count) && count > 0);
  }
  const flows = Array.isArray(data.flows) ? data.flows : [];
  check('flows', flows.length > 0 && flows.every(flow =>
    text(flow?.action) && text(flow.expected) && text(flow.observed) && flow.pass === true
  ), flows.some(flow => flow?.pass === false));

  // Old reports can supply negative evidence, never a substitute for live checks.
  if ('critic_verdict' in data) check('critic_verdict', data.critic_verdict === 'ship');
  if ('visual_gate_verdict' in data) check('visual_gate_verdict', data.visual_gate_verdict === 'PASS_DEFECT_GATE' || data.visual_gate_verdict === 'NATIVE_VERIFIED');
  for (const id of ['blocked', 'unverified']) {
    if (id in data) check(id, Array.isArray(data[id]) && data[id].length === 0);
  }
  const blocked = Array.isArray(data.blocked) && data.blocked.some(text);
  const verdict = defect ? 'FAIL' : blocked ? 'BLOCKED' : failed.length ? 'UNVERIFIED' : 'PASS';
  return {
    verdict,
    eligible: verdict === 'PASS',
    self_reported_input: true,
    note: 'Evaluates supplied evidence only. Reviewers must confirm the actual checks before public curation.',
    passed_criteria: passed,
    failed_criteria: failed,
  };
}
