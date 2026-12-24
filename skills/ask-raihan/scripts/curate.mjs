#!/usr/bin/env node
import { closeSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { digest, inventory } from './inventory.mjs';

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function fields(value, allowed) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).every(key => allowed.includes(key)), 'Invalid fields. See references/setup.md');
}

function label(value) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && !/[\x00-\x1f]/.test(value);
}

function unique(list) {
  return Array.isArray(list) && new Set(list).size === list.length;
}

function validate(groups, excluded, ids) {
  const covered = new Set();
  requireValue(Array.isArray(groups) && unique(groups.map(g => g.job)), 'Duplicate or missing job');
  for (const group of groups) {
    fields(group, ['job', 'members', 'pick', 'why', 'trials', 'provisional']);
    const { job, members, pick, why, trials, provisional } = group;
    requireValue(label(job) && label(why) && unique(members) && members.includes(pick)
      && members.every(id => ids.has(id)), 'Expected job, why and an installed pick from unique members');
    for (const id of members) covered.add(id);
    if (members.length === 1) {
      requireValue(trials === undefined && provisional === undefined, 'Single provider needs no comparison');
    } else if (provisional !== undefined) {
      requireValue(label(provisional) && trials === undefined, 'Give one specific reason a comparison is pending');
    } else {
      requireValue(Array.isArray(trials) && trials.length && unique(trials.map(t => t.task)),
        'Overlapping providers for ' + job + ' need common trials or a provisional reason');
      const cases = trials.filter(t => t.when !== undefined || t.pick !== undefined);
      requireValue(cases.length < trials.length, 'The default pick for ' + job + ' needs its own trial');
      requireValue(unique(cases.map(t => t.when)) && cases.every(t => label(t.when) && t.pick !== pick
        && members.includes(t.pick)), 'Case winner needs its own when and a pick other than the default');
      for (const trial of trials) {
        fields(trial, ['task', 'criteria', 'results', 'when', 'pick']);
        const { task, criteria, results } = trial;
        requireValue(label(task) && label(criteria) && Array.isArray(results)
          && results.length === members.length && unique(results.map(r => r.id)), 'Incomplete comparison');
        for (const result of results) {
          fields(result, ['id', 'pass', 'observed']);
          requireValue(members.includes(result.id) && typeof result.pass === 'boolean' && label(result.observed),
            'Each candidate needs its own pass and observed result on the same task');
          requireValue(result.id !== (trial.pick ?? pick) || result.pass, 'A failed candidate cannot win');
        }
      }
    }
  }
  requireValue(Array.isArray(excluded), 'Expected excluded array');
  for (const row of excluded) {
    fields(row, ['id', 'why']);
    requireValue(ids.has(row.id) && !covered.has(row.id) && label(row.why), 'Invalid, duplicate or routed exclusion');
    covered.add(row.id);
  }
  requireValue(covered.size === ids.size, 'Incomplete review: ' + covered.size + '/' + ids.size + '. Classify all skills');
}

function readProfile(path) {
  let info;
  try { info = lstatSync(path); } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  requireValue(info.isFile(), 'Expected a regular profile file');
  const state = JSON.parse(readFileSync(path, 'utf8'));
  requireValue(state?.version === 1 && Array.isArray(state.skills) && unique(state.skills.map(s => s.id))
    && state.skills.every(s => label(s.id) && label(s.stamp)), 'Invalid profile, keep it for recovery');
  validate(state.groups, state.excluded, new Set(state.skills.map(s => s.id)));
  return state;
}

function run() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    agent: { type: 'string' }, plugin: { type: 'string', multiple: true, default: [] },
  } });
  const [action] = positionals;
  requireValue(positionals.length === 1 && ['scan', 'save', 'routes'].includes(action),
    'Usage: node curate.mjs scan|save|routes --agent <runtime> [--plugin name=/path/to/skills]');
  const patch = action === 'save' ? JSON.parse(readFileSync(0, 'utf8')) : null;
  const { skills, profile, baseProfile } = inventory(values.agent, values.plugin);
  const byId = new Map(skills.map(s => [s.id, s]));
  const lock = profile + '.lock';
  let fd;
  try {
    if (action === 'save') {
      mkdirSync(dirname(profile), { recursive: true, mode: 0o700 });
      fd = openSync(lock, 'wx', 0o600);
    }
    const state = readProfile(profile) ?? (profile !== baseProfile ? readProfile(baseProfile) : null);
    const previous = new Map((state?.skills || []).map(s => [s.id, s.stamp]));
    const snapshot = digest(JSON.stringify([profile, skills, state]));
    const current = id => byId.has(id) && previous.get(id) === byId.get(id).stamp;
    const changed = skills.filter(s => !current(s.id));
    const removed = [...previous.keys()].filter(id => !byId.has(id));
    const ready = !!state && !changed.length && !removed.length;
    const groups = state?.groups || [];
    const excluded = state?.excluded || [];
    if (action === 'routes') {
      const usable = groups.filter(g => g.members.every(current));
      if (!ready && !usable.length) return { status: 'setup-required', changed: changed.length, removed };
      const describe = id => {
        const { name, provider, scope, manual } = byId.get(id);
        return { id, name, provider, scope, manual };
      };
      const pending = ready ? undefined : { skills: changed.map(s => s.name).sort(), removed: removed.length,
        jobs: groups.filter(g => !usable.includes(g)).map(g => g.job) };
      return { status: ready ? 'ready' : 'refresh-needed', total: skills.length, pending, routes: usable.map(g => ({
        job: g.job, pick: describe(g.pick), why: g.why,
        basis: g.provisional ? 'provisional' : g.trials ? 'compared' : 'single',
        cases: g.trials?.some(t => t.pick) ? g.trials.filter(t => t.pick).map(t => ({ when: t.when,
          pick: describe(t.pick), why: t.results.find(r => r.id === t.pick).observed })) : undefined,
        pending: g.provisional, alternatives: g.members.filter(id => id !== g.pick &&
          !g.trials?.some(t => !t.pick && t.results.some(r => r.id === id && !r.pass))).map(describe),
      })) };
    }
    if (action === 'scan') {
      return { snapshot, profile, ready, total: skills.length, removed,
        skills: skills.map(({ stamp, ...s }) => ({ ...s, review: !current(s.id) })),
        groups: groups.map(({ job, members, pick, why, provisional }) =>
          ({ job, members, pick, why, provisional, review: !members.every(current) })), excluded };
    }

    fields(patch, ['snapshot', 'groups', 'excluded', 'drop']);
    requireValue(patch.snapshot === snapshot, 'Stale profile or inventory. Scan again');
    const { groups: updates, excluded: skips = [], drop = [] } = patch;
    requireValue(Array.isArray(updates) && Array.isArray(skips) && unique(drop)
      && drop.every(job => groups.some(g => g.job === job)), 'Invalid update');
    const keep = groups.filter(g => g.members.every(current) && !drop.includes(g.job)
      && !updates.some(u => u.job === g.job));
    const nextGroups = [...keep, ...updates];
    const nextExcluded = [...excluded.filter(e => current(e.id)
      && !skips.some(s => s.id === e.id) && !updates.some(g => g.members.includes(e.id))), ...skips];
    validate(nextGroups, nextExcluded, byId);
    const next = { version: 1, skills: skills.map(({ id, stamp }) => ({ id, stamp })),
      groups: nextGroups, excluded: nextExcluded };
    writeFileSync(fd, JSON.stringify(next, null, 2) + '\n');
    closeSync(fd);
    renameSync(lock, profile);
    fd = undefined;
    return { status: 'saved', total: skills.length, jobs: nextGroups.length, excluded: nextExcluded.length,
      compared: nextGroups.filter(g => g.trials).length, provisional: nextGroups.filter(g => g.provisional).length };
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch (error) { if (error.code !== 'EBADF') throw error; }
      unlinkSync(lock);
    }
  }
}

try { console.log(JSON.stringify(run())); } catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
