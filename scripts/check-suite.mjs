#!/usr/bin/env node
// Enforces Hanster Suite structural invariants across all shipped skills, manifests, hooks, and references.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const REPO_ROOT = resolve(import.meta.dirname, '..');

const RESERVED_BUILTIN_COMMANDS = new Set([
  'plan', 'review', 'init', 'compact', 'clear', 'help', 'doctor', 'memory',
  'cost', 'model', 'resume', 'status', 'bug', 'login', 'logout', 'mcp',
  'plugin', 'config', 'hooks', 'agents', 'permissions', 'security-review',
  'pr-comments', 'goal', 'schedule', 'browser', 'grill-me', 'teamwork',
  'learn', 'boost', 'swarm',
]);

// Expected invocation tier for shipped skills: 'orchestrator' (manual, 0 standing tokens) vs 'worker' (model-invoked).
const EXPECTED_TIERS = new Map([
  ['ask-hanster', 'orchestrator'],
  ['setup-hanster', 'orchestrator'],
  ['compass', 'orchestrator'],
  ['slice', 'orchestrator'],
  ['launch', 'orchestrator'],
  ['checkup', 'orchestrator'],
  ['evolve', 'orchestrator'],
  ['xray', 'worker'],
  ['blueprint', 'worker'],
  ['recast', 'worker'],
  ['forge', 'worker'],
  ['repro', 'worker'],
  ['prove', 'worker'],
  ['verdict', 'worker'],
]);

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const block = m[1];
  const fields = {};
  for (const line of block.split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv) fields[kv[1]] = kv[2].trim();
  }
  return { raw: block, fields };
}

function readJson(relPath, errors, root = REPO_ROOT) {
  const full = join(root, relPath);
  if (!existsSync(full)) {
    errors.push(`Missing required manifest: ${relPath}`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(full, 'utf8'));
  } catch (err) {
    errors.push(`Invalid JSON in ${relPath}: ${err.message}`);
    return null;
  }
}

function checkRelativeLinks(filePath, errors) {
  const text = readFileSync(filePath, 'utf8').replace(/```[\s\S]*?```/g, '');
  const dir = dirname(filePath);
  for (const match of text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
    const target = match[1].split('#')[0].trim();
    if (!target || /^(https?:|mailto:|#)/.test(target)) continue;
    const resolved = resolve(dir, target);
    if (!existsSync(resolved)) {
      errors.push(`Broken relative link in ${filePath}: "${target}"`);
    }
  }
}

export function checkSuite(root = REPO_ROOT) {
  const errors = [];
  const skillsDir = join(root, 'skills');
  const shipped = existsSync(skillsDir)
    ? readdirSync(skillsDir).filter((d) => !d.startsWith('.') && existsSync(join(skillsDir, d, 'SKILL.md'))).sort()
    : [];

  if (!shipped.length) errors.push('No skills found under skills/');
  if (shipped.includes('ask-raihan')) {
    errors.push('Legacy skills/ask-raihan/ must be removed now that ask-hanster replaces it.');
  }

  // 1. Validate every shipped skill's frontmatter, tier, openai.yaml parity, and reserved-name collision
  for (const slug of shipped) {
    if (RESERVED_BUILTIN_COMMANDS.has(slug)) {
      errors.push(`Skill "${slug}" collides with a reserved built-in agent command.`);
    }

    const skillMdPath = join(skillsDir, slug, 'SKILL.md');
    const rawMd = readFileSync(skillMdPath, 'utf8');
    const fm = parseFrontmatter(rawMd);
    if (!fm) {
      errors.push(`${slug}/SKILL.md is missing YAML frontmatter.`);
      continue;
    }
    const fmName = (fm.fields.name || '').replace(/^["']|["']$/g, '');
    if (fmName !== slug) {
      errors.push(`${slug}/SKILL.md frontmatter name "${fmName}" does not match folder "${slug}".`);
    }
    if (!fm.fields.description) {
      errors.push(`${slug}/SKILL.md is missing a frontmatter description.`);
    }
    // Installers parse strict YAML and silently skip the skill when an unquoted value contains ": " or " #".
    for (const [key, value] of Object.entries(fm.fields)) {
      if (!/^["'|>]/.test(value) && /:(\s|$)|\s#/.test(value)) {
        errors.push(`${slug}/SKILL.md frontmatter "${key}" must be quoted: it contains ": " or " #".`);
      }
    }

    const mdManual = /disable-model-invocation:\s*true/i.test(fm.raw);
    const expectedTier = EXPECTED_TIERS.get(slug);
    if (expectedTier === 'orchestrator' && !mdManual) {
      errors.push(`${slug}/SKILL.md is an Orchestrator Skill and must set disable-model-invocation: true.`);
    }
    if (expectedTier === 'worker' && mdManual) {
      errors.push(`${slug}/SKILL.md is a Worker Skill and must remain model-invoked (no disable-model-invocation: true).`);
    }

    const yamlPath = join(skillsDir, slug, 'agents', 'openai.yaml');
    if (expectedTier === 'orchestrator' && !existsSync(yamlPath)) {
      errors.push(`Orchestrator Skill "${slug}" must ship agents/openai.yaml with allow_implicit_invocation: false.`);
    }
    if (existsSync(yamlPath)) {
      const yaml = readFileSync(yamlPath, 'utf8');
      const yamlManual = /allow_implicit_invocation:\s*false/i.test(yaml);
      if (mdManual !== yamlManual) {
        errors.push(`${slug}: SKILL.md disable-model-invocation (${mdManual}) conflicts with agents/openai.yaml allow_implicit_invocation (${!yamlManual}).`);
      }
    }

    // Check internal links on Hanster-authored skills
    if (slug !== 'recast') {
      checkRelativeLinks(skillMdPath, errors);
      const refsDir = join(skillsDir, slug, 'references');
      if (existsSync(refsDir)) {
        for (const f of readdirSync(refsDir)) {
          if (f.endsWith('.md')) checkRelativeLinks(join(refsDir, f), errors);
        }
      }
    }
  }

  // 2. Validate 4-agent plugin manifests and version parity
  const claudePlugin = readJson('.claude-plugin/plugin.json', errors, root);
  readJson('.claude-plugin/marketplace.json', errors, root);
  const codexPlugin = readJson('.codex-plugin/plugin.json', errors, root);
  readJson('.agents/plugins/marketplace.json', errors, root);
  const agyPlugin = readJson('plugin.json', errors, root);
  const agyHooks = readJson('hooks.json', errors, root);
  const ccHooks = readJson('hooks/claude-codex-hooks.json', errors, root);

  if (claudePlugin && codexPlugin && claudePlugin.version !== codexPlugin.version) {
    errors.push(`Plugin version mismatch: .claude-plugin (${claudePlugin.version}) vs .codex-plugin (${codexPlugin.version}).`);
  }
  if (claudePlugin && agyPlugin && claudePlugin.version !== agyPlugin.version) {
    errors.push(`Plugin version mismatch: .claude-plugin (${claudePlugin.version}) vs root plugin.json (${agyPlugin.version}).`);
  }

  if (claudePlugin && Array.isArray(claudePlugin.skills)) {
    const manifestSlugs = claudePlugin.skills.map((s) => s.replace(/^\.\/skills\//, '').replace(/\/$/, '')).sort();
    if (JSON.stringify(manifestSlugs) !== JSON.stringify(shipped)) {
      errors.push(`.claude-plugin/plugin.json skills [${manifestSlugs.join(', ')}] do not match shipped skills [${shipped.join(', ')}].`);
    }
  } else if (claudePlugin) {
    errors.push('.claude-plugin/plugin.json must declare a skills array.');
  }

  if (agyPlugin && !agyPlugin.name) {
    errors.push('Root plugin.json must declare a non-empty name.');
  }

  // 3. Validate required guardrail files and hook script targets
  for (const rel of [
    'rules/AGENTS.md',
    'GLOSSARY.md',
    'skills/ask-hanster/NOTICE.md',
    'guides/typescript-react.md',
    'guides/python.md',
    'guides/postgres-supabase.md',
    'guides/rust.md',
    'scripts/codebase-map.mjs',
    'scripts/install.mjs',
    'hooks/lib.mjs',
    'hooks/guard-secrets.mjs',
    'hooks/guard-delete-outside.mjs',
    'hooks/guard-protected-push.mjs',
    'hooks/session-context.mjs',
    'hooks/opencode-guards.mjs',
    'docs/adr/0001-self-contained-suite.md',
    'docs/adr/0002-three-tier-architecture.md',
  ]) {
    if (!existsSync(join(root, rel))) errors.push(`Missing required Suite file: ${rel}`);
  }

  if (agyHooks) {
    const raw = JSON.stringify(agyHooks);
    for (const m of raw.matchAll(/\.\/hooks\/([a-z0-9-]+\.mjs)/g)) {
      if (!existsSync(join(root, 'hooks', m[1]))) {
        errors.push(`hooks.json references missing hook script: ./hooks/${m[1]}`);
      }
    }
  }
  if (ccHooks) {
    const raw = JSON.stringify(ccHooks);
    for (const m of raw.matchAll(/hooks\/([a-z0-9-]+\.mjs)/g)) {
      if (!existsSync(join(root, 'hooks', m[1]))) {
        errors.push(`hooks/claude-codex-hooks.json references missing hook script: hooks/${m[1]}`);
      }
    }
  }

  // 4. Verify suite-map.md lists every shipped skill as Shipped
  const mapPath = join(root, 'skills', 'ask-hanster', 'references', 'suite-map.md');
  if (existsSync(mapPath)) {
    const mapText = readFileSync(mapPath, 'utf8');
    for (const slug of shipped) {
      const re = new RegExp(`\`/?${slug.replace(/-/g, '\\-')}\`[^\\n]*\\|\\s*Shipped`);
      if (!re.test(mapText)) {
        errors.push(`suite-map.md does not mark shipped skill "${slug}" as Shipped.`);
      }
    }
  } else {
    errors.push('Missing skills/ask-hanster/references/suite-map.md');
  }

  return { ok: errors.length === 0, shipped, errors };
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isCli) {
  const res = checkSuite();
  if (!res.ok) {
    console.error('check-suite FAILED:');
    for (const e of res.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`check-suite PASSED (${res.shipped.length} shipped skills: ${res.shipped.join(', ')})`);
}
