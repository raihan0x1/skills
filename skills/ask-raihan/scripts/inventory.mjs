// Inventory only. Never load a candidate as a module or execute its helpers.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';

export const digest = data => createHash('sha256').update(data).digest('hex');

function optional(read, fallback) {
  try { return read(); } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
    return fallback;
  }
}

function textFile(file) {
  if (!lstatSync(file).isFile()) throw new Error('Expected a regular file: ' + file);
  return readFileSync(file, 'utf8');
}

function fingerprint(dir, body, policy) {
  const files = [digest(body), digest(policy)];
  function walk(path) {
    const entries = optional(() => readdirSync(join(dir, path), { withFileTypes: true }), []);
    for (const entry of entries) {
      if (entry.name.startsWith('.') || ['node_modules', '__pycache__'].includes(entry.name)) continue;
      const child = join(path, entry.name).replace(/\\/g, '/');
      if (child === 'SKILL.md' || child === 'agents/openai.yaml') continue;
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile()) files.push(JSON.stringify([child, digest(readFileSync(join(dir, child)))]));
    }
  }
  walk('');
  return digest(JSON.stringify(files.sort()));
}

export function inventory(agent, plugins) {
  const home = homedir();
  const realHome = optional(() => realpathSync(home), resolve(home));
  const workspace = realpathSync('.');
  const shared = join(home, '.agents/skills');
  const codex = join(process.env.CODEX_HOME || join(home, '.codex'), 'skills');
  const layouts = {
    codex: [[codex, join(codex, '.system')], ['.codex/skills']],
    'claude-code': [['.claude/skills'], ['.claude/skills']],
    antigravity: [['.gemini/config/skills'], ['.agent/skills', '_agents/skills', '_agent/skills']],
    opencode: [['.config/opencode/skills', '.claude/skills'], ['.opencode/skills', '.claude/skills']],
  };
  if (!Object.hasOwn(layouts, agent)) throw new Error('Use --agent codex|claude-code|antigravity|opencode');
  const [globalDirs, projectDirs] = layouts[agent];
  const lock = JSON.parse(optional(() => textFile(join(home, '.agents/.skill-lock.json')), '{}'));
  const seen = new Set();
  const skills = [];

  function collect(root, scope, plugin = '') {
    const names = optional(() => readdirSync(root), null);
    if (!names && plugin) throw new Error('Missing plugin skills directory for ' + plugin);
    for (const folder of (names || []).sort()) {
      if (folder.startsWith('.')) continue;
      const path = join(root, folder);
      if (!optional(() => statSync(path).isDirectory(), false)) continue;
      const dir = realpathSync(path);
      if (seen.has(dir)) continue;
      const file = join(dir, 'SKILL.md');
      const body = optional(() => textFile(file), null);
      if (body === null) continue;
      if (!body.trim()) throw new Error('Empty skill: ' + file);
      seen.add(dir);
      const header = body.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)?.[1] || '';
      const name = header.match(/^name:[ \t]*[\x27\x22]?([\w.:-]+)[\x27\x22]?[ \t]*(?:#.*)?$/m)?.[1] || basename(path);
      if (name === 'ask-raihan') continue;
      const yaml = optional(() => textFile(join(dir, 'agents/openai.yaml')), '');
      const manual = /^disable-model-invocation:[ \t]*true\b/im.test(header)
        || (agent === 'codex' && /^[ \t]*allow_implicit_invocation:[ \t]*false\b/im.test(yaml));
      const source = scope === 'shared' && lock?.skills?.[folder]?.source;
      const provider = typeof source === 'string' && /^[\w.-]+\/[\w.-]+$/.test(source) ? source : plugin || scope;
      const id = digest(dir).slice(0, 12);
      const stamp = digest(JSON.stringify([name, scope, provider, manual, fingerprint(dir, body, yaml)]));
      skills.push({ id, name, scope, provider, manual, file, stamp });
    }
  }

  collect(shared, 'shared');
  for (const dir of globalDirs) collect(resolve(home, dir), 'runtime');
  for (let dir = workspace; dir !== realHome; ) {
    for (const rel of ['.agents/skills', ...projectDirs]) collect(join(dir, rel), 'workspace');
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  for (const spec of plugins) {
    const match = /^([\w.-]+)=(.+)$/.exec(spec);
    if (!match || !isAbsolute(match[2])) throw new Error('Use --plugin plugin-name=/absolute/path/to/enabled/skills');
    collect(resolve(match[2]), 'plugin', match[1]);
  }

  skills.sort((a, b) => a.id.localeCompare(b.id));
  if (new Set(skills.map(s => s.id)).size !== skills.length) throw new Error('Skill ID collision');
  const local = skills.some(s => s.scope === 'workspace');
  const key = local ? agent + '-' + digest(workspace).slice(0, 16) : agent;
  const profiles = join(home, '.agents/ask-raihan');
  return { skills, profile: join(profiles, key + '.json'), baseProfile: join(profiles, agent + '.json') };
}
