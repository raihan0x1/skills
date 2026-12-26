#!/usr/bin/env node
// Zero-dependency test suite for Recast core behavior:
//   1. All 3 bundled script self-tests (dom-audit, slop-scan, privacy-gate)
//   2. Documentation, licensing & contract assertions (including CONSTRAINTS.md Select/pagination + first-principles invariants)
//   3. Cross-file slop-scan undefined CSS custom property detection
//   4. Privacy & quality-gate CLI + unit coverage
//   5. Strict public repo hygiene check across all Recast docs

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateQualityGate, scanPrivacy } from '../skills/recast/scripts/privacy-gate.mjs';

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
  const scripts = ['dom-audit', 'slop-scan', 'privacy-gate'];
  for (const script of scripts) {
    const out = runNode(join(SCRIPTS_DIR, `${script}.mjs`), '--self-test').trim();
    console.log(`[self-test ${script}] OK (${out.split('\n').length} line(s))`);
  }

  // 2. Guidance, licensing & contract checks (preserving CONSTRAINTS.md Select/pagination guards + first-principles invariants)
  const guide = (rel) => readFileSync(join(ROOT, 'skills/recast', rel), 'utf8');
  for (const file of ['SKILL.md', 'references/audit-and-direction.md']) {
    assert.match(guide(file), /2\. Reuse accessible house controls -> 3\. Native platform/);
  }
  assert.match(guide('SKILL.md'), /discover existing project Select.*shared UI exports and live callers/i);
  assert.match(guide('SKILL.md'), /no blanket ban, no new dependency/i);
  assert.match(guide('SKILL.md'), /One-Screen Pilot/i);
  assert.match(guide('SKILL.md'), /Design Before Code/i);
  assert.match(guide('SKILL.md'), /references\/creative-synthesis\.md/);
  assert.match(guide('SKILL.md'), /references\/design-before-code\.md/);
  assert.match(guide('SKILL.md'), /\.recast\/mockups\//);
  assert.match(guide('SKILL.md'), /anti-drift/i);
  assert.match(guide('SKILL.md'), /4-Pillar Validation/i);
  assert.match(guide('SKILL.md'), /privacy-gate\.mjs check-quality/);
  assert.match(guide('SKILL.md'), /never automatically uploaded or used to retrain models/i);
  assert.match(guide('SKILL.md'), /`LICENSE`.*`NOTICE\.md`/);

  // Deprecated vault files must stay deleted
  for (const removed of [
    'skills/recast/references/reference-vault.md',
    'skills/recast/scripts/vault-sync.mjs',
    'skills/recast/scripts/example-vault.mjs',
  ]) {
    assert.equal(existsSync(join(ROOT, removed)), false, `deprecated vault file should be removed: ${removed}`);
  }

  // Recast-scoped licensing checks (must NOT overclaim MIT via a root LICENSE)
  assert.equal(existsSync(join(ROOT, 'LICENSE')), false, 'repo root LICENSE must not exist (MIT is scoped to Recast only)');
  assert.equal(existsSync(join(ROOT, 'NOTICE.md')), false, 'repo root NOTICE.md must not exist (notices are scoped to skills/recast/)');
  assert.match(guide('LICENSE'), /applies ONLY to original files authored by Raihan\s+for the `recast` skill/i);
  assert.match(guide('LICENSE'), /MIT License/);
  const noticeDoc = guide('NOTICE.md');
  assert.match(noticeDoc, /creative-synthesis/);
  assert.match(noticeDoc, /heydamir\/unslop/);
  assert.match(noticeDoc, /CC-BY-4\.0/);
  assert.match(noticeDoc, /LICENSES\/Apache-2\.0\.txt/);
  assert.match(noticeDoc, /Copyright 2025 Paul Bakaus/);
  assert.match(noticeDoc, /Copyright \(c\) 2026 Emil Kowalski/);
  assert.match(noticeDoc, /Copyright \(c\) 2026 Damola Akinleye/);
  assert.match(noticeDoc, /skills\/ask-hanster\//);
  assert.match(guide('LICENSES/Apache-2\.0.txt'), /Apache License\s+Version 2\.0, January 2004/);

  // Coherence check: zero dangling references to removed vault or held-back files across active docs
  const activeDocs = [
    'README.md',
    'skills/ask-hanster/SKILL.md',
    'skills/ask-hanster/references/suite-map.md',
    'skills/setup-hanster/SKILL.md',
    'skills/recast/SKILL.md',
    'skills/recast/NOTICE.md',
    'skills/recast/references/audit-and-direction.md',
    'skills/recast/references/creative-synthesis.md',
    'skills/recast/references/design-before-code.md',
    'skills/recast/references/persuade-pages.md',
    'skills/recast/references/senior-craft-recipes.md',
    'skills/recast/references/stateful-qa-critic.md',
  ];
  for (const rel of activeDocs) {
    const txt = readFileSync(join(ROOT, rel), 'utf8');
    assert.doesNotMatch(
      txt,
      /public-design-recipes\.md|public-recipes\.mjs|STANDARD_FALLBACK_DIRECTIONS|reference-vault\.md|vault-sync\.mjs|example-vault\.mjs/,
      `dangling removed ref in ${rel}`,
    );
  }

  const auditDoc = guide('references/audit-and-direction.md');
  assert.match(auditDoc, /Trace Select imports through UI exports, wrappers and a working caller/);
  assert.match(auditDoc, /one decision at a time/i);
  assert.match(auditDoc, /benefit and drawback for each/i);
  assert.match(auditDoc, /no fixed question count/i);
  assert.match(auditDoc, /Mandatory Live Browser Inspection/i);
  assert.match(auditDoc, /Role-Split Multi-Reference Synthesis/i);
  assert.doesNotMatch(auditDoc, /Ask ONLY 3/i);

  const synthDoc = guide('references/creative-synthesis.md');
  assert.match(synthDoc, /Originality First \(No Silent Sibling-Repo Borrowing\)/);
  assert.match(synthDoc, /Medium Honesty/);
  assert.match(synthDoc, /Generic AI Template.*Kill List/i);
  assert.match(synthDoc, /### Vector-Only Hosts[^]*silhouette[^]*one light direction[^]*own shape or group[^]*idle, working, done, asking, and error[^]*Turn motion off[^]*never cover it/);
  assert.match(synthDoc, /Three Legitimate Visual Paths/i);
  assert.match(synthDoc, /color-mix\(in oklab,/);
  assert.match(synthDoc, /Dark-Mode Optical Weight Law/i);
  assert.match(synthDoc, /Six Asymmetric Structural Archetypes/i);
  assert.match(synthDoc, /container-type: inline-size/);
  assert.match(synthDoc, /Canvas 2D/);
  assert.match(synthDoc, /startViewTransition/);
  assert.match(synthDoc, /animation-timeline: view\(\)/);
  assert.match(synthDoc, /Mandatory Render -> Vision Self-Critique Gate/);

  const dbc = guide('references/design-before-code.md');
  assert.match(dbc, /\.recast\/mockups\//);
  assert.match(dbc, /git rev-parse --git-path info\/exclude/);
  assert.match(dbc, /fonts\//);
  assert.match(dbc, /\.woff2/);
  assert.match(dbc, /document\.fonts/);
  assert.match(dbc, /Full `r01` Ready Gate/);
  assert.match(dbc, /\*\*Validator:\*\*[^]*\*\*Limits:\*\*[^]*\*\*Preview pane:\*\*/);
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
  assert.match(recipes, /Tailwind v4 centering trap/i);
  assert.match(recipes, /\[role="switch"\]/);

  const qa = guide('references/stateful-qa-critic.md');
  assert.match(qa, /page-size-option-contrast/);
  assert.match(qa, /low-contrast-text/);
  assert.match(qa, /unloaded-webfonts/);
  assert.match(qa, /stuck-hidden-reveal/);
  assert.match(qa, /svg-system-font-hero/);
  assert.match(qa, /unloaded-css-image/);
  assert.match(qa, /data-must-see/);
  assert.match(qa, /privacy-gate\.mjs check-quality/);
  assert.match(qa, /light and dark app themes against both OS appearances, especially a light app on a dark OS/);
  assert.match(qa, /Native OS menus can be absent from DOM and page captures/);
  assert.match(qa, /4-Pillar Validation/i);
  assert.match(qa, /anti-drift fidelity/i);
  // Shipped examples: reachable from the skill, credited, and offline
  assert.match(guide('SKILL.md'), /references\/persuade-pages\.md/);
  assert.match(guide('references/persuade-pages.md'), /examples\/tuk\.html/);
  for (const file of ['SKILL.md', 'references/persuade-pages.md', 'references/stateful-qa-critic.md']) assert.match(guide(file), /scripts\/page-check\.mjs/);
  const examples = join(ROOT, 'skills/recast/examples');
  const credited = noticeDoc.match(/examples\/\{([^}]+)\}\.html/)[1].split(',').sort();
  assert.deepEqual(readdirSync(examples).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort(), credited, 'NOTICE.md must list every example');
  for (const name of credited) {
    const html = guide(`examples/${name}.html`);
    assert.doesNotMatch(html, /(?:src|href)\s*=\s*["']?(?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\/|@import/i, `${name}.html must work offline`);
    for (const [, font] of html.matchAll(/url\(["']?(fonts\/[^"')]+)/g)) assert.ok(existsSync(join(examples, font)), `${name}.html: missing ${font}`);
  }
  for (const font of readdirSync(join(examples, 'fonts')).filter((f) => f.startsWith('OFL-'))) assert.ok(noticeDoc.includes(font), `NOTICE.md must credit ${font}`);
  console.log('[guidance, licensing & coherence] OK');

  // 3. Cross-file slop-scan undefined CSS custom property test + privacy-gate CLI test
  const work = mkdtempSync(join(tmpdir(), 'recast-core-suite-'));
  try {
    const uiDir = join(work, 'ui');
    mkdirSync(uiDir, { recursive: true });
    writeFileSync(join(uiDir, 'tokens.css'), ':root { --bg: #111; --ink: #eee; }\n');
    writeFileSync(join(uiDir, 'card.css'), '.card { background: var(--bg); color: var(--ink); border: 1px solid var(--border-subtle); gap: var(--opt, 8px); }\n');
    const oneFile = JSON.parse(runNode(join(SCRIPTS_DIR, 'slop-scan.mjs'), join(uiDir, 'card.css'), '--json'));
    assert.equal(oneFile.ui_file_count, 1, 'slop-scan must accept one file and leave its neighbours alone');
    const scanOut = JSON.parse(runNode(join(SCRIPTS_DIR, 'slop-scan.mjs'), uiDir, '--json'));
    assert.deepEqual(scanOut.undefined_css_vars, ['--border-subtle']);
    assert.equal(scanOut.frontend_ux_lint_counts['undefined-css-var'], 1);
    assert.equal(scanOut.design_md_present, false, 'design_md_present should be false when no DESIGN.md exists');

    // Monorepo docs/DESIGN.md discovery at ../docs/DESIGN.md and ../../docs/DESIGN.md
    const monoRoot = join(work, 'mono');
    const monoUi = join(monoRoot, 'apps/web');
    const monoSrc = join(monoUi, 'src');
    mkdirSync(join(monoRoot, 'docs'), { recursive: true });
    mkdirSync(monoSrc, { recursive: true });
    writeFileSync(join(monoRoot, 'docs/DESIGN.md'), '# Design System\n');
    writeFileSync(join(monoSrc, 'App.tsx'), 'export function App() { return <div className="h-28 w-28 animate-pulse rounded-full" />; }\n');
    const scanMonoOneUp = JSON.parse(runNode(join(SCRIPTS_DIR, 'slop-scan.mjs'), join(monoRoot, 'apps'), '--json'));
    assert.equal(scanMonoOneUp.design_md_present, true, 'slop-scan must detect ../docs/DESIGN.md');
    const scanMonoTwoUp = JSON.parse(runNode(join(SCRIPTS_DIR, 'slop-scan.mjs'), monoUi, '--json'));
    assert.equal(scanMonoTwoUp.design_md_present, true, 'slop-scan must detect ../../docs/DESIGN.md');
    assert.equal(scanMonoTwoUp.slop_counts['pulsing-dot'] ?? 0, 0, 'large 112px skeleton circle must not trigger pulsing-dot');

    // Palette objects written to inline variables: excuse matching keys only, and list what was excused
    const jsDir = join(work, 'js-ui');
    mkdirSync(jsDir, { recursive: true });
    const scanJs = (setter) => {
      writeFileSync(join(jsDir, 'palette.js'), `const palette = { ink: '#111', 'on-user': '#fff' };\nconst st = document.body.style;\n${setter}\n`);
      writeFileSync(join(jsDir, 'index.html'), '<style>:root{--gap:8px} p{color:var(--ink);background:var(--on-user);gap:var(--gap);border-color:var(--typo);outline-color:var(--color)}</style><p>Hi</p>');
      const out = JSON.parse(runNode(join(SCRIPTS_DIR, 'slop-scan.mjs'), jsDir, '--json'));
      return [out.undefined_css_vars, out.js_palette_css_vars];
    };
    for (const setter of [
      "for (const [k, v] of Object.entries(palette)) st.setProperty('--' + k, v)",
      'for (const [k, v] of Object.entries(palette)) st.setProperty(`--${k}`, v)',
      'const inline = Object.fromEntries(Object.entries(palette).map(([k, v]) => [`--${k}`, v]))',
      "st.cssText = Object.entries(palette).map(([k, v]) => `--${k}:${v}`).join(';')",
    ]) {
      assert.deepEqual(scanJs(setter), [['--color', '--typo'], ['--ink', '--on-user']], setter);
    }
    for (const setter of [
      '// nothing writes the palette',
      "for (const [k, v] of Object.entries(palette)) st.setProperty('--theme-' + k, v)",
      "for (const k in palette) st.setProperty('color', `var(--${k})`)",
    ]) {
      assert.deepEqual(scanJs(setter), [['--color', '--ink', '--on-user', '--typo'], []], setter);
    }
    assert.deepEqual(scanJs('st.setProperty(`--typo`, "red")')[0], ['--color', '--ink', '--on-user']);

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

    const passProc = await spawnNode([join(SCRIPTS_DIR, 'privacy-gate.mjs'), 'check-quality', '--evidence', goodEvidencePath, '--json']);
    assert.equal(passProc.code, 0);
    assert.equal(JSON.parse(passProc.stdout).verdict, 'PASS');

    const failProc = await spawnNode([join(SCRIPTS_DIR, 'privacy-gate.mjs'), 'check-quality', '--evidence', badEvidencePath, '--json']);
    assert.equal(failProc.code, 1);
    assert.equal(JSON.parse(failProc.stdout).verdict, 'FAIL');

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
    console.log('[css-var scan & quality-gate CLI] OK');

    // 4. Public repo hygiene check: public-facing docs and notices contain zero secrets, PII, local paths, or raw stitch_* IDs
    const publicFilesToAudit = [
      'README.md',
      'skills/recast/LICENSE',
      'skills/recast/NOTICE.md',
      'skills/recast/SKILL.md',
      'skills/recast/references/audit-and-direction.md',
      'skills/recast/references/creative-synthesis.md',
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
