#!/usr/bin/env node
// Deterministic regression test suite for `skills/ask-raihan`:
//   1. Drift & invocation-mode parity (repo-isolated + simulated empty/minimal/partial/drifted collections)
//   2. Frontmatter & agents/openai.yaml alignment + compact router size
//   3. Ground rules: availability-aware routing (never assume full stack), missing-skill fallback,
//      no-skill explanation, route-only vs explicit route+execute boundary, subsequent-turn handoff
//   4. 14 concrete routing, missing-skill & overlap scenarios (including workspace-vs-curated & Recast)
//   5. Public repo privacy hygiene check on skills/ask-raihan/

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAskRaihanDrift, CURATED_STACK } from './check-drift.mjs';
import { scanPathPrivacy } from '../skills/recast/scripts/privacy-gate.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const ASK_MD_PATH = join(ROOT, 'skills/ask-raihan/SKILL.md');
const ASK_YAML_PATH = join(ROOT, 'skills/ask-raihan/agents/openai.yaml');

const router = readFileSync(ASK_MD_PATH, 'utf8');
const md = router + readFileSync(join(ROOT, 'skills/ask-raihan/references/examples.md'), 'utf8');
const yaml = readFileSync(ASK_YAML_PATH, 'utf8');

// 1. Repo-isolated drift & invocation parity (run `node scripts/check-drift.mjs` directly to cross-check live machine installs)
const drift = checkAskRaihanDrift({ skillsDir: null, pluginsDir: null });
assert.equal(drift.ok, true, `check-drift failed:\n${drift.errors.join('\n')}`);
assert.equal(drift.referenced_count, CURATED_STACK.size - 1, 'every curated skill except ask-raihan itself must be mapped');
console.log(`[drift & invocation parity] OK (${drift.referenced_count} curated skills, repo-isolated)`);

// 2. Simulated user collection diversity tests (empty CI, minimal 2-skill user, custom workspace overlap, drifted local mode)
const work = mkdtempSync(join(tmpdir(), 'ask-raihan-collections-'));
try {
  // 2a. Clean CI / empty environment (no ~/.agents/skills, no plugins)
  const emptyCheck = checkAskRaihanDrift({
    skillsDir: join(work, 'missing-skills'),
    pluginsDir: join(work, 'missing-plugins'),
  });
  assert.equal(emptyCheck.ok, true, `empty collection check failed: ${emptyCheck.errors.join('; ')}`);
  assert.equal(emptyCheck.live_checked_count, 0);

  // 2b. Minimal public user who installed ONLY ask-raihan + recast (no Matt Pocock / pstack / Addy / Ponytail)
  const minSkills = join(work, 'minimal-skills');
  mkdirSync(join(minSkills, 'ask-raihan'), { recursive: true });
  mkdirSync(join(minSkills, 'recast'), { recursive: true });
  writeFileSync(join(minSkills, 'ask-raihan', 'SKILL.md'), '---\nname: ask-raihan\ndisable-model-invocation: true\n---\n');
  writeFileSync(join(minSkills, 'recast', 'SKILL.md'), '---\nname: recast\ndescription: UI redesign\n---\n');
  const minimalCheck = checkAskRaihanDrift({ skillsDir: minSkills, pluginsDir: join(work, 'none') });
  assert.equal(minimalCheck.ok, true, `minimal user collection failed: ${minimalCheck.errors.join('; ')}`);
  assert.equal(minimalCheck.live_checked_count, 2);

  // 2c. User with custom overlapping workspace/local skills alongside partial curated stack
  const customSkills = join(work, 'custom-skills');
  mkdirSync(join(customSkills, 'recast'), { recursive: true });
  mkdirSync(join(customSkills, 'code-review'), { recursive: true });
  mkdirSync(join(customSkills, 'team-ui-review'), { recursive: true });
  writeFileSync(join(customSkills, 'recast', 'SKILL.md'), '---\nname: recast\ndescription: UI\n---\n');
  writeFileSync(join(customSkills, 'code-review', 'SKILL.md'), '---\nname: code-review\ndescription: Review\n---\n');
  writeFileSync(join(customSkills, 'team-ui-review', 'SKILL.md'), '---\nname: team-ui-review\ndescription: Repo UI review\n---\n');
  const customCheck = checkAskRaihanDrift({ skillsDir: customSkills, pluginsDir: join(work, 'none') });
  assert.equal(customCheck.ok, true, `custom overlap collection failed: ${customCheck.errors.join('; ')}`);
  assert.equal(customCheck.live_checked_count, 3);

  // 2d. Cross-agent directory discovery simulation (Codex ~/.codex/skills w/ openai.yaml, Claude ~/.claude/skills, OpenCode ~/.config/opencode/skills)
  const codexDir = join(work, 'codex-skills');
  const claudeDir = join(work, 'claude-skills');
  const opencodeDir = join(work, 'opencode-skills');
  mkdirSync(join(codexDir, 'ask-raihan', 'agents'), { recursive: true });
  writeFileSync(join(codexDir, 'ask-raihan', 'SKILL.md'), '---\nname: ask-raihan\ndisable-model-invocation: true\n---\n');
  writeFileSync(join(codexDir, 'ask-raihan', 'agents', 'openai.yaml'), 'policy:\n  allow_implicit_invocation: false\n');
  mkdirSync(join(claudeDir, 'recast'), { recursive: true });
  writeFileSync(join(claudeDir, 'recast', 'SKILL.md'), '---\nname: recast\ndescription: UI\n---\n');
  mkdirSync(join(opencodeDir, 'tdd'), { recursive: true });
  writeFileSync(join(opencodeDir, 'tdd', 'SKILL.md'), '---\nname: tdd\ndescription: TDD\n---\n');
  const multiAgentCheck = checkAskRaihanDrift({
    skillsDirs: [codexDir, claudeDir, opencodeDir],
    pluginsDir: join(work, 'none'),
  });
  assert.equal(multiAgentCheck.ok, true, `multi-agent directory check failed: ${multiAgentCheck.errors.join('; ')}`);
  assert.equal(multiAgentCheck.live_checked_count, 3);

  // 2e. Negative test: detect SKILL.md vs agents/openai.yaml policy conflict (e.g. Claude manual vs Codex auto)
  const conflictDir = join(work, 'conflict-skills');
  mkdirSync(join(conflictDir, 'ask-raihan', 'agents'), { recursive: true });
  writeFileSync(join(conflictDir, 'ask-raihan', 'SKILL.md'), '---\nname: ask-raihan\ndisable-model-invocation: true\n---\n');
  writeFileSync(join(conflictDir, 'ask-raihan', 'agents', 'openai.yaml'), 'policy:\n  allow_implicit_invocation: true\n');
  const conflictCheck = checkAskRaihanDrift({ skillsDir: conflictDir, pluginsDir: join(work, 'none') });
  assert.equal(conflictCheck.ok, false, 'check-drift must catch SKILL.md vs agents/openai.yaml policy conflict');
  assert(conflictCheck.errors.some((e) => /conflicts with agents\/openai\.yaml/i.test(e)));

  // 2f. Negative test: detect live invocation drift when a skill changes from auto -> manual locally
  const driftedSkills = join(work, 'drifted-skills');
  mkdirSync(join(driftedSkills, 'prototype'), { recursive: true });
  writeFileSync(join(driftedSkills, 'prototype', 'SKILL.md'), '---\nname: prototype\ndisable-model-invocation: true\n---\n');
  const driftedCheck = checkAskRaihanDrift({ skillsDir: driftedSkills, pluginsDir: join(work, 'none') });
  assert.equal(driftedCheck.ok, false, 'check-drift must detect live auto->manual invocation drift');
  assert(driftedCheck.errors.some((e) => /prototype.*manual locally/i.test(e)));
  console.log('[collection diversity & cross-agent policy checks] OK (empty, minimal, custom overlap, multi-agent dirs, yaml conflict caught, drift caught)');
} finally {
  rmSync(work, { recursive: true, force: true });
}

// 3. Router mechanics: user-invoked only, short non-bloated router doc
assert.match(md, /^---\nname:\s*ask-raihan\n/m);
assert.match(md, /^disable-model-invocation:\s*true$/m);
assert.match(yaml, /allow_implicit_invocation:\s*false/);
const lineCount = router.trim().split('\n').length;
assert(lineCount <= 75, `ask-raihan/SKILL.md should stay compact as a Layer-0 router (got ${lineCount} lines)`);
console.log(`[router mechanics] OK (${lineCount} lines)`);

// 4. Ground Rules: availability-aware routing, missing-skill fallback, no-skill explanation, route-only boundary
assert.match(md, /without assuming every user shares the same collection/i);
assert.match(router, /automatic setup.*first use/i);
assert.match(router, /only (?:real |direct )?substitutes/i);
assert.match(router, /0-tool.*No skill/i);
assert.match(router, /setup-required/);
assert.match(md, /Missing-skill rule:[\s\S]*Never recommend an uninstalled skill as ready to run[\s\S]*\(not installed — optional\)/i);
assert.match(md, /Explain clearly when no skill is needed[\s\S]*1-line CSS\/copy\/label tweaks[\s\S]*No skill needed — ask directly[\s\S]*brief 1-line reason/i);
assert.match(md, /Smart dispatch \(auto-start safe Step 1, confirm before edits\):/);
assert.match(md, /routing-only questions[\s\S]*stop after the route header/i);
assert.match(md, /start Step 1 in the same turn[\s\S]*read-only, diagnostic, review or interactive/i);
assert.match(md, /Never\*\* run uninstalled skills[\s\S]*stop for confirmation before any file\/repo\/external write or standalone `\(manual\)` command/i);
assert.match(md, /Chain Handoff \(subsequent turns in same chat\):[\s\S]*After a dispatched or user-run step finishes[\s\S]*wait for confirmation/i);
assert.match(md, /active runtime's own skills directory[\s\S]*never inspect other agents' config dirs/i);
assert.match(md, /agents\/openai\.yaml` `policy\.allow_implicit_invocation: false` \(Codex\)/);
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const installation = readFileSync(join(ROOT, 'docs/installation.md'), 'utf8');
const maintenance = readFileSync(join(ROOT, 'skills/ask-raihan/references/maintenance.md'), 'utf8');
assert.match(router, /\(references\/maintenance\.md\)/);
for (const action of ['check', 'audit', 'update']) {
  for (const guide of [router, readme, installation]) assert(guide.includes(`$ask-raihan ${action}`));
  assert(maintenance.includes(`maintain.mjs" ${action}`));
}
for (const guide of [router, readme, installation]) assert(guide.includes('$ask-raihan sort'));
for (const place of ['skip', 'check', 'rule', 'skill']) assert(maintenance.includes('| `' + place + '` |'));
assert.match(maintenance, /--add/);
assert.match(maintenance, /setup-required/);
assert.match(readme, /~\/\.gemini\/config\/skills\//);
assert.match(readme, /~\/\.codex\/skills\//);
assert.match(readme, /~\/\.claude\/skills\//);
assert.match(readme, /~\/\.config\/opencode\/skills\//);
assert.match(readme, /do not auto-sync between agents on their own/i);
console.log('[ground rules, cross-agent docs & anti-snooping boundaries] OK');

// 5. Scenario regression matrix (14 concrete routing, missing-skill & overlap scenarios)
const scenarios = [
  {
    name: 'S1: Simple question / 1-line CSS or copy tweak -> No skill needed + 1-line reason',
    patterns: [/No skill needed — ask directly/, /\*\*No skill needed\*\* \(1-line CSS\/copy\/label tweak\)/, /plus a brief 1-line reason why/],
  },
  {
    name: 'S2: Uninstalled curated skill -> installed fallback or No skill needed + optional note',
    patterns: [
      /Never recommend an uninstalled skill as ready to run/,
      /fall back to the next installed neighbor \(or \*\*No skill needed — ask directly\*\*\)/,
      /`\(not installed — optional\)`/,
    ],
  },
  {
    name: 'S3: Overlapping workspace skill vs curated skill -> installed-first & workspace priority',
    patterns: [
      /Resolve overlaps \*\*only among skills actually installed\*\*/,
      /When a repo\/workspace skill overlaps with a general curated skill on repo-specific ops, prefer the workspace skill/,
      /pick \*\*1 primary route\*\*/,
    ],
  },
  {
    name: 'S4: UI/UX redesign or polish (first-principles or with supplied references) -> recast (auto)',
    patterns: [
      /`recast` \(first-principles UI\/UX redesign or craft polish, standalone or with supplied references/,
      /Design Before Code with an editable HTML preview/,
      /polish plan.*Direct Code/,
      /4-pillar Flows\/A11y\/Responsive\/Perf QA/,
    ],
  },
  {
    name: 'S5: Throwaway UI/state experiment -> prototype (auto, NOT /prototype manual and NOT recast)',
    patterns: [/`prototype` \(auto\)/, /`prototype` \(throwaway UI\/state experiment to answer a design question\)/],
    forbid: [/`\/prototype`/],
  },
  {
    name: 'S6: Functional UI bug / crash / perf regression -> diagnosing-bugs (auto, NOT recast)',
    patterns: [/`diagnosing-bugs` \(functional UI crash, broken handler, or perf regression\)/],
  },
  {
    name: 'S7: Standard HTML/CSS/DOM/browser API spec -> modern-web-guidance (auto)',
    patterns: [/`modern-web-guidance` \(standard HTML\/CSS\/DOM\/browser API specs\)/],
  },
  {
    name: 'S8: Prose / docs / PR copy AI slop -> /unslop (manual, NOT UI/recast)',
    patterns: [/`\/unslop` \(writing\/docs\/PR copy only\)/, /`\/unslop` \(cut AI tells from \*\*prose\/docs\/PRs\*\*, NOT UI\)/],
  },
  {
    name: 'S9: Reviewing changes overlap -> code-review vs ponytail-review vs /blast-radius vs doubt-driven-development',
    patterns: [/\*\*Reviewing changes:\*\* `code-review`[\s\S]*`ponytail-review`[\s\S]*`\/blast-radius`[\s\S]*`doubt-driven-development`/],
  },
  {
    name: 'S10: Stopping repeat mistakes overlap -> /retro vs /correct vs constraint-driven-development',
    patterns: [/\*\*Stopping repeat agent mistakes:\*\* `\/retro`[\s\S]*`\/correct`[\s\S]*`constraint-driven-development`/],
  },
  {
    name: 'S11: Grilling overlap -> /grill-me vs /grill-with-docs vs grilling',
    patterns: [/\*\*Grilling & shaping plans:\*\* `\/grill-me`[\s\S]*`\/grill-with-docs`[\s\S]*`grilling`/],
  },
  {
    name: 'S12: Implementation overlap -> /implement vs /implement-spec vs tdd',
    patterns: [/\*\*Implementing & testing:\*\* `\/implement`[\s\S]*`\/implement-spec`[\s\S]*`tdd`/],
  },
  {
    name: 'S13: Module design vs whole-repo health -> codebase-design + domain-modeling vs /improve-codebase-architecture vs ponytail-audit',
    patterns: [/\*\*Module design vs whole-repo health:\*\* `codebase-design`[\s\S]*`domain-modeling`[\s\S]*`\/improve-codebase-architecture`[\s\S]*`ponytail-audit`/],
  },
  {
    name: 'S14: Research overlap -> research (timeless primary sources) vs last30days (30-day pulse)',
    patterns: [/\*\*Research:\*\* `research`[\s\S]*`last30days`/],
  },
  {
    name: 'S15: Security & supply chain -> differential-review vs security-threat-model vs supply-chain-risk-auditor',
    patterns: [/\*\*Security & supply chain:\*\* `differential-review`[\s\S]*`security-threat-model`[\s\S]*`supply-chain-risk-auditor`/],
  },
  {
    name: 'S16: Framework, Postgres & Python specialists -> supabase-postgres-best-practices, vercel-*, modern-python',
    patterns: [
      /`supabase-postgres-best-practices`/,
      /`vercel-react-best-practices`/,
      /`vercel-composition-patterns`/,
      /`modern-python`/,
    ],
  },
  {
    name: 'S17: Manual pstack & Ponytail workflow commands -> /architect, /arena, /create-verification-skill, /ponytail-task-to-pr',
    patterns: [/`\/architect`/, /`\/arena`/, /`\/create-verification-skill`/, /`\/ponytail-task-to-pr`/],
  },
];

for (const sc of scenarios) {
  for (const re of sc.patterns) {
    assert.match(md, re, `Scenario failed [${sc.name}]: missing pattern ${re}`);
  }
  for (const re of sc.forbid || []) {
    assert.doesNotMatch(md, re, `Scenario failed [${sc.name}]: forbidden pattern matched ${re}`);
  }
}
console.log(`[routing scenarios] OK (${scenarios.length}/${scenarios.length} scenarios verified)`);

// 6. License scope & privacy hygiene on skills/ask-raihan/
const askLicense = readFileSync(join(ROOT, 'skills/ask-raihan/LICENSE'), 'utf8');
assert.match(askLicense, /applies ONLY to original files authored by Raihan\s+for the `ask-raihan` skill/i);
assert.match(askLicense, /MIT License/);
const privacy = scanPathPrivacy(join(ROOT, 'skills/ask-raihan'), { strictPublic: true });
assert.equal(privacy.ok, true, `Privacy check failed on skills/ask-raihan: ${JSON.stringify(privacy.blocking)}`);
console.log(`[license & privacy hygiene] OK (${privacy.files_scanned} files clean)`);

await import('./test-curation.mjs');
await import('./test-maintenance.mjs');
console.log('test-ask-raihan PASSED');
