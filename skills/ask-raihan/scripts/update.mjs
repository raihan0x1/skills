import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { digest } from './inventory.mjs';
import { folderHash, lock, requireValue, shared, treeId } from './catalog.mjs';

export const agents = ['antigravity', 'claude-code', 'codex', 'opencode'];
const links = new Map([['antigravity', '.gemini/config/skills'], ['claude-code', '.claude/skills']]);
const stat = file => lstatSync(file, { throwIfNoEntry: false });
const text = value => typeof value === 'string' && value.trim().length && !/[\x00-\x1f]/.test(value);

function select(audit, input, options) {
  const { snapshot, candidates, scanned, blocked } = audit;
  requireValue(input?.snapshot === snapshot, 'Stale audit. Audit the current selection again');
  requireValue(!blocked.length && scanned === candidates.length, 'Blocked or incomplete audit. Inspect the reports');
  const reviews = input.reviews;
  requireValue(Array.isArray(reviews) && reviews.length === candidates.length &&
    new Set(reviews.map(r => r.name)).size === candidates.length, 'Incomplete review. Cover every candidate once');
  return candidates.filter(c => {
    const review = reviews.find(r => r.name === c.name);
    requireValue(review && [review.security, review.dependencies, review.overlap, review.why].every(text),
      'Record security, dependencies, overlap and why for each candidate');
    if (review.decision === 'keep') return false;
    requireValue(!c.ref && c.installMode !== 'copy', 'Leave pinned or copied skills unchanged');
    const change = !options.add && c.status === 'changed' && review.decision === 'update';
    const add = ['new', 'available'].includes(c.status) && review.decision === 'add' &&
      options.add && options.skill === c.name;
    requireValue(change || add, 'Only installed changes or an explicitly named --add are eligible');
    if (change || review.overlap !== 'none') {
      const trial = review.trial;
      requireValue(trial?.wins === true && [trial.task, trial.criteria, trial.incumbent, trial.candidate].every(text)
        && trial.incumbent.trim() !== trial.candidate.trim(), 'A winning comparison needs distinct observations');
    }
    return true;
  });
}

// Let the CLI resolve the exact path and revision in a disposable home before touching the active collection.
function prepare(work, candidate) {
  const { source, commit, path, name, hash } = candidate;
  const home = mkdtempSync(join(work, 'install-'));
  const target = dirname(path) === '.' ? source + '@' + commit :
    'https://github.com/' + source + '/tree/' + commit + '/' + dirname(path);
  try {
    execFileSync('npx', ['--offline', '--no-install', 'skills', 'add', target, '--skill', name, '-g',
      '-a', ...agents, '--symlink', '-y', '--no-config', '--no-telemetry'], {
      cwd: home, env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home, CI: '1',
        npm_config_cache: process.env.npm_config_cache || join(homedir(), '.npm'), GIT_TERMINAL_PROMPT: '0' },
      stdio: 'pipe', timeout: 120000,
    });
  } catch {
    throw new Error('Skills CLI could not stage ' + name + '. Check the cached CLI and repository access');
  }
  const staged = join(home, '.agents', 'skills', name);
  const receipt = JSON.parse(readFileSync(join(home, '.agents', '.skill-lock.json'), 'utf8'));
  const entry = receipt.skills?.[name];
  requireValue(receipt.version === 3 && entry?.source === source && entry.sourceType === 'github' &&
    entry.commit === commit && entry.skillPath === path && folderHash.test(entry.skillFolderHash) &&
    (entry.skillFolderHash.length === 64 || entry.skillFolderHash === hash) && treeId(staged) === hash,
  'Staged install does not match the audited GitHub folder');
  return { staged, entry, name, hash, baseline: candidate.baseline };
}

function publish(work, ready, lockHash, options) {
  const mutex = lock + '.lock';
  const undo = [];
  const token = process.pid + ':' + work;
  writeFileSync(mutex, token, { flag: 'wx', mode: 0o600 });
  let backup;
  try {
    const raw = readFileSync(lock);
    requireValue(digest(raw) === lockHash && lstatSync(lock).isFile() && lstatSync(shared).isDirectory(),
      'Global lock or skills directory changed during staging');
    const state = JSON.parse(raw.toString());
    const backups = join(dirname(lock), 'ask-raihan');
    mkdirSync(backups, { recursive: true, mode: 0o700 });
    requireValue(lstatSync(backups).isDirectory(), 'Expected a local backup directory');
    backup = mkdtempSync(join(backups, 'backup-'));
    writeFileSync(join(backup, '.skill-lock.json'), raw, { flag: 'wx', mode: 0o600 });
    for (const { name, staged, entry, hash, baseline } of ready) {
      const dest = join(shared, name);
      const previous = Object.hasOwn(state.skills, name) ? state.skills[name] : null;
      if (previous) {
        requireValue(previous.installMode !== 'copy' && treeId(dest) === baseline,
          'Edited or copied skill: ' + name);
        const saved = join(backup, name);
        renameSync(dest, saved);
        undo.push(() => renameSync(saved, dest));
        requireValue(treeId(saved) === baseline, 'Local edits during replacement');
        state.skills[name] = { ...previous, commit: entry.commit, skillFolderHash: hash, updatedAt: new Date().toISOString() };
      } else {
        requireValue(!stat(dest), 'Destination already exists');
        // The commit pin protects this transfer. Future checks still follow the provider's default branch.
        delete entry.ref;
        state.skills[name] = entry;
      }
      renameSync(staged, dest);
      undo.push(() => renameSync(dest, staged));
      requireValue(treeId(dest) === hash, 'Installed bytes changed');
      if (!previous) {
        for (const agent of new Set([options.agent, ...options.link])) {
          if (!links.has(agent)) continue;
          const root = join(homedir(), links.get(agent));
          mkdirSync(root, { recursive: true });
          requireValue(lstatSync(root).isDirectory(), 'Expected a local agent skills directory');
          const link = join(root, name);
          symlinkSync(relative(root, dest), link, 'dir');
          undo.push(() => unlinkSync(link));
        }
      }
    }
    const next = join(work, 'next.json');
    writeFileSync(next, JSON.stringify(state, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    requireValue(lstatSync(lock).isFile() && digest(readFileSync(lock)) === lockHash &&
      readFileSync(mutex, 'utf8') === token, 'Concurrent global lock change');
    renameSync(next, lock);
    return { status: 'setup-required', updated: ready.map(r => r.name), backup };
  } catch (error) {
    for (const restore of undo.reverse()) {
      try { restore(); } catch { throw new Error('Restore interrupted. Recover from ' + backup); }
    }
    throw error;
  } finally {
    if (stat(mutex)?.isFile() && readFileSync(mutex, 'utf8') === token) unlinkSync(mutex);
  }
}

export function update(report, audit, input, options) {
  const choices = select(audit, input, options);
  if (!choices.length) return { status: 'unchanged', updated: [] };
  const work = mkdtempSync(join(dirname(lock), '.ask-update-'));
  try {
    const ready = choices.map(c => prepare(work, c));
    return publish(work, ready, report.lockHash, options);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
