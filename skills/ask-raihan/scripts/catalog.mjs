import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { digest } from './inventory.mjs';

export const shared = join(homedir(), '.agents', 'skills');
export const lock = join(dirname(shared), '.skill-lock.json');
export const slug = /^[a-z0-9][a-z0-9._-]*$/i;
export const pathPart = /^(?!\.git$)\.?[a-z0-9][a-z0-9._-]*$/i;
const sha = /^[0-9a-f]{40}$/;
export const folderHash = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const manifest = /(?:^|\/)SKILL\.md$/;

export function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}

// Compare raw bytes, executable bits and untracked files with the CLI's Git tree ID.
function objectId(type, bytes) {
  return createHash('sha1').update(type + ' ' + bytes.length + '\0').update(bytes).digest();
}

export function treeId(dir) {
  requireValue(lstatSync(dir).isDirectory(), 'Expected a skill directory');
  const entries = readdirSync(dir, { withFileTypes: true }).map(file => {
    const name = file.name;
    const path = join(dir, name);
    const folder = file.isDirectory();
    requireValue(folder || file.isFile(), 'Links and special files need manual review');
    const mode = folder ? '40000' : lstatSync(path).mode & 0o111 ? '100755' : '100644';
    const id = folder ? Buffer.from(treeId(path), 'hex') : objectId('blob', readFileSync(path));
    return { key: Buffer.from(name + (folder ? '/' : '')), bytes: Buffer.concat([Buffer.from(mode + ' ' + name + '\0'), id]) };
  });
  entries.sort((a, b) => a.key.compare(b.key));
  return objectId('tree', Buffer.concat(entries.map(e => e.bytes))).toString('hex');
}

export function git(dir, ...args) {
  const network = args[0] === 'fetch' || (args.includes('read-tree') && args.includes('-u'));
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, timeout: 60000, maxBuffer: 32 * 1024 * 1024,
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, HOME: network ? homedir() : dir,
      GIT_CONFIG_GLOBAL: network ? process.env.GIT_CONFIG_GLOBAL : '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
      GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: 'https', GIT_LITERAL_PATHSPECS: '1' },
  });
}

export function trees(dir, rev) {
  const list = new Map();
  for (const row of git(dir, 'ls-tree', '-rtz', rev).split('\0')) {
    if (!row) continue;
    const tab = row.indexOf('\t');
    const [mode, , id] = row.slice(0, tab).split(' ');
    list.set(row.slice(tab + 1), { mode, id });
  }
  return list;
}

function pack(path) {
  const root = path.match(/^(?:.*\/)?skills\//)?.[0];
  const parent = dirname(dirname(path));
  return root || (parent === '.' ? '' : parent + '/');
}

function inspect(dir, source, entries, installed) {
  requireValue(source.split('/').length === 2 && source.split('/').every(s => slug.test(s)), 'Invalid GitHub source');
  for (const [name, s] of entries) {
    requireValue(s.sourceType === 'github' && slug.test(name) && sha.test(s.commit) && folderHash.test(s.skillFolderHash)
      && typeof s.skillPath === 'string' && manifest.test(s.skillPath) && s.skillPath.split('/').every(p => pathPart.test(p)),
    'Expected GitHub paths, commit and folder hashes in the global lock');
  }
  mkdirSync(dir);
  git(dir, 'init', '-q', '--bare');
  git(dir, 'remote', 'add', 'origin', 'https://github.com/' + source + '.git');
  const bases = [...new Set(entries.map(([, s]) => s.commit))];
  git(dir, 'fetch', '-q', '--depth=1', '--no-tags', '--filter=blob:none', 'origin', 'HEAD', ...bases);
  const commit = git(dir, 'rev-parse', 'FETCH_HEAD').trim();
  const files = trees(dir, commit);
  const previous = new Map(bases.map(rev => [rev, rev === commit ? files : trees(dir, rev)]));
  const roots = new Set(entries.map(([, s]) => pack(s.skillPath)));
  const skills = [];
  const tracked = new Set();
  for (const [name, s] of entries) {
    const path = s.skillPath;
    tracked.add(path);
    // The CLI may store a 64-character content digest. Compare Git trees at both exact commits.
    const folder = (tree, rev) => dirname(path) === '.' ? git(dir, 'rev-parse', rev + '^{tree}').trim() : tree.get(dirname(path))?.id;
    const hash = folder(files, commit);
    const baseline = folder(previous.get(s.commit), s.commit);
    requireValue(baseline && (!sha.test(s.skillFolderHash) || baseline === s.skillFolderHash), 'Lock differs from its Git revision');
    let status = !files.has(path) ? 'missing' : hash === baseline ? 'current' : 'changed';
    try {
      if (treeId(join(shared, name)) !== baseline) status = 'local-change';
    } catch { status = 'unreadable'; }
    skills.push({ name, source, path, commit, baseline, hash, status, ref: s.ref, installMode: s.installMode });
  }
  for (const path of files.keys()) {
    if (!manifest.test(path) || tracked.has(path) || dirname(path) === '.' || ![...roots].some(root => path.startsWith(root))) continue;
    const name = basename(dirname(path));
    const status = [...previous.values()].some(tree => tree.has(path)) ? 'available' : 'new';
    skills.push({ name, source, path, commit, hash: files.get(dirname(path))?.id,
      status: Object.hasOwn(installed, name) ? 'collision' : status });
  }
  return skills;
}

export function catalog(work, filter) {
  if (!lstatSync(lock, { throwIfNoEntry: false })) {
    return { skills: [], blocked: [{ reason: 'No global skills lock. Check project installs separately.' }] };
  }
  requireValue(lstatSync(lock).isFile(), 'Expected a regular global lock');
  const raw = readFileSync(lock);
  const { version, skills: installed } = JSON.parse(raw.toString());
  requireValue(version === 3 && installed && typeof installed === 'object' && !Array.isArray(installed),
    'Expected a version 3 global skills lock');
  const groups = new Map();
  for (const [name, s] of Object.entries(installed)) {
    requireValue(typeof s?.source === 'string' && s.source, 'Missing skill source');
    if (filter && filter !== s.source) continue;
    if (!groups.has(s.source)) groups.set(s.source, []);
    groups.get(s.source).push([name, s]);
  }
  requireValue(!filter || groups.size, 'Source not tracked in global lock');
  const skills = [];
  const blocked = [];
  for (const [source, entries] of groups) {
    try {
      skills.push(...inspect(join(work, digest(source)), source, entries, installed));
    } catch (error) {
      blocked.push({ source, reason: error.status !== undefined ? 'Git could not read HEAD or locked revisions' : error.message });
    }
  }
  return { skills, blocked, lockHash: digest(raw) };
}
