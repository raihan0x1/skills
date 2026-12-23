#!/usr/bin/env node
// Verifies every skill slug referenced in skills/ask-raihan/SKILL.md:
//   1. Exists in the curated stack manifest (and locally in ~/.agents/skills + plugins when installed)
//   2. Matches actual invocation mode (manual `/<slug>` vs auto `<slug>`) against live SKILL.md frontmatter when present
//   3. Matches skills/ask-raihan/agents/openai.yaml policy (`disable-model-invocation: true` <-> `allow_implicit_invocation: false`)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const md = ['SKILL.md', 'references/examples.md'].map(file =>
  readFileSync(join(root, 'skills/ask-raihan', file), 'utf8')).join('\n');
const yaml = readFileSync(join(root, 'skills/ask-raihan/agents/openai.yaml'), 'utf8');
const home = homedir();

// Curated public stack manifest with expected invocation mode ('manual' | 'auto')
export const CURATED_STACK = new Map([
  // This repo (2)
  ['ask-raihan', 'manual'],
  ['recast', 'auto'],
  // Matt Pocock manual (16)
  ['ask-matt', 'manual'],
  ['grill-me', 'manual'],
  ['grill-with-docs', 'manual'],
  ['handoff', 'manual'],
  ['implement', 'manual'],
  ['implement-spec', 'manual'],
  ['improve-codebase-architecture', 'manual'],
  ['retro', 'manual'],
  ['setup-matt-pocock-skills', 'manual'],
  ['teach', 'manual'],
  ['to-questionnaire', 'manual'],
  ['to-spec', 'manual'],
  ['to-tickets', 'manual'],
  ['triage', 'manual'],
  ['wait-what', 'manual'],
  ['wayfinder', 'manual'],
  // Matt Pocock auto (11)
  ['code-review', 'auto'],
  ['codebase-design', 'auto'],
  ['diagnosing-bugs', 'auto'],
  ['domain-modeling', 'auto'],
  ['grilling', 'auto'],
  ['pr', 'auto'],
  ['prototype', 'auto'],
  ['research', 'auto'],
  ['tdd', 'auto'],
  ['wizard', 'auto'],
  ['writing-for-agents', 'auto'],
  // Cursor pstack (8, all manual)
  ['architect', 'manual'],
  ['arena', 'manual'],
  ['benchmark-checklist', 'manual'],
  ['blast-radius', 'manual'],
  ['correct', 'manual'],
  ['create-verification-skill', 'manual'],
  ['typescript-best-practices', 'manual'],
  ['unslop', 'manual'],
  // Addy Osmani (3, all auto)
  ['constraint-driven-development', 'auto'],
  ['doubt-driven-development', 'auto'],
  ['observability-and-instrumentation', 'auto'],
  // Ponytail plugin (7: 6 auto + 1 manual — also runnable via /ponytail*)
  ['ponytail', 'auto'],
  ['ponytail-audit', 'auto'],
  ['ponytail-debt', 'auto'],
  ['ponytail-gain', 'auto'],
  ['ponytail-help', 'auto'],
  ['ponytail-review', 'auto'],
  ['ponytail-task-to-pr', 'manual'],
  // Web platform & extensions (2, auto)
  ['modern-web-guidance', 'auto'],
  ['chrome-extensions', 'auto'],
  // Framework & database best practices (3, all auto)
  ['supabase-postgres-best-practices', 'auto'],
  ['vercel-react-best-practices', 'auto'],
  ['vercel-composition-patterns', 'auto'],
  // Security, Python & property testing (5, all auto)
  ['differential-review', 'auto'],
  ['modern-python', 'auto'],
  ['property-based-testing', 'auto'],
  ['security-threat-model', 'auto'],
  ['supply-chain-risk-auditor', 'auto'],
  // Recency (1, auto)
  ['last30days', 'auto'],
]);

// Auto skills that also intentionally document a slash-command invocation syntax (e.g. /ponytail [lite|full|...])
const ALLOWED_AUTO_SLASH_NOTES = new Set(['ponytail']);

function inspectSkillDirPolicy(skillDirPath) {
  const skillFile = join(skillDirPath, 'SKILL.md');
  if (!existsSync(skillFile)) return null;
  const head = readFileSync(skillFile, 'utf8').slice(0, 600);
  const mdManual = /disable-model-invocation:\s*true/i.test(head);
  const yamlFile = join(skillDirPath, 'agents', 'openai.yaml');
  let yamlManual = null;
  if (existsSync(yamlFile)) {
    const y = readFileSync(yamlFile, 'utf8');
    if (/allow_implicit_invocation:\s*false/i.test(y)) yamlManual = true;
    else if (/allow_implicit_invocation:\s*true/i.test(y)) yamlManual = false;
  }
  return {
    mode: mdManual || yamlManual === true ? 'manual' : 'auto',
    mdManual,
    yamlManual,
    conflict: yamlManual !== null && mdManual !== yamlManual,
  };
}

function readLiveInvocationModes({
  skillsDir = join(home, '.agents/skills'),
  skillsDirs = null,
  pluginsDir = join(home, '.gemini/config/plugins'),
} = {}) {
  const live = new Map();
  const policyConflicts = [];
  const dirsToScan = skillsDirs ? skillsDirs : (skillsDir ? [skillsDir] : []);

  for (const dir of dirsToScan) {
    if (!dir || !existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (name.startsWith('.')) continue;
      const info = inspectSkillDirPolicy(join(dir, name));
      if (!info) continue;
      if (!live.has(name)) live.set(name, info.mode);
      if (info.conflict) {
        policyConflicts.push(`${name} in ${dir}: SKILL.md disable-model-invocation=${info.mdManual} conflicts with agents/openai.yaml allow_implicit_invocation=${!info.yamlManual}`);
      }
    }
  }
  if (pluginsDir && existsSync(pluginsDir)) {
    for (const plugin of readdirSync(pluginsDir)) {
      const pSkills = join(pluginsDir, plugin, 'skills');
      if (!existsSync(pSkills)) continue;
      for (const name of readdirSync(pSkills)) {
        const info = inspectSkillDirPolicy(join(pSkills, name));
        if (!info) continue;
        if (!live.has(name)) live.set(name, info.mode);
        if (info.conflict) {
          policyConflicts.push(`${name} in plugin ${plugin}: SKILL.md vs agents/openai.yaml policy conflict`);
        }
      }
    }
  }
  return { live, policyConflicts };
}

export function checkAskRaihanDrift(opts = {}) {
  const errors = [];
  const { live: liveModes, policyConflicts } = readLiveInvocationModes(opts);
  errors.push(...policyConflicts);
  const known = new Set([...CURATED_STACK.keys(), ...liveModes.keys()]);

  // 1. Check ask-raihan own invocation frontmatter <-> openai.yaml parity + recast stays model-invoked
  const isManualSelf = /disable-model-invocation:\s*true/i.test(md.slice(0, 500));
  const yamlNoImplicit = /allow_implicit_invocation:\s*false/i.test(yaml);
  if (!isManualSelf || !yamlNoImplicit) {
    errors.push('ask-raihan invocation mismatch: SKILL.md must set disable-model-invocation: true and agents/openai.yaml must set allow_implicit_invocation: false');
  }
  const recastInfo = inspectSkillDirPolicy(join(root, 'skills/recast'));
  if (!recastInfo || recastInfo.mode !== 'auto') {
    errors.push('skills/recast/SKILL.md must remain auto (model-invoked) across agents');
  }

  // 2. Verify every `/<slug>` reference exists and is genuinely manual (unless explicitly allowed slash-note)
  const slashRefs = new Set();
  for (const m of md.matchAll(/`\/([a-z][a-z0-9-]+)(?:\s[^`]*)?`/g)) {
    const slug = m[1];
    slashRefs.add(slug);
    if (!known.has(slug)) {
      errors.push(`Unknown slash skill referenced in ask-raihan: /${slug}`);
      continue;
    }
    const mode = liveModes.get(slug) || CURATED_STACK.get(slug);
    if (mode === 'auto' && !ALLOWED_AUTO_SLASH_NOTES.has(slug)) {
      errors.push(`Invocation mismatch: /${slug} is written with slash prefix as manual, but its SKILL.md is auto (model-invoked)`);
    }
  }

  // 3. Verify every curated stack skill (except ask-raihan itself) is actually referenced in ask-raihan/SKILL.md
  const referenced = new Set();
  const missingFromRouter = [];
  for (const [slug, expectedMode] of CURATED_STACK.entries()) {
    if (slug === 'ask-raihan') continue;
    const escaped = slug.replace(/-/g, '\\-');
    const re = new RegExp('`/?' + escaped + '(?:\\s[^`]*)?`');
    if (re.test(md)) {
      referenced.add(slug);
    } else {
      missingFromRouter.push(slug);
    }
    // Cross-check curated manifest vs live installed SKILL.md when present locally
    if (liveModes.has(slug) && liveModes.get(slug) !== expectedMode) {
      errors.push(`Live drift: ${slug} is ${liveModes.get(slug)} locally, but curated manifest expects ${expectedMode}`);
    }
  }
  if (missingFromRouter.length) {
    errors.push(`Curated skills omitted from ask-raihan/SKILL.md: ${missingFromRouter.join(', ')}`);
  }

  return {
    ok: errors.length === 0,
    referenced_count: referenced.size,
    slash_refs_count: slashRefs.size,
    live_checked_count: liveModes.size,
    errors,
  };
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isCli) {
  const res = checkAskRaihanDrift();
  if (!res.ok) {
    console.error('DRIFT DETECTED in ask-raihan:');
    for (const err of res.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log(
    `check-drift PASSED (${res.referenced_count} curated skills mapped, ${res.slash_refs_count} slash cmds verified manual, ${res.live_checked_count} live local skills cross-checked)`
  );
}
