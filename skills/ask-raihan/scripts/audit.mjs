import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { digest, inventory } from './inventory.mjs';
import { git, pathPart, requireValue, shared, slug, treeId, trees } from './catalog.mjs';

function stage(repo, candidate, dir) {
  const { name, hash } = candidate;
  requireValue(candidate.path.split('/').every(part => pathPart.test(part)), 'Unsupported upstream path');
  const files = trees(repo, hash);
  for (const [path, { mode }] of files) {
    requireValue(['100644', '100755', '040000'].includes(mode) &&
      !path.split('/').some(p => !p || /^\.\.?$|^\.git$|[\\:\x00-\x1f]/i.test(p)),
    'Unexpected file type or path. Inspect the upstream tree manually');
  }
  mkdirSync(dir);
  git(repo, 'read-tree', '--empty');
  git(repo, '--work-tree=' + dir, 'read-tree', '--reset', '-u', hash);
  requireValue(treeId(dir) === hash, 'Staged files differ from the upstream tree');
  const body = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  const header = body.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)?.[1];
  const names = header?.match(/^name:.*$/gm);
  requireValue(names?.length === 1 && names[0].match(/^name:[ \t]*[\x27\x22]?([\w.-]+)[\x27\x22]?[ \t]*(?:#.*)?$/)?.[1] === name,
    'Missing, ambiguous or renamed skill manifest');
  return [...files].filter(([, f]) => f.mode !== '040000').map(([path]) => path);
}

function scan(dir, report, files) {
  const result = spawnSync('skillspector', ['scan', dir, '--no-llm', '--format', 'json'], {
    encoding: 'utf8', timeout: 120000, maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.stdout) writeFileSync(report, result.stdout, { flag: 'wx', mode: 0o600 });
  requireValue(result.status === 0 && result.stdout, 'SkillSpector failed. Inspect its report');
  const data = JSON.parse(result.stdout);
  const coverage = data.analysis_completeness;
  requireValue(data.execution_successful === true && data.metadata?.llm_requested === false &&
    realpathSync(data.skill.source) === realpathSync(dir) && typeof coverage?.is_complete === 'boolean' &&
    coverage.total_components > 0 && Number.isInteger(coverage.scanned_components) &&
    data.components?.length === coverage.total_components && data.components.some(f => f.path === 'SKILL.md') &&
    Array.isArray(data.issues), 'Incomplete SkillSpector report');
  const severity = data.risk_assessment?.max_issue_severity;
  const findings = data.issues.map(i => i.severity);
  requireValue([severity, ...findings].every(s => ['NONE', 'INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(s)),
    'Unknown SkillSpector severity');
  const inspected = new Set(data.components.map(c => c.path));
  const complete = coverage.is_complete && coverage.scanned_components === coverage.total_components &&
    files.every(path => inspected.has(path));
  const high = [severity, ...findings].some(s => ['HIGH', 'CRITICAL'].includes(s));
  const evidence = digest(JSON.stringify(data.issues.map(i => [i.severity, i.id, i.location, i.match_fingerprint])));
  return { severity, issues: findings.length, high, complete, evidence };
}

export function audit(work, output, report, options) {
  const { agent, plugin, skill } = options;
  const { skills, profile } = inventory(agent, plugin);
  const targets = report.skills.filter(s => skill ? s.name === skill : ['changed', 'new'].includes(s.status));
  const blocked = [...report.blocked];
  if (skill && (targets.length || !blocked.length)) {
    requireValue(targets.length === 1, 'Expected one matching skill. Check the source and name');
  }
  const candidates = [];
  let scanned = 0;
  for (const target of targets) {
    const { name, source, status } = target;
    const row = { ...target };
    candidates.push(row);
    try {
      requireValue(slug.test(name) && targets.filter(t => t.name === name).length === 1,
        'Invalid or ambiguous skill name. Narrow the source');
      requireValue(['changed', 'new', 'available', 'current'].includes(status), 'Cannot audit ' + status);
      if (['available', 'new'].includes(status)) {
        requireValue(!skills.some(s => s.name === name) && !lstatSync(join(shared, name), { throwIfNoEntry: false }),
          'Name already in use');
      }
      row.dir = join(output, name);
      row.report = join(output, name + '.json');
      const files = stage(join(work, digest(source)), target, row.dir);
      Object.assign(row, scan(row.dir, row.report, files));
      scanned++;
      const problems = [];
      if (!row.complete) problems.push('Incomplete SkillSpector coverage');
      if (row.high) problems.push('HIGH or CRITICAL finding. Trace it in source');
      if (problems.length) blocked.push({ name, source, reason: problems.join('. ') });
    } catch (error) {
      blocked.push({ name, source, reason: error.status !== undefined ? 'Git could not stage this revision' : error.message });
    }
  }
  const state = lstatSync(profile, { throwIfNoEntry: false });
  requireValue(!state || state.isFile(), 'Expected a regular profile');
  const snapshot = digest(JSON.stringify([report.lockHash, agent, plugin, profile, state && digest(readFileSync(profile)),
    skills, targets, candidates.map(c => [c.severity, c.complete, c.evidence])]));
  return { snapshot, output, scanned, candidates, blocked };
}
