#!/usr/bin/env node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { catalog, requireValue, slug } from './catalog.mjs';
import { audit } from './audit.mjs';
import { agents, update } from './update.mjs';

function run() {
  const { positionals, values, tokens } = parseArgs({ allowPositionals: true, tokens: true, options: {
    source: { type: 'string' }, skill: { type: 'string' },
    agent: { type: 'string' }, plugin: { type: 'string', multiple: true, default: [] },
    add: { type: 'boolean' }, link: { type: 'string', multiple: true, default: [] },
  } });
  const [action] = positionals;
  requireValue(positionals.length === 1 && ['check', 'audit', 'update'].includes(action),
    'Usage: maintain.mjs check|audit|update [--agent codex] [--source owner/repo] [--skill name]');
  for (const name of ['source', 'skill', 'agent', 'add']) {
    requireValue(tokens.filter(t => t.kind === 'option' && t.name === name).length <= 1, 'Duplicate --' + name);
  }
  requireValue(values.source === undefined || values.source.split('/').length === 2 &&
    values.source.split('/').every(part => slug.test(part)), 'Expected --source owner/repo');
  requireValue(values.skill === undefined || slug.test(values.skill), 'Expected --skill name');
  requireValue(action !== 'check' || (values.skill === undefined && values.agent === undefined && !values.plugin.length),
    'check accepts only --source');
  requireValue(!values.add || (action === 'update' && values.skill), 'Use update --add with --skill name');
  requireValue(!values.link.length || values.add, 'Use --link only with --add');
  requireValue(action === 'check' || agents.includes(values.agent), 'Use --agent ' + agents.join('|'));
  requireValue(values.link.every(name => agents.includes(name)), 'Unknown agent for --link');
  const input = action === 'update' ? JSON.parse(readFileSync(0, 'utf8')) : null;
  const work = mkdtempSync(join(tmpdir(), 'ask-raihan-'));
  let output;
  try {
    const report = catalog(work, values.source);
    if (action === 'check') return report;
    output = mkdtempSync(join(action === 'audit' ? tmpdir() : work, 'ask-audit-'));
    const result = audit(work, output, report, values);
    return action === 'audit' ? result : update(report, result, input, values);
  } catch (error) {
    if (output && action === 'audit') rmSync(output, { recursive: true, force: true });
    throw error;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

try { console.log(JSON.stringify(run())); } catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
