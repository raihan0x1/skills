#!/usr/bin/env node
// Zero-dep dual-path Visual Transformation, Defect & Anti-Slop Gate for `recast` v5.
// Uses only node:fs, node:path, and built-in fetch (zero child_process, zero secret scraping).
//
// Balanced Dual Mandate:
//   1. Never pass defects, regressions, duplicate filler, or Wave-2 AI slop pile-ups.
//   2. On `redesign` ("WAAH") depth, also reject timid same-skeleton tweaks (`FAIL_TOO_TIMID`)
//      so the builder delivers unmistakable flagship-level visual transformation WITHOUT filler.
//   3. On `polish` depth, subtle craft upgrades pass cleanly without forcing layout churn.
//
// Path A: When `--allow-external-upload` (or RECAST_ALLOW_EXTERNAL_VISION=1) AND
//         RECAST_VISION_API_KEY or TYPESAFE_API_KEY are set, queries TypeSafe System One
//         (`jev-latest`) at https://api.typesafe.ai/v1/systemone with base64 screenshots +
//         filenames. NEVER pass private vault or confidential project captures externally.
// Path B: When no key is set or external upload is not explicitly opted in (`--local-only`
//         or default without opt-in), exits 0 cleanly with `{ "mode": "native" }`.
//
// Usage:
//   node visual-gate.mjs triage <img1.png> [img2.png ...] [--allow-external-upload] [--local-only]
//   node visual-gate.mjs compare --depth <redesign|polish|custom> --pair <before.png>:<after.png> [...] [--allow-polarity-swap] [--allow-external-upload] [--local-only]
//   node visual-gate.mjs --self-test

import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';

const API_URL = 'https://api.typesafe.ai/v1/systemone';
const DEFAULT_MODEL = 'jev-latest';

function getFormat(filePath) {
  const ext = extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'jpg';
  if (ext === '.webp') return 'webp';
  return 'png';
}

function readImageAsset(filePath) {
  return {
    type: 'image',
    format: getFormat(filePath),
    data_base64: readFileSync(filePath).toString('base64'),
  };
}

async function queryDecisionModel(apiKey, model, payload) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'TypeSafe-Danger-Zone-Images': 'true',
    },
    body: JSON.stringify({ model, ...payload }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Decision model HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.answers || data.results || data;
}

export function detectPolarityHint(filePath) {
  const stem = basename(filePath, extname(filePath)).toLowerCase();
  const hasDark = /(?:^|[-_.\s])dark(?:[-_.\s]|$)/.test(stem);
  const hasLight = /(?:^|[-_.\s])light(?:[-_.\s]|$)/.test(stem);
  if (hasDark && !hasLight) return 'dark';
  if (hasLight && !hasDark) return 'light';
  return null;
}

export function validatePairs(pairs, { allowPolaritySwap = false } = {}) {
  if (allowPolaritySwap) return;
  for (const { before, after } of pairs) {
    const beforePol = detectPolarityHint(before);
    const afterPol = detectPolarityHint(after);
    if (beforePol && afterPol && beforePol !== afterPol) {
      throw new Error(
        `POLARITY MISMATCH: "${basename(before)}" (${beforePol}) paired with "${basename(after)}" (${afterPol}). ` +
        `Compare same-polarity screenshots (light:light and dark:dark) so the gate judges craft rather than a theme flip, or pass --allow-polarity-swap when intentional.`
      );
    }
  }
}

export function computeCompareVerdict(results, depth = 'redesign') {
  if (!results.length) {
    return {
      verdict: 'PASS_DEFECT_GATE',
      reasons: [],
      note: 'Confirm all-route DOM probes and blind Senior Critic per Phase 4.',
    };
  }
  const reasons = [];
  let defectCount = 0;
  let slopOrFillerCount = 0;
  let timidCount = 0;

  // Normalize legacy depth aliases cleanly
  const isBold = depth === 'redesign' || depth === 'restyle' || depth === 'full' || depth === 'custom';

  for (const r of results) {
    const lift = r.craft_lift?.choice;
    const defect = r.visual_defect?.noul ?? 0;
    const regression = r.regression?.noul ?? 0;
    const filler = r.duplicate_filler?.noul ?? 0;
    const wave2 = r.wave2_slop_pileup?.noul ?? 0;

    if (lift === 'worse' || defect >= 0.65 || regression >= 0.60) {
      defectCount++;
      reasons.push(`${r.label}: defect/regression (lift=${lift}, defect=${defect.toFixed(2)}, regression=${regression.toFixed(2)})`);
    }
    if (filler >= 0.60 || wave2 >= 0.60) {
      slopOrFillerCount++;
      reasons.push(`${r.label}: Wave-2 slop or duplicate filler (filler=${filler.toFixed(2)}, wave2_slop=${wave2.toFixed(2)})`);
    }
    if (isBold && (lift === 'virtually_identical' || lift === 'subtle_polish')) {
      timidCount++;
      reasons.push(`${r.label}: too timid for ${depth} (lift=${lift}) -- push layout, focal centerpiece, typography, and visual identity harder without adding filler`);
    }
  }

  if (defectCount > 0) return { verdict: 'FAIL_DEFECT', reasons };
  if (slopOrFillerCount > 0) return { verdict: 'FAIL_SLOP_OR_FILLER', reasons };
  if (isBold && timidCount > results.length / 2) {
    return { verdict: 'FAIL_TOO_TIMID', reasons };
  }
  return {
    verdict: 'PASS_DEFECT_GATE',
    reasons: [],
    note: 'Visual transformation and defect/anti-slop checks cleared. Confirm all-route DOM audit and blind Critic per Phase 4.',
  };
}

async function runTriage(apiKey, model, paths) {
  const results = await Promise.all(paths.map(async (p) => {
    const ans = await queryDecisionModel(apiKey, model, {
      assets: { img: readImageAsset(p) },
      state: { screen: basename(p), screenshot: 'img' },
      questions: {
        slop_level: {
          type: 'choice',
          instructions: 'Classify visual design state of screenshot.',
          criteria: {
            heavy: 'Heavy AI slop: purple gradients, glows, emojis, or broken layout.',
            light: 'Usable UI with slop tells (generic icons, uneven spacing, weak contrast).',
            clean_flat: 'Clean but flat, monotone, or boxy without memorable flagship identity.',
            crafted: 'Flagship craft: bold hierarchy, coherent palette, crisp type, memorable focal point, zero clutter.',
          },
        },
        wave2_slop_pileup: {
          type: 'noul',
          instructions: 'Are >=3 AI template tells piled up (left border stripes, 3 identical arrow cards, middle-dot chains, pulsing dots, eyebrow pills)?',
        },
        repetitive_icons: {
          type: 'noul',
          instructions: 'Does screenshot repeat identical icons across rows or tinted icon tiles?',
        },
        overflow_or_clip: {
          type: 'noul',
          instructions: 'Is any text, table, card, modal, or button visibly clipped or overflowing?',
        },
      },
    });
    return { file: p, label: basename(p), ...ans };
  }));
  return { mode: 'decision-model', model, command: 'triage', results };
}

async function runCompare(apiKey, model, pairs, depth) {
  const results = await Promise.all(pairs.map(async ({ before, after, label }) => {
    const ans = await queryDecisionModel(apiKey, model, {
      assets: { before: readImageAsset(before), after: readImageAsset(after) },
      state: { screen: label, before_screenshot: 'before', after_screenshot: 'after' },
      questions: {
        craft_lift: {
          type: 'choice',
          instructions: 'Compare before vs after on visual identity, layout composition, typography scale, focal centerpiece, and flagship polish (do NOT reward duplicate filler boxes).',
          criteria: {
            flagship_redesign: 'Unmistakable wow-factor upgrade: elevated composition, stronger visual identity, dramatic typography/hierarchy, looks like a flagship product (Linear/Stripe/Vercel/Mercury tier).',
            subtle_polish: 'Same skeleton and visual feel with only minor spacing, icon, or border tweaks.',
            virtually_identical: 'Hard to tell apart at a glance.',
            worse: 'Visual regression, noisier chrome, or broken layout.',
          },
        },
        visual_defect: {
          type: 'noul',
          instructions: 'Are there clipped elements, misaligned table columns/buttons, overflow, skeletons, or unreadable low-contrast text in after_screenshot?',
        },
        regression: {
          type: 'noul',
          instructions: 'Did after_screenshot worsen scannability or push primary table/workspace further down?',
        },
        duplicate_filler: {
          type: 'noul',
          instructions: 'Did after_screenshot add redundant filler (duplicate nav card next to sidebar, redundant KPI strip, or 3 generic arrow cards)?',
        },
        wave2_slop_pileup: {
          type: 'noul',
          instructions: 'Does after_screenshot pile up >=3 AI tells (colored left stripe, 3 identical arrow cards, pulsing dots, middle-dot chains, repetitive row icons)?',
        },
      },
    });
    return { label, before, after, ...ans };
  }));
  const summary = computeCompareVerdict(results, depth);
  return { mode: 'decision-model', model, command: 'compare', depth, ...summary, results };
}

function selfTest() {
  const defect = computeCompareVerdict([
    { label: 'a', craft_lift: { choice: 'flagship_redesign' }, visual_defect: { noul: 0.72 }, regression: { noul: 0.1 }, duplicate_filler: { noul: 0.1 }, wave2_slop_pileup: { noul: 0.1 } },
  ], 'redesign');
  if (defect.verdict !== 'FAIL_DEFECT') throw new Error(`Expected FAIL_DEFECT, got ${defect.verdict}`);

  const regression = computeCompareVerdict([
    { label: 'a', craft_lift: { choice: 'flagship_redesign' }, visual_defect: { noul: 0.1 }, regression: { noul: 0.68 }, duplicate_filler: { noul: 0.1 }, wave2_slop_pileup: { noul: 0.1 } },
  ], 'redesign');
  if (regression.verdict !== 'FAIL_DEFECT') throw new Error(`Expected FAIL_DEFECT on regression, got ${regression.verdict}`);

  const filler = computeCompareVerdict([
    { label: 'a', craft_lift: { choice: 'flagship_redesign' }, visual_defect: { noul: 0.1 }, regression: { noul: 0.2 }, duplicate_filler: { noul: 0.78 }, wave2_slop_pileup: { noul: 0.3 } },
  ], 'redesign');
  if (filler.verdict !== 'FAIL_SLOP_OR_FILLER') throw new Error(`Expected FAIL_SLOP_OR_FILLER, got ${filler.verdict}`);

  const wave2 = computeCompareVerdict([
    { label: 'a', craft_lift: { choice: 'flagship_redesign' }, visual_defect: { noul: 0.1 }, regression: { noul: 0.1 }, duplicate_filler: { noul: 0.2 }, wave2_slop_pileup: { noul: 0.81 } },
  ], 'redesign');
  if (wave2.verdict !== 'FAIL_SLOP_OR_FILLER') throw new Error(`Expected FAIL_SLOP_OR_FILLER on wave2, got ${wave2.verdict}`);

  const timid = computeCompareVerdict([
    { label: 'a', craft_lift: { choice: 'subtle_polish' }, visual_defect: { noul: 0.1 }, regression: { noul: 0.1 }, duplicate_filler: { noul: 0.1 }, wave2_slop_pileup: { noul: 0.1 } },
    { label: 'b', craft_lift: { choice: 'virtually_identical' }, visual_defect: { noul: 0.1 }, regression: { noul: 0.1 }, duplicate_filler: { noul: 0.1 }, wave2_slop_pileup: { noul: 0.1 } },
  ], 'redesign');
  if (timid.verdict !== 'FAIL_TOO_TIMID') throw new Error(`Expected FAIL_TOO_TIMID on timid redesign, got ${timid.verdict}`);

  const polishPass = computeCompareVerdict([
    { label: 'a', craft_lift: { choice: 'subtle_polish' }, visual_defect: { noul: 0.1 }, regression: { noul: 0.1 }, duplicate_filler: { noul: 0.1 }, wave2_slop_pileup: { noul: 0.1 } },
  ], 'polish');
  if (polishPass.verdict !== 'PASS_DEFECT_GATE') throw new Error(`Expected PASS_DEFECT_GATE on polish, got ${polishPass.verdict}`);

  const boldPass = computeCompareVerdict([
    { label: 'a', craft_lift: { choice: 'flagship_redesign' }, visual_defect: { noul: 0.1 }, regression: { noul: 0.1 }, duplicate_filler: { noul: 0.1 }, wave2_slop_pileup: { noul: 0.1 } },
  ], 'redesign');
  if (boldPass.verdict !== 'PASS_DEFECT_GATE') throw new Error(`Expected PASS_DEFECT_GATE on bold redesign, got ${boldPass.verdict}`);

  // Regression test: block accidental dark:light cross-polarity compare pair unless --allow-polarity-swap
  let polarityBlocked = false;
  try {
    validatePairs([{ before: 'before-workbench-dark-1440.png', after: 'after-workbench-light-1440.png' }]);
  } catch (err) {
    polarityBlocked = /POLARITY MISMATCH/.test(String(err.message));
  }
  if (!polarityBlocked) throw new Error('Expected POLARITY MISMATCH on dark:light pair');
  validatePairs([{ before: 'before-workbench-dark-1440.png', after: 'after-workbench-light-1440.png' }], { allowPolaritySwap: true });
  validatePairs([{ before: 'before-workbench-light-1440.png', after: 'after-workbench-light-1440.png' }]);

  console.log('visual-gate.mjs self-test PASSED (7/7 verdict branches + same-polarity pair guard)');
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();

  const cmd = args[0];
  if (!cmd || !['triage', 'compare'].includes(cmd)) {
    console.error('Usage: node visual-gate.mjs triage <img...> | compare --depth <redesign|polish|custom> --pair <before:after> [...] [--allow-polarity-swap] | --self-test');
    process.exit(2);
  }

  let depth = 'redesign';
  const pairs = [];
  const allowPolaritySwap = args.includes('--allow-polarity-swap');
  let triageImgs = [];

  if (cmd === 'triage') {
    triageImgs = args.slice(1).filter((a) => !a.startsWith('-'));
    if (!triageImgs.length) {
      console.error('triage requires at least one image path');
      process.exit(2);
    }
  } else {
    for (let i = 1; i < args.length; i++) {
      if (args[i] === '--depth' && args[i + 1]) { depth = args[++i]; }
      else if (args[i] === '--pair' && args[i + 1]) {
        const raw = args[++i];
        const idx = raw.lastIndexOf(':');
        if (idx <= 0) { console.error(`Invalid --pair (expected before:after): ${raw}`); process.exit(2); }
        const before = raw.slice(0, idx);
        const after = raw.slice(idx + 1);
        pairs.push({ before, after, label: basename(after) });
      }
    }
    if (!pairs.length) {
      console.error('compare requires at least one --pair <before>:<after>');
      process.exit(2);
    }
    try {
      validatePairs(pairs, { allowPolaritySwap });
    } catch (err) {
      console.error(err.message);
      process.exit(2);
    }
  }

  const apiKey = (process.env.RECAST_VISION_API_KEY || process.env.TYPESAFE_API_KEY || '').trim();
  const model = (process.env.RECAST_VISION_MODEL || DEFAULT_MODEL).trim();
  const localOnly = args.includes('--local-only');
  const allowExternalUpload = !localOnly && (
    args.includes('--allow-external-upload') || process.env.RECAST_ALLOW_EXTERNAL_VISION === '1'
  );
  if (!apiKey || !allowExternalUpload) {
    const reason = !apiKey
      ? 'No decision model key set (RECAST_VISION_API_KEY / TYPESAFE_API_KEY); run deterministic stateful probes + direct local pixel inspection.'
      : 'External upload to ' + API_URL + ' is disabled by default to protect private/vault screenshots; pass --allow-external-upload (or RECAST_ALLOW_EXTERNAL_VISION=1) for non-private captures only, or inspect locally.';
    console.log(JSON.stringify({
      mode: 'native',
      command: cmd,
      external_upload_gated: Boolean(apiKey && !allowExternalUpload),
      reason,
    }, null, 2));
    return;
  }

  if (cmd === 'triage') {
    const out = await runTriage(apiKey, model, triageImgs);
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  const out = await runCompare(apiKey, model, pairs, depth);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exit(1);
});
