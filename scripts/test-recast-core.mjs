#!/usr/bin/env node
// Zero-dependency test suite for Recast core behavior:
//   1. All 5 bundled script self-tests
//   2. Documentation, licensing & contract assertions (including CONSTRAINTS.md Select/pagination guards)
//   3. No-vault fallback, strict surface/polarity validation & domain token dedup
//   4. Stale/empty/non-image local catalog handling & opt-in local promotion -> reuse round-trip
//   5. Real multi-process parallel promotion concurrency (no lost catalog updates, collision safety)
//   6. Quality-gate criteria, external-upload gating & privacy/hygiene checks

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateQualityGate, scanPrivacy } from '../skills/recast/scripts/example-vault.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SCRIPTS_DIR = join(ROOT, 'skills/recast/scripts');

const runNode = (...args) =>
  execFileSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });

const spawnNode = (args, { env = process.env } = {}) =>
  new Promise((resolvePromise) => {
    const child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (code) => resolvePromise({ code, stdout, stderr }));
  });

export async function runRecastCoreTests() {
  // 1. All bundled script self-tests
  const scripts = ['dom-audit', 'slop-scan', 'vault-sync', 'visual-gate', 'example-vault'];
  for (const script of scripts) {
    const out = runNode(join(SCRIPTS_DIR, `${script}.mjs`), '--self-test').trim();
    console.log(`[self-test ${script}] OK (${out.split('\n').length} line(s))`);
  }

  // 2. Guidance, licensing & contract checks (preserving CONSTRAINTS.md Select/pagination guards + v8 invariants)
  const guide = (rel) => readFileSync(join(ROOT, 'skills/recast', rel), 'utf8');
  for (const file of ['SKILL.md', 'references/audit-and-direction.md']) {
    assert.match(guide(file), /2\. Reuse accessible house controls -> 3\. Native platform/);
  }
  assert.match(guide('SKILL.md'), /discover existing project Select.*shared UI exports and live callers/i);
  assert.match(guide('SKILL.md'), /no blanket ban, no new dependency/i);
  assert.match(guide('SKILL.md'), /One-Screen Pilot/i);
  assert.match(guide('SKILL.md'), /Design Before Code/i);
  assert.match(guide('SKILL.md'), /references\/design-before-code\.md/);
  assert.match(guide('SKILL.md'), /\.recast\/mockups\//);
  assert.match(guide('SKILL.md'), /anti-drift/i);
  assert.match(guide('SKILL.md'), /4-Pillar Validation/i);
  assert.match(guide('SKILL.md'), /never automatically uploaded or used to retrain models/i);
  assert.match(guide('SKILL.md'), /`LICENSE`.*`NOTICE\.md`/);

  // Recast-scoped licensing checks (must NOT overclaim MIT via a root LICENSE)
  assert.equal(existsSync(join(ROOT, 'LICENSE')), false, 'repo root LICENSE must not exist (MIT is scoped to Recast only)');
  assert.equal(existsSync(join(ROOT, 'NOTICE.md')), false, 'repo root NOTICE.md must not exist (notices are scoped to skills/recast/)');
  assert.match(guide('LICENSE'), /applies ONLY to original files authored by Raihan\s+for the `recast` skill/i);
  assert.match(guide('LICENSE'), /MIT License/);
  const noticeDoc = guide('NOTICE.md');
  assert.match(noticeDoc, /heydamir\/unslop/);
  assert.match(noticeDoc, /CC-BY-4\.0/);
  assert.match(noticeDoc, /LICENSES\/Apache-2\.0\.txt/);
  assert.match(noticeDoc, /Copyright 2025 Paul Bakaus/);
  assert.match(noticeDoc, /Copyright \(c\) 2026 Emil Kowalski/);
  assert.match(noticeDoc, /Copyright \(c\) 2026 Damola Akinleye/);
  assert.match(noticeDoc, /skills\/ask-raihan\//);
  assert.match(guide('LICENSES/Apache-2.0.txt'), /Apache License\s+Version 2\.0, January 2004/);

  // Coherence check: zero dangling references to held-back Stitch-derived files across active docs/scripts
  for (const rel of [
    'README.md',
    'skills/ask-raihan/SKILL.md',
    'skills/recast/SKILL.md',
    'skills/recast/references/audit-and-direction.md',
    'skills/recast/references/design-before-code.md',
    'skills/recast/references/senior-craft-recipes.md',
    'skills/recast/references/stateful-qa-critic.md',
    'skills/recast/references/reference-vault.md',
    'skills/recast/scripts/vault-sync.mjs',
  ]) {
    const txt = readFileSync(join(ROOT, rel), 'utf8');
    assert.doesNotMatch(txt, /public-design-recipes\.md|public-recipes\.mjs|STANDARD_FALLBACK_DIRECTIONS/, `dangling held-back ref in ${rel}`);
  }

  assert.match(guide('references/audit-and-direction.md'), /Trace Select imports through UI exports, wrappers and a working caller/);
  const interview = guide('references/audit-and-direction.md');
  assert.match(interview, /one decision at a time/i);
  assert.match(interview, /benefit and drawback for each/i);
  assert.match(interview, /no fixed question count/i);
  assert.doesNotMatch(interview, /Ask ONLY 3/i);

  const dbc = guide('references/design-before-code.md');
  assert.match(dbc, /\.recast\/mockups\//);
  assert.match(dbc, /git rev-parse --git-path info\/exclude/);
  assert.match(dbc, /tokens\.css/);
  assert.match(dbc, /shared\.css/);
  assert.match(dbc, /motion\.js/);
  assert.match(dbc, /Zero CDN/i);
  assert.match(dbc, /defer/);
  assert.match(dbc, /sanitized realistic placeholder/i);
  assert.match(dbc, /dom-audit\.mjs/);
  assert.match(dbc, /<= 6/);
  assert.match(dbc, /> 6/);
  assert.match(dbc, /_approved\//);

  const recipes = guide('references/senior-craft-recipes.md');
  assert.match(recipes, /Discover and prefer the existing accessible design-system Select[^]*If absent or unsuitable.*native `<select>` fallback \(no blanket ban, new dependency, or custom listbox\)/);
  assert.match(recipes, /project Select for Rows when suitable, with the native fallback/);
  assert.match(recipes, /Widening a trigger only fixes spacing, not dark-OS popup contrast in a light app/);
  assert.match(recipes, /never strip required confirmation or fake optimistic success/i);

  const qa = guide('references/stateful-qa-critic.md');
  assert.match(qa, /page-size-option-contrast/);
  assert.match(qa, /light and dark app themes against both OS appearances, especially a light app on a dark OS/);
  assert.match(qa, /Native OS menus can be absent from DOM and page captures/);
  assert.match(qa, /4-Pillar Validation/i);
  assert.match(qa, /anti-drift fidelity/i);

  const vaultDoc = guide('references/reference-vault.md');
  assert.match(vaultDoc, /Zero automatic upload, zero telemetry, zero model retraining/i);
  assert.match(vaultDoc, /Mandatory Human & Automated Screening/i);
  assert.match(vaultDoc, /pre-screens only/i);
  console.log('[guidance, licensing & coherence] OK');

  // 3. No-vault fallback & strict reference input validation via CLI
  const work = mkdtempSync(join(tmpdir(), 'recast-core-suite-'));
  try {
    const emptyVault = join(work, 'empty-vault');
    mkdirSync(emptyVault, { recursive: true });

    const noVaultDash = JSON.parse(runNode(
      join(SCRIPTS_DIR, 'vault-sync.mjs'),
      '--recommend', 'dashboard', '--vault-root', emptyVault, '--json',
    ));
    assert.equal(noVaultDash.fallback_used, true);
    assert.equal(noVaultDash.selection_mode, 'no-local-vault');
    assert.equal(noVaultDash.matches.length, 0);
    assert.equal(noVaultDash.fallback_guide, 'references/audit-and-direction.md');

    const repeatedDomain = JSON.parse(runNode(
      join(SCRIPTS_DIR, 'vault-sync.mjs'),
      '--recommend', 'saas', '--polarity', 'light', '--domain', 'fintech fintech fintech fintech', '--no-vault', '--json',
    ));
    assert.equal(repeatedDomain.fallback_used, true);
    assert.deepEqual(repeatedDomain.domain_tokens, ['fintech']);

    const badSurfaceProc = await spawnNode([join(SCRIPTS_DIR, 'vault-sync.mjs'), '--recommend', 'vr-headset', '--no-vault', '--json']);
    assert.equal(badSurfaceProc.code, 2);
    assert.equal(JSON.parse(badSurfaceProc.stdout).valid_input, false);

    const badPolarityProc = await spawnNode([join(SCRIPTS_DIR, 'vault-sync.mjs'), '--recommend', 'dashboard', '--polarity', 'neon', '--no-vault', '--json']);
    assert.equal(badPolarityProc.code, 2);
    assert.equal(JSON.parse(badPolarityProc.stdout).valid_input, false);
    console.log('[fallback & input validation] OK');

    // 4. End-to-end Opt-In Local Promotion -> Reuse + Real Parallel Process Concurrency
    const goodEvidencePath = join(work, 'good-evidence.json');
    const badEvidencePath = join(work, 'bad-evidence.json');
    const goodEvidence = {
      dom_audit_pass: true,
      dom_issues_count: 0,
      unresolved_reviews_count: 0,
      wiring_dropped: 0,
      wave2_pileup_files: 0,
      project_checks_pass: true,
      rendered_ui_pass: true,
      flows: [{ action: 'Save', expected: 'Persist', observed: 'Saved after reload', pass: true }],
      accessibility_pass: true,
      responsive_pass: true,
      performance_pass: true,
    };
    writeFileSync(goodEvidencePath, JSON.stringify(goodEvidence));
    writeFileSync(badEvidencePath, JSON.stringify({ ...goodEvidence, wiring_dropped: 2, critic_verdict: 'fix' }));

    const designA = join(work, 'DESIGN-A.md');
    const designB = join(work, 'DESIGN-B.md');
    writeFileSync(designA, '# DESIGN.md\n- **Reference Anchor:** Soft obsidian workspace\n- **Focal Centerpiece & Signature:** Compact header + paginated telemetry workspace\n');
    writeFileSync(designB, '# DESIGN.md\n- **Reference Anchor:** Light modular workspace\n- **Focal Centerpiece & Signature:** Single focal balance card + paginated activity table\n');

    const liveVault = join(work, 'live-vault');
    // Dry-run writes nothing
    const dryRes = await spawnNode([
      join(SCRIPTS_DIR, 'example-vault.mjs'), 'promote',
      '--slug', 'alpha-hud', '--surface', 'dashboard', '--polarity', 'dark',
      '--archetype', 'Alpha Telemetry HUD', '--design-md', designA,
      '--evidence', goodEvidencePath, '--vault-root', liveVault, '--json',
    ]);
    assert.equal(dryRes.code, 0);
    assert.equal(JSON.parse(dryRes.stdout).written, false);
    assert.equal(existsSync(join(liveVault, 'catalog.md')), false);

    // Parallel promotions for TWO DISTINCT slugs against the same vaultRoot (must serialize with zero lost catalog updates!)
    const [pAlpha, pBeta] = await Promise.all([
      spawnNode([
        join(SCRIPTS_DIR, 'example-vault.mjs'), 'promote',
        '--slug', 'alpha-hud', '--surface', 'dashboard', '--polarity', 'dark',
        '--archetype', 'Alpha Telemetry HUD', '--design-md', designA,
        '--evidence', goodEvidencePath, '--vault-root', liveVault, '--opt-in', '--json',
      ]),
      spawnNode([
        join(SCRIPTS_DIR, 'example-vault.mjs'), 'promote',
        '--slug', 'beta-ledger', '--surface', 'dashboard', '--polarity', 'light',
        '--archetype', 'Beta Ledger Bento', '--design-md', designB,
        '--evidence', goodEvidencePath, '--vault-root', liveVault, '--opt-in', '--json',
      ]),
    ]);
    assert.equal(pAlpha.code, 0, `alpha failed: ${pAlpha.stdout} ${pAlpha.stderr}`);
    assert.equal(pBeta.code, 0, `beta failed: ${pBeta.stdout} ${pBeta.stderr}`);
    const catalogAfterParallel = readFileSync(join(liveVault, 'catalog.md'), 'utf8');
    assert(catalogAfterParallel.includes('`shipped/alpha-hud`'), 'lost alpha-hud catalog row under parallel promotion');
    assert(catalogAfterParallel.includes('`shipped/beta-ledger`'), 'lost beta-ledger catalog row under parallel promotion');

    // Parallel promotions for the SAME slug: exactly 1 succeeds, 1 fails closed without corrupting winner
    const [race1, race2] = await Promise.all([
      spawnNode([
        join(SCRIPTS_DIR, 'example-vault.mjs'), 'promote',
        '--slug', 'race-winner', '--surface', 'landing', '--polarity', 'dark',
        '--archetype', 'Race Winner 1', '--design-md', designA,
        '--evidence', goodEvidencePath, '--vault-root', liveVault, '--opt-in', '--json',
      ]),
      spawnNode([
        join(SCRIPTS_DIR, 'example-vault.mjs'), 'promote',
        '--slug', 'race-winner', '--surface', 'landing', '--polarity', 'dark',
        '--archetype', 'Race Winner 2', '--design-md', designB,
        '--evidence', goodEvidencePath, '--vault-root', liveVault, '--opt-in', '--json',
      ]),
    ]);
    const codes = [race1.code, race2.code].sort();
    assert.deepEqual(codes, [0, 1], 'expected exactly one winner and one conflict on same-slug race');
    assert(existsSync(join(liveVault, 'shipped', 'race-winner', 'DESIGN.md')));

    // Reuse check: vault-sync immediately surfaces promoted shipped winners by locked polarity
    const reusedDark = JSON.parse(runNode(
      join(SCRIPTS_DIR, 'vault-sync.mjs'),
      '--recommend', 'dashboard', '--polarity', 'dark', '--vault-root', liveVault, '--json',
    ));
    assert.equal(reusedDark.fallback_used, false);
    assert.equal(reusedDark.selection_mode, 'local-vault');
    assert.equal(reusedDark.matches[0].tier, 'shipped');
    assert.equal(reusedDark.matches[0].pack, 'shipped/alpha-hud');
    assert(reusedDark.matches.every((m) => m.pack !== 'shipped/beta-ledger'), 'dark lock leaked light shipped winner');
    assert.equal(reusedDark.fallback_guide, 'references/audit-and-direction.md');

    // Quality gate failure via CLI
    const badQualProc = await spawnNode([
      join(SCRIPTS_DIR, 'example-vault.mjs'), 'promote',
      '--slug', 'rejected-run', '--surface', 'dashboard', '--polarity', 'dark',
      '--archetype', 'Rejected', '--design-md', designA,
      '--evidence', badEvidencePath, '--vault-root', liveVault, '--opt-in', '--json',
    ]);
    assert.equal(badQualProc.code, 1);
    assert.equal(existsSync(join(liveVault, 'shipped', 'rejected-run')), false);

    // External transmission fail-closed gates (even with an API key present in env!)
    const fakeKeyEnv = { ...process.env, TYPESAFE_API_KEY: 'test-dummy-key-never-sent', RECAST_ALLOW_EXTERNAL_VISION: '' };
    const dummyImg = join(work, 'sample-light.png');
    writeFileSync(dummyImg, 'not-uploaded');
    const vgGated = await spawnNode(
      [join(SCRIPTS_DIR, 'visual-gate.mjs'), 'triage', dummyImg],
      { env: fakeKeyEnv },
    );
    assert.equal(vgGated.code, 0);
    const vgOut = JSON.parse(vgGated.stdout);
    assert.equal(vgOut.mode, 'native');
    assert.equal(vgOut.external_upload_gated, true);

    const stitchDir = join(work, 'gated-stitch');
    mkdirSync(join(stitchDir, 'demo_pack'), { recursive: true });
    writeFileSync(join(stitchDir, 'demo_pack', 'screen.png'), 'not-uploaded');
    const vsGated = await spawnNode(
      [join(SCRIPTS_DIR, 'vault-sync.mjs'), stitchDir, '--jev'],
      { env: fakeKeyEnv },
    );
    assert.equal(vsGated.code, 2, 'vault-sync --jev must fail closed without --allow-external-upload');
    assert.match(vsGated.stderr, /BLOCKED:.*--allow-external-upload/);
    console.log('[external upload gating] OK');

    // Quality criteria unit coverage
    for (const [field, badVal] of [
      ['dom_audit_pass', false],
      ['dom_issues_count', 1],
      ['unresolved_reviews_count', 1],
      ['wiring_dropped', 1],
      ['wave2_pileup_files', 1],
      ['visual_gate_verdict', 'FAIL_DEFECT'],
      ['critic_verdict', 'fix'],
      ['project_checks_pass', false],
      ['rendered_ui_pass', false],
      ['flows', []],
      ['accessibility_pass', false],
      ['responsive_pass', false],
      ['performance_pass', false],
    ]) {
      const q = evaluateQualityGate({ ...goodEvidence, [field]: badVal });
      assert.equal(q.eligible, false, `quality gate should reject ${field}=${badVal}`);
    }
    console.log('[promotion, concurrency, reuse & quality] OK');

    // 5. Public repo hygiene check: public-facing docs and notices contain zero secrets, PII, local paths, or raw stitch_* IDs
    const publicFilesToAudit = [
      'README.md',
      'skills/recast/LICENSE',
      'skills/recast/NOTICE.md',
      'skills/recast/SKILL.md',
      'skills/recast/references/audit-and-direction.md',
      'skills/recast/references/design-before-code.md',
      'skills/recast/references/senior-craft-recipes.md',
      'skills/recast/references/stateful-qa-critic.md',
    ];
    for (const rel of publicFilesToAudit) {
      const content = readFileSync(join(ROOT, rel), 'utf8');
      const res = scanPrivacy(content, { strictPublic: true, sourcePath: rel });
      assert.equal(res.ok, true, `Public repo privacy/hygiene failed on ${rel}: ${JSON.stringify(res.blocking)}`);
    }
    console.log(`[public repo hygiene] OK (${publicFilesToAudit.length} files clean)`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  await runRecastCoreTests();
  console.log('test-recast-core PASSED');
}
