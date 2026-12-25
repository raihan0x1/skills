#!/usr/bin/env node
// SessionStart hook: emits a compact (<2KB) codebase map of existing exports for the active workspace.
import { resolve } from 'node:path';
import { buildCodebaseMap } from '../scripts/codebase-map.mjs';
import { emitSessionContext, parseEvent, readHookPayload } from './lib.mjs';

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isCli) {
  try {
    const ev = parseEvent(readHookPayload());
    const isAgy = ev ? ev.isAntigravity : false;
    const cwd = ev ? ev.cwd : process.cwd();
    const map = buildCodebaseMap(cwd);
    emitSessionContext(isAgy, map);
  } catch {
    process.stdout.write('{}\n');
  }
}
