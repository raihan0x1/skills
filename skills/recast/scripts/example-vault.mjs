#!/usr/bin/env node
// Zero-dep opt-in local example promotion and offline voluntary public contribution draft
// exporter for `recast`. Uses Node built-ins only -- ZERO network calls, ZERO automatic
// uploads, ZERO telemetry, ZERO model retraining.
//
// Usage:
//   node example-vault.mjs check-privacy <file-or-dir> [--strict-public] [--json]
//   node example-vault.mjs check-quality --evidence <evidence.json> [--json]
//   node example-vault.mjs promote --slug <slug> --surface <surface> --polarity <light|dark|both>
//       --archetype <label> --design-md <path> --evidence <evidence.json>
//       [--domain <words>] [--source-ref <ref>] [--screenshot <path>] [--vault-root <dir>] [--opt-in] [--json]
//   node example-vault.mjs export-contribution --slug <slug> --surface <surface> --polarity <light|dark|both>
//       --archetype <label> --design-md <path> --evidence <evidence.json>
//       --license <MIT|CC0-1.0|Apache-2.0|CC-BY-4.0> --out-dir <dir> [--domain <words>] [--confirm] [--json]
//   node example-vault.mjs --self-test

import { randomBytes } from 'node:crypto';
import { closeSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import {
  ALLOWED_POLARITIES,
  ALLOWED_PUBLIC_LICENSES,
  ALLOWED_SURFACES,
  PRIVACY_DISCLAIMER,
  evaluateQualityGate,
  scanPathPrivacy,
  scanPrivacy,
  validateMetadataFields,
} from './privacy-gate.mjs';

export {
  ALLOWED_POLARITIES,
  ALLOWED_PUBLIC_LICENSES,
  ALLOWED_SURFACES,
  evaluateQualityGate,
  scanPathPrivacy,
  scanPrivacy,
  validateMetadataFields,
};

function starterCatalogTemplate() {
  return [
    '# Local Recast Reference Vault Catalog (Private Machine-Only -- Do Not Publish)',
    '',
    '### A. Tier S -- Flagship Winners',
    '| Archetype | Surface | Polarity | Pack / File | Fonts & Visual DNA | Known Bugs to Strip |',
    '|---|---|---|---|---|---|',
    '',
    '### B. Hidden HTML Gems',
    '| Archetype | Surface | Polarity | File | Visual DNA |',
    '|---|---|---|---|---|',
    '',
    '### C. Tier A -- Domain-Specific Solid Picks',
    '',
    '### D. Skip Blocklist (Do NOT Load or Recommend)',
    '',
    '### E. Personal Shipped Flagship Winners',
    '| Date | Surface | Polarity | Archetype & Project | Visual DNA & Key Wins | Source Reference |',
    '|---|---|---|---|---|---|',
    '',
  ].join('\n');
}

function sanitizeCell(str) {
  return String(str || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();
}

function buildUpdatedCatalogContent(existingContent, row) {
  const bt = '`';
  const marker = bt + 'shipped/' + row.slug + bt;
  const line =
    '| ' + sanitizeCell(row.date) +
    ' | ' + bt + sanitizeCell(row.surface) + bt +
    ' | ' + bt + sanitizeCell(row.polarity) + bt +
    ' | **' + sanitizeCell(row.archetype) + '** (' + marker + ')' +
    ' | ' + sanitizeCell(row.dna) +
    ' | ' + sanitizeCell(row.sourceRef) + ' |';

  const lines = existingContent.split('\n');
  if (lines.some((l) => l.includes(marker))) {
    return { conflict: true, content: existingContent };
  }

  const cleaned = lines.filter((l) => !l.includes('*(ready for first promoted ship)*'));
  const secEIdx = cleaned.findIndex((l) => /^###\s+E\./i.test(l.trim()));
  if (secEIdx === -1) {
    cleaned.push(
      '',
      '### E. Personal Shipped Flagship Winners',
      '| Date | Surface | Polarity | Archetype & Project | Visual DNA & Key Wins | Source Reference |',
      '|---|---|---|---|---|---|',
      line,
    );
  } else {
    let insertAt = secEIdx + 1;
    while (insertAt < cleaned.length && !/^#{2,3}\s+/.test(cleaned[insertAt].trim())) {
      insertAt++;
    }
    while (insertAt > secEIdx + 1 && cleaned[insertAt - 1].trim() === '') insertAt--;
    cleaned.splice(insertAt, 0, line);
  }
  return { conflict: false, content: cleaned.join('\n').trimEnd() + '\n' };
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function acquireVaultLock(vaultRoot, { timeoutMs = 2000, retryMs = 25 } = {}) {
  mkdirSync(vaultRoot, { recursive: true });
  const lockPath = join(vaultRoot, '.recast-catalog.lock');
  const deadline = Date.now() + timeoutMs;
  const payload = JSON.stringify({ pid: process.pid, acquired_at: new Date().toISOString() }) + '\n';

  while (true) {
    try {
      const fd = openSync(lockPath, 'wx');
      try {
        writeFileSync(fd, payload);
      } finally {
        closeSync(fd);
      }
      return {
        ok: true,
        lockPath,
        release() {
          try { unlinkSync(lockPath); } catch { /* already released */ }
        },
      };
    } catch (err) {
      if (err.code !== 'EEXIST') {
        return { ok: false, error: 'Failed to acquire vault writer lock: ' + err.message };
      }
      if (Date.now() >= deadline) {
        return {
          ok: false,
          locked: true,
          error: 'Vault writer lock busy at "' + lockPath + '" after ' + timeoutMs + 'ms (fail-closed to prevent catalog lost update).',
        };
      }
      sleepSync(retryMs);
    }
  }
}

function writeFileAtomically(filePath, content) {
  const suffix = String(process.pid) + '-' + randomBytes(4).toString('hex');
  const tmpPath = filePath + '.tmp-' + suffix;
  try {
    writeFileSync(tmpPath, content, { flag: 'wx' });
    renameSync(tmpPath, filePath);
  } catch (err) {
    rmSync(tmpPath, { force: true });
    throw err;
  }
}

export function promoteLocalExample({
  slug,
  surface,
  domain = '',
  polarity = 'dark',
  archetype,
  designMdPath,
  screenshotPath = '',
  sourceRef = 'recast-run',
  evidence,
  vaultRoot = join(homedir(), '.agents', 'vaults', 'recast'),
  optIn = false,
  lockTimeoutMs = 2000,
}) {
  const metaCheck = validateMetadataFields({ slug, surface, polarity, archetype, domain, sourceRef });
  if (!metaCheck.ok) return { ok: false, written: false, error: metaCheck.errors.join(' ') };
  const fields = metaCheck.normalized;

  if (!designMdPath || !existsSync(designMdPath)) {
    return { ok: false, written: false, error: 'DESIGN.md not found at "' + designMdPath + '".' };
  }
  if (screenshotPath && !existsSync(screenshotPath)) {
    return { ok: false, written: false, error: 'Screenshot file not found at "' + screenshotPath + '".' };
  }

  const quality = evaluateQualityGate(evidence);
  if (!quality.eligible) {
    return { ok: false, written: false, error: 'Supplied quality evidence did not meet promotion thresholds.', quality };
  }

  const designContent = readFileSync(designMdPath, 'utf8');
  const summaryLine = (designContent.match(/^\s*-\s*\*\*Focal Centerpiece[^:]*:\*\*\s*(.+)$/mi)?.[1]
    || designContent.match(/^\s*-\s*\*\*Reference Anchor:\*\*\s*(.+)$/mi)?.[1]
    || (fields.archetype + ' (' + (fields.domain || fields.surface) + ')')).trim().slice(0, 140);

  const combinedPayload = [
    'slug: ' + fields.slug,
    'surface: ' + fields.surface,
    'polarity: ' + fields.polarity,
    'archetype: ' + fields.archetype,
    'domain: ' + fields.domain,
    'source_ref: ' + fields.sourceRef,
    'summary: ' + summaryLine,
    designContent,
  ].join('\n');

  const privacy = scanPrivacy(combinedPayload, { strictPublic: false, sourcePath: basename(designMdPath) + ' + metadata' });
  if (!privacy.ok) {
    return { ok: false, written: false, error: 'Heuristic secret/privacy pre-screen blocked local promotion.', quality, privacy };
  }

  const resolvedVault = resolve(vaultRoot);
  const shippedRoot = join(resolvedVault, 'shipped');
  const targetDir = join(shippedRoot, fields.slug);
  const catalogPath = join(resolvedVault, 'catalog.md');
  const date = new Date().toISOString().slice(0, 10);

  if (!optIn) {
    if (existsSync(targetDir)) {
      return { ok: false, written: false, conflict: true, error: 'Target already exists at "' + targetDir + '". Choose a new slug.' };
    }
    const previewCatalog = existsSync(catalogPath) ? readFileSync(catalogPath, 'utf8') : starterCatalogTemplate();
    const previewNext = buildUpdatedCatalogContent(previewCatalog, {
      slug: fields.slug, date, surface: fields.surface, polarity: fields.polarity,
      archetype: fields.archetype, dna: summaryLine, sourceRef: fields.sourceRef,
    });
    if (previewNext.conflict) {
      return { ok: false, written: false, conflict: true, error: 'Catalog already contains shipped/' + fields.slug + '. Choose a new slug.' };
    }
    return {
      ok: true, written: false, mode: 'dry-run', uploaded: false, human_review_required: true,
      target_dir: targetDir, catalog_path: catalogPath, quality, privacy,
      note: 'Opt-in required: pass --opt-in to persist locally. No data is uploaded. Review content manually for privacy/IP.',
    };
  }

  const lock = acquireVaultLock(resolvedVault, { timeoutMs: lockTimeoutMs });
  if (!lock.ok) return { ok: false, written: false, locked: Boolean(lock.locked), error: lock.error };

  let stageDir = '';
  let createdTargetByUs = false;
  try {
    if (existsSync(targetDir)) {
      return { ok: false, written: false, conflict: true, error: 'Target already exists at "' + targetDir + '". Choose a new slug.' };
    }
    const existingCatalog = existsSync(catalogPath) ? readFileSync(catalogPath, 'utf8') : starterCatalogTemplate();
    const nextCatalog = buildUpdatedCatalogContent(existingCatalog, {
      slug: fields.slug, date, surface: fields.surface, polarity: fields.polarity,
      archetype: fields.archetype, dna: summaryLine, sourceRef: fields.sourceRef,
    });
    if (nextCatalog.conflict) {
      return { ok: false, written: false, conflict: true, error: 'Catalog already contains shipped/' + fields.slug + '. Choose a new slug.' };
    }

    mkdirSync(shippedRoot, { recursive: true });
    stageDir = join(shippedRoot, '.staging-' + fields.slug + '-' + process.pid + '-' + randomBytes(4).toString('hex'));
    mkdirSync(stageDir, { recursive: false });
    writeFileSync(join(stageDir, 'DESIGN.md'), designContent, { flag: 'wx' });

    let savedScreenshotName = null;
    if (screenshotPath) {
      const ext = extname(screenshotPath).toLowerCase() || '.png';
      savedScreenshotName = 'screen' + ext;
      copyFileSync(screenshotPath, join(stageDir, savedScreenshotName));
    }
    const meta = {
      slug: fields.slug, date, surface: fields.surface, domain: fields.domain,
      polarity: fields.polarity, archetype: fields.archetype, source_ref: fields.sourceRef,
      opt_in_local: true, uploaded: false, screenshot: savedScreenshotName,
      reported_quality_checks_passed: quality.passed_criteria, limitations: PRIVACY_DISCLAIMER,
    };
    writeFileSync(join(stageDir, 'example.json'), JSON.stringify(meta, null, 2) + '\n', { flag: 'wx' });

    renameSync(stageDir, targetDir);
    createdTargetByUs = true;
    writeFileAtomically(catalogPath, nextCatalog.content);

    return {
      ok: true, written: true, mode: 'local-opt-in', uploaded: false, human_review_required: true,
      target_dir: targetDir, catalog_path: catalogPath,
      screenshot: savedScreenshotName ? join(targetDir, savedScreenshotName) : null,
      quality, privacy,
    };
  } catch (err) {
    if (stageDir) rmSync(stageDir, { recursive: true, force: true });
    if (createdTargetByUs) rmSync(targetDir, { recursive: true, force: true });
    return { ok: false, written: false, error: 'Atomic local promotion failed (rolled back cleanly): ' + err.message };
  } finally {
    lock.release();
  }
}

export function exportPublicContribution({
  slug,
  surface,
  domain = '',
  polarity = 'dark',
  archetype,
  designMdPath,
  evidence,
  license = '',
  outDir,
  confirm = false,
}) {
  const metaCheck = validateMetadataFields({ slug, surface, polarity, archetype, domain });
  if (!metaCheck.ok) return { ok: false, written: false, error: metaCheck.errors.join(' ') };
  const fields = metaCheck.normalized;

  if (!ALLOWED_PUBLIC_LICENSES.has(license)) {
    return { ok: false, written: false, error: 'Explicit compatible license required (' + [...ALLOWED_PUBLIC_LICENSES].join(', ') + '), got "' + (license || 'none') + '".' };
  }
  if (!designMdPath || !existsSync(designMdPath)) {
    return { ok: false, written: false, error: 'DESIGN.md not found at "' + designMdPath + '".' };
  }

  const quality = evaluateQualityGate(evidence);
  if (!quality.eligible) {
    return { ok: false, written: false, error: 'Supplied quality evidence did not meet contribution thresholds.', quality };
  }

  const designContent = readFileSync(designMdPath, 'utf8');
  const bundlePath = join(resolve(outDir), fields.slug + '-public-proposal.md');
  if (existsSync(bundlePath)) {
    return { ok: false, written: false, conflict: true, error: 'Proposal file already exists at "' + bundlePath + '". Choose a new slug or directory.' };
  }

  const bt = '`';
  const draft = [
    '# Voluntary Public Recipe Proposal: ' + fields.archetype + ' (' + bt + fields.slug + bt + ')',
    '',
    '> Offline contribution draft generated locally by example-vault.mjs.',
    '> Nothing was uploaded automatically and no model training is triggered.',
    '> Automated checks below are limited pattern pre-screens and caller-supplied inputs -- NOT a privacy, IP, or quality guarantee.',
    '> Mandatory human review is required for privacy, rights/IP, license compliance, and visual/engineering quality before merge.',
    '',
    '## Metadata & Contributor License Attestation',
    '- **Recipe Slug:** ' + bt + fields.slug + bt,
    '- **Surface:** ' + bt + fields.surface + bt,
    '- **Domain:** ' + (fields.domain || 'general'),
    '- **Polarity:** ' + bt + fields.polarity + bt,
    '- **Proposed License:** ' + bt + license + bt + ' (human reviewer must verify rights and confirm zero proprietary brands, customer data, or unclear-rights assets)',
    '',
    '## Self-Reported Quality Evidence (Caller-Provided -- Re-Verify in Review)',
    '- **DOM Audit:** pass=' + evidence.dom_audit_pass + ', issues=' + evidence.dom_issues_count + ', unresolved_reviews=' + evidence.unresolved_reviews_count,
    '- **Wiring Preservation:** dropped=' + evidence.wiring_dropped,
    '- **Anti-Slop:** wave2_pileup_files=' + evidence.wave2_pileup_files,
    '- **Visual Gate & Blind Critic:** visual_gate=' + evidence.visual_gate_verdict + ', critic=' + evidence.critic_verdict,
    '- **4-Pillar Validation:** accessibility=' + evidence.accessibility_pass + ', responsive=' + evidence.responsive_pass + ', performance=' + evidence.performance_pass,
    '- **Automated Pattern Pre-Screen:** 0 known-pattern hits on complete draft (heuristic only; manual privacy & IP audit still required)',
    '',
    '## Submitted Design Pattern (Regex Pre-Screened -- Manual Privacy/IP Audit Required)',
    '',
    designContent.trim(),
    '',
    '## Mandatory Human Review, Curation & Benchmark Checklist',
    '- [ ] Human privacy & PII review completed (no customer data, internal project names, or sensitive context)',
    '- [ ] Human IP, brand, and licensing review completed (original generalized pattern; zero copied brands/assets/vault material)',
    '- [ ] Automated repo checks independently re-run (test-recast-core.mjs, check-recast.mjs, skillspector --no-llm)',
    '- [ ] Benchmarked across 2-3 representative briefs before release curation',
    '- [ ] Curated with verified original provenance/license for the next tagged versioned release',
    '',
  ].join('\n');

  const privacy = scanPrivacy(draft, { strictPublic: true, sourcePath: fields.slug + '-public-proposal.md (full draft + metadata)' });
  if (!privacy.ok) {
    return {
      ok: false, written: false,
      error: 'Strict public pattern pre-screen failed on draft/metadata. Remove secrets, PII, local paths, or raw vault identifiers first.',
      quality, privacy,
    };
  }

  if (!confirm) {
    return {
      ok: true, written: false, mode: 'dry-run', uploaded: false, human_review_required: true,
      bundle_path: bundlePath, quality, privacy,
      note: 'Voluntary export requires --confirm to write the local PR draft. Zero network requests are made. Human review remains mandatory.',
    };
  }

  mkdirSync(resolve(outDir), { recursive: true });
  try {
    writeFileSync(bundlePath, draft, { flag: 'wx' });
  } catch (err) {
    return { ok: false, written: false, conflict: err.code === 'EEXIST', error: 'Refused to write proposal at "' + bundlePath + '": ' + err.message };
  }

  return {
    ok: true, written: true, mode: 'offline-proposal', uploaded: false, human_review_required: true,
    bundle_path: bundlePath, quality, privacy, note: PRIVACY_DISCLAIMER,
  };
}

function runSelfTest() {
  const work = mkdtempSync(join(tmpdir(), 'recast-example-vault-test-'));
  try {
    const cleanDesign = join(work, 'DESIGN.md');
    writeFileSync(cleanDesign, [
      '# DESIGN.md',
      '- **Reference Anchor:** Soft obsidian ops workspace',
      '- **Focal Centerpiece & Signature:** Compact header + paginated data workspace with single high-contrast accent',
      'Synthetic contact test@sub.example.com uses oklch(0.14 0.008 250).',
    ].join('\n'));
    const leakyDesign = join(work, 'LEAK.md');
    writeFileSync(leakyDesign, 'sk-proj-1234567890abcdefghijklmno /Users/alice/work stitch_secret_pack ceo@acme-corp.io 10.0.4.21');
    const altDesign = join(work, 'ALT.md');
    writeFileSync(altDesign, '# DESIGN.md\nAlternate content.');

    const goodEv = {
      dom_audit_pass: true, dom_issues_count: 0, unresolved_reviews_count: 0, wiring_dropped: 0,
      wave2_pileup_files: 0, visual_gate_verdict: 'PASS_DEFECT_GATE', critic_verdict: 'ship',
      accessibility_pass: true, responsive_pass: true, performance_pass: true,
    };
    const badEv = { ...goodEv, visual_gate_verdict: 'FAIL_TOO_TIMID', unresolved_reviews_count: 1 };

    const privClean = scanPrivacy(readFileSync(cleanDesign, 'utf8'), { strictPublic: true });
    const privLeaky = scanPrivacy(readFileSync(leakyDesign, 'utf8'), { strictPublic: true });
    const vaultRoot = join(work, 'vault');

    const dry = promoteLocalExample({
      slug: 'ops-hud-pilot', surface: 'dashboard', polarity: 'dark',
      archetype: 'Ops HUD Pilot', designMdPath: cleanDesign, evidence: goodEv, vaultRoot, optIn: false,
    });
    const shippedAfterDry = existsSync(join(vaultRoot, 'shipped'));
    const promoted = promoteLocalExample({
      slug: 'ops-hud-pilot', surface: 'dashboard', polarity: 'dark',
      archetype: 'Ops HUD Pilot', designMdPath: cleanDesign, evidence: goodEv, vaultRoot, optIn: true,
    });
    const catSnap = readFileSync(join(vaultRoot, 'catalog.md'), 'utf8');
    const designSnap = readFileSync(join(vaultRoot, 'shipped', 'ops-hud-pilot', 'DESIGN.md'), 'utf8');
    const collide = promoteLocalExample({
      slug: 'ops-hud-pilot', surface: 'dashboard', polarity: 'light',
      archetype: 'Overwrite', designMdPath: altDesign, evidence: goodEv, vaultRoot, optIn: true,
    });

    const lockPath = join(vaultRoot, '.recast-catalog.lock');
    writeFileSync(lockPath, '{"pid":999999}\n');
    const locked = promoteLocalExample({
      slug: 'lock-test', surface: 'dashboard', polarity: 'dark',
      archetype: 'Locked', designMdPath: cleanDesign, evidence: goodEv, vaultRoot, optIn: true, lockTimeoutMs: 50,
    });
    unlinkSync(lockPath);

    const rbVault = join(work, 'rb-vault');
    mkdirSync(join(rbVault, 'shipped', 'keep-sibling'), { recursive: true });
    writeFileSync(join(rbVault, 'shipped', 'keep-sibling', 'DESIGN.md'), '# Keep');
    mkdirSync(join(rbVault, 'catalog.md'), { recursive: true });
    const rbRes = promoteLocalExample({
      slug: 'will-rollback', surface: 'dashboard', polarity: 'dark',
      archetype: 'Rollback', designMdPath: cleanDesign, evidence: goodEv, vaultRoot: rbVault, optIn: true,
    });

    const outDir = join(work, 'contrib');
    const metaEmail = exportPublicContribution({
      slug: 'meta-email', surface: 'dashboard', polarity: 'dark',
      archetype: 'Portal', domain: 'owner@private-client.io',
      designMdPath: cleanDesign, evidence: goodEv, license: 'MIT', outDir, confirm: true,
    });
    const metaPath = exportPublicContribution({
      slug: 'meta-path', surface: 'dashboard', polarity: 'dark',
      archetype: 'From /Users/alice/app', domain: 'ops',
      designMdPath: cleanDesign, evidence: goodEv, license: 'MIT', outDir, confirm: true,
    });
    const metaTok = exportPublicContribution({
      slug: 'meta-tok', surface: 'dashboard', polarity: 'dark',
      archetype: 'HUD', domain: 'ghp_1234567890abcdefghijkl',
      designMdPath: cleanDesign, evidence: goodEv, license: 'MIT', outDir, confirm: true,
    });
    const goodPub = exportPublicContribution({
      slug: 'ops-hud-pilot', surface: 'dashboard', polarity: 'dark',
      archetype: 'Ops HUD Pilot', designMdPath: cleanDesign, evidence: goodEv, license: 'MIT', outDir, confirm: true,
    });
    const pubText = readFileSync(goodPub.bundle_path, 'utf8');
    const pubCollide = exportPublicContribution({
      slug: 'ops-hud-pilot', surface: 'dashboard', polarity: 'light',
      archetype: 'Overwrite', designMdPath: altDesign, evidence: goodEv, license: 'MIT', outDir, confirm: true,
    });

    const checks = [
      ['clean DESIGN.md passes strictPublic w/ heuristic_only', privClean.ok && privClean.heuristic_only],
      ['leaky DESIGN.md catches secret/path/stitch/email/IP', !privLeaky.ok && privLeaky.blocking.length >= 5],
      ['quality gate rejects bad evidence', !evaluateQualityGate(badEv).eligible],
      ['dry-run writes nothing without optIn', dry.ok && !dry.written && !shippedAfterDry],
      ['opt-in promote writes shipped + catalog', promoted.ok && promoted.written && !promoted.uploaded],
      ['slug collision refuses overwrite & preserves files/catalog',
        !collide.ok && collide.conflict && readFileSync(join(vaultRoot, 'catalog.md'), 'utf8') === catSnap &&
        readFileSync(join(vaultRoot, 'shipped', 'ops-hud-pilot', 'DESIGN.md'), 'utf8') === designSnap],
      ['busy lock fails closed & preserves catalog', !locked.ok && locked.locked && readFileSync(join(vaultRoot, 'catalog.md'), 'utf8') === catSnap],
      ['rollback cleans only own slug & keeps sibling', !rbRes.ok && existsSync(join(rbVault, 'shipped', 'keep-sibling', 'DESIGN.md')) && !existsSync(join(rbVault, 'shipped', 'will-rollback'))],
      ['metadata email/path/token blocked on export', !metaEmail.ok && !metaPath.ok && !metaTok.ok],
      ['offline proposal states limitations & human review',
        goodPub.ok && goodPub.written && !goodPub.uploaded && /Mandatory Human Review/i.test(pubText) && /NOT a privacy, IP, or quality guarantee/i.test(pubText)],
      ['proposal collision refuses overwrite & keeps original', !pubCollide.ok && pubCollide.conflict && readFileSync(goodPub.bundle_path, 'utf8') === pubText],
    ];

    let pass = true;
    for (const [label, ok] of checks) {
      console.log((ok ? 'PASS ' : 'FAIL ') + label);
      if (!ok) pass = false;
    }
    process.exit(pass ? 0 : 1);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function getFlag(args, flag, fallback = '') {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
}

const isCli = process.argv[1] && process.argv[1].endsWith('example-vault.mjs');
if (isCli) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    runSelfTest();
  } else {
    const cmd = args[0];
    const asJson = args.includes('--json');

    if (cmd === 'check-privacy') {
      const target = args[1];
      if (!target || target.startsWith('--')) {
        console.error('Usage: node example-vault.mjs check-privacy <file-or-dir> [--strict-public] [--json]');
        process.exit(2);
      }
      const res = scanPathPrivacy(target, { strictPublic: args.includes('--strict-public') });
      if (asJson) console.log(JSON.stringify(res, null, 2));
      else {
        console.log('Privacy pattern pre-screen (' + (res.strict_public ? 'strict-public' : 'local') + '): ' + (res.ok ? '0 KNOWN-PATTERN HITS' : 'BLOCKED'));
        console.log('  Note: ' + res.note);
        for (const f of [...res.blocking, ...res.warnings]) console.log('  [' + f.id + '] ' + f.source + ': ' + f.msg);
      }
      process.exit(res.ok ? 0 : 1);
    } else if (cmd === 'check-quality') {
      const evPath = getFlag(args, '--evidence');
      if (!evPath || !existsSync(evPath)) {
        console.error('Usage: node example-vault.mjs check-quality --evidence <evidence.json> [--json]');
        process.exit(2);
      }
      const res = evaluateQualityGate(JSON.parse(readFileSync(evPath, 'utf8')));
      if (asJson) console.log(JSON.stringify(res, null, 2));
      else {
        console.log('Quality threshold check (self-reported): ' + (res.eligible ? 'MEETS THRESHOLDS' : 'REJECTED'));
        console.log('  Note: ' + res.note);
        for (const f of res.failed_criteria) console.log('  - ' + f);
      }
      process.exit(res.eligible ? 0 : 1);
    } else if (cmd === 'promote') {
      const evPath = getFlag(args, '--evidence');
      if (!evPath || !existsSync(evPath)) {
        console.error('promote requires --evidence <evidence.json>');
        process.exit(2);
      }
      const res = promoteLocalExample({
        slug: getFlag(args, '--slug'),
        surface: getFlag(args, '--surface', 'dashboard'),
        domain: getFlag(args, '--domain', ''),
        polarity: getFlag(args, '--polarity', 'dark'),
        archetype: getFlag(args, '--archetype'),
        designMdPath: getFlag(args, '--design-md'),
        screenshotPath: getFlag(args, '--screenshot', ''),
        sourceRef: getFlag(args, '--source-ref', 'recast-run'),
        evidence: JSON.parse(readFileSync(evPath, 'utf8')),
        vaultRoot: getFlag(args, '--vault-root', join(homedir(), '.agents', 'vaults', 'recast')),
        optIn: args.includes('--opt-in'),
      });
      if (asJson) console.log(JSON.stringify(res, null, 2));
      else console.log(res.ok ? res.mode.toUpperCase() + ': ' + res.target_dir + ' (written=' + res.written + ', uploaded=false)' : 'BLOCKED: ' + res.error);
      process.exit(res.ok ? 0 : 1);
    } else if (cmd === 'export-contribution') {
      const evPath = getFlag(args, '--evidence');
      if (!evPath || !existsSync(evPath)) {
        console.error('export-contribution requires --evidence <evidence.json>');
        process.exit(2);
      }
      const res = exportPublicContribution({
        slug: getFlag(args, '--slug'),
        surface: getFlag(args, '--surface', 'dashboard'),
        domain: getFlag(args, '--domain', ''),
        polarity: getFlag(args, '--polarity', 'dark'),
        archetype: getFlag(args, '--archetype'),
        designMdPath: getFlag(args, '--design-md'),
        evidence: JSON.parse(readFileSync(evPath, 'utf8')),
        license: getFlag(args, '--license'),
        outDir: getFlag(args, '--out-dir', '.'),
        confirm: args.includes('--confirm'),
      });
      if (asJson) console.log(JSON.stringify(res, null, 2));
      else console.log(res.ok ? res.mode.toUpperCase() + ': ' + res.bundle_path + ' (written=' + res.written + ', uploaded=false)' : 'BLOCKED: ' + res.error);
      process.exit(res.ok ? 0 : 1);
    } else {
      console.error('Usage: node example-vault.mjs check-privacy|check-quality|promote|export-contribution|--self-test');
      process.exit(2);
    }
  }
}
