import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserCommand } from '../skills/recast/scripts/preview.mjs';
import { evaluateQualityGate } from '../skills/recast/scripts/privacy-gate.mjs';

export async function runWorkflowTests(browser, probe) {
  const root = mkdtempSync(join(tmpdir(), 'recast-flow-'));
  const scripts = resolve('skills/recast/scripts');
  const run = (script, ...args) => spawnSync(process.execPath, [join(scripts, script + '.mjs'), ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, CI: 'true' },
  });
  const page = await browser.newPage();
  try {
    const dir = join(root, '.recast/mockups/review #1/r01');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'index.html');
    const button = '<!doctype html><title>Settings</title><button style="padding:16px" id="save">Save</button>';
    writeFileSync(file, button);
    const { url, status } = JSON.parse(run('preview', file, '--describe').stdout);
    assert.equal(status, 'link-only');
    assert.equal(fileURLToPath(url), realpathSync(file));
    assert.match(url, /review%20%231/);
    assert.equal(JSON.parse(run('preview', file).stdout).status, 'link-only');
    assert.deepEqual(browserCommand(url, 'win32', {}), ['rundll32.exe', 'url.dll,FileProtocolHandler', url]);
    assert.deepEqual(browserCommand(url, 'darwin', {}), ['open', url]);
    assert.deepEqual(browserCommand(url, 'linux', { DISPLAY: ':0' }), ['xdg-open', url]);
    assert.equal(browserCommand(url, 'linux', {}), null);
    assert.equal(browserCommand(url, 'darwin', { SSH_CONNECTION: 'remote' }), null);
    const outside = join(root, 'other.html');
    writeFileSync(outside, button);
    symlinkSync(outside, join(dir, 'escape.html'));
    assert.equal(run('preview', join(dir, 'escape.html'), '--describe').status, 2);
    writeFileSync(join(dir, 'empty.html'), '');
    assert.equal(run('preview', join(dir, 'empty.html'), '--describe').status, 2);

    const snapshot = join(root, 'wiring.json');
    const scan = (...args) => run('slop-scan', dir, ...args, '--json');
    assert.equal(scan('--before', snapshot).status, 0);
    const original = readFileSync(snapshot, 'utf8');
    assert.equal(scan('--kept', snapshot).status, 0);
    assert.notEqual(scan('--before', join(root, 'bad'), '--kept', snapshot).status, 0);
    writeFileSync(join(root, 'invalid'), '{}');
    assert.notEqual(scan('--kept', join(root, 'invalid')).status, 0);

    const report = verdict => {
      const evidence = join(root, 'qa.json');
      writeFileSync(evidence, JSON.stringify(verdict));
      const result = run('example-vault', 'check-quality', '--evidence', evidence, '--json');
      const summary = JSON.parse(result.stdout);
      assert.equal(result.status, summary.eligible ? 0 : 1);
      assert.doesNotMatch(result.stdout, /Settings|name after reload/);
      return summary.verdict;
    };
    const evidence = {
      dom_audit_pass: true, dom_issues_count: 0, unresolved_reviews_count: 0,
      wiring_dropped: 0, wave2_pileup_files: 0, project_checks_pass: true,
      rendered_ui_pass: true, accessibility_pass: true, responsive_pass: true, performance_pass: true,
    };
    assert.equal(report({ ...evidence, critic_verdict: 'ship', visual_gate_verdict: 'PASS_DEFECT_GATE' }), 'UNVERIFIED');
    for (const working of [false, true]) {
      writeFileSync(file, button + (working ? `<script>
        if (localStorage.name) document.title = localStorage.name;
        document.querySelector('#save').onclick = () => { localStorage.name = 'Updated' };
      </script>` : ''));
      await page.goto(url);
      assert.equal((await page.evaluate(probe)).pass, true);
      await page.getByRole('button', { name: 'Save' }).click();
      await page.reload();
      const observed = await page.title();
      const flow = { action: 'Save name', expected: 'Updated name after reload', observed, pass: observed === 'Updated' };
      assert.equal(flow.pass, working);
      assert.equal(report({ ...evidence, flows: [flow] }), working ? 'PASS' : 'FAIL');
      const qa = partial => evaluateQualityGate({ ...evidence, flows: [flow], ...partial }).verdict;
      assert.equal(qa({ blocked: ['OS menu'] }), working ? 'BLOCKED' : 'FAIL');
      if (working) {
        for (const partial of [{ unresolved_reviews_count: 1 }, { blocked: null }, { unverified: ['native'] },
          { flows: [{ ...flow, observed: ' ' }] }, { flows: [null] }, { rendered_ui_pass: 'true' }]) {
          assert.equal(qa(partial), 'UNVERIFIED');
        }
        assert.equal(qa({ flows: [flow, { ...flow, pass: false }] }), 'FAIL');
      }
    }
    writeFileSync(file, button.replace('id="save"', ''));
    assert.notEqual(scan('--before', snapshot).status, 0);
    assert.equal(readFileSync(snapshot, 'utf8'), original);
    const dropped = scan('--kept', snapshot);
    assert.equal(dropped.status, 1);
    assert.deepEqual(JSON.parse(dropped.stdout).kept_check.dropped.ids, ['save']);
    console.log('[preview, preserved wiring, live Save outcome and QA verdicts] OK');
  } finally {
    await page.close();
    rmSync(root, { recursive: true, force: true });
  }
}
