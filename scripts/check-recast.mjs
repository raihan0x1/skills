import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { runWorkflowTests } from './test-recast-flow.mjs';
import { runRecastCoreTests } from './test-recast-core.mjs';

const run = (...args) => execFileSync(process.execPath, args, { encoding: 'utf8' });
const dir = 'skills/recast/scripts';
await runRecastCoreTests();

const probe = run(dir + '/dom-audit.mjs', '--print');
const browser = await chromium.launch();
try {
  await runWorkflowTests(browser, probe);
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      // Emulate opposing OS appearance (e.g. dark OS on light app) to test theme isolation in fixtures.
      await page.emulateMedia({ colorScheme: theme === 'light' ? 'dark' : 'light' });
      const audit = () => page.evaluate(probe);
      const has = async id => (await audit()).issues.some(issue => issue.id === id);
      await page.setContent(`<style>
        body {color-scheme:${theme}; background:Canvas; color:CanvasText}
        select,button {box-sizing:border-box; height:40px; background:Canvas; color:CanvasText}
        button {display:flex; align-items:center; gap:8px}
        [role=listbox] {background:Canvas; color:CanvasText}
      </style>
      <table><tbody>${'<tr><td>Item</td></tr>'.repeat(11)}</tbody></table>
      <div><label>Rows <select aria-label="Rows per page" style="width:44px;padding:0 6px;font:11px monospace">
        <option>10</option><option selected>20</option><option>50</option>
      </select></label> 1 / 1</div>`);
      assert(await has('page-size-spacing'), 'cramped native Rows 20 passed');
      const select = page.locator('select');
      // Fixture vs native distinction: widening to 80px clears spacing, but headless Chromium cannot
      // inspect real OS popup contrast/theme, so the native OS review must remain pending.
      await select.evaluate(el => el.style.width = '80px');
      const wideNative = await audit();
      assert.equal(wideNative.pass, true);
      assert.equal(wideNative.reviews.length, 1);
      assert.match(wideNative.reviews[0], /native.*target OS.*contrast/i);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Alt+ArrowDown');
      assert(await select.evaluate(el => el.matches(':open')));
      assert.equal((await audit()).reviews.length, 1);
      // Headless Chromium does not render or route Escape to the real OS popup; Escape/open-contrast are verified on the DOM Select fixture below.
      assert(await select.evaluate(el => el.matches(':focus-visible')));
      await page.keyboard.press('Tab');
      assert(await select.evaluate(el => !el.matches(':open')));
      await page.evaluate(() => document.querySelector('tr').remove());
      assert(await has('mini-table-pagination'));
      await select.evaluate(el => el.setAttribute('aria-label', 'Sort order'));
      assert.equal((await audit()).reviews.length, 0);
      await select.evaluate(el => el.parentElement.remove());
      await page.evaluate(() => {
        document.body.insertAdjacentHTML('beforeend', `
          <div data-pagination><button role="combobox" aria-label="Rows per page"
            aria-expanded="false" aria-controls="sizes"><span>20</span><svg aria-hidden="true" width="16" height="16"><path d="M3 5l5 5 5-5" stroke="currentColor" fill="none"/></svg></button></div>
          <div hidden id="sizes" role="listbox" aria-label="Rows per page">
            <div role="option" id="small" aria-selected="false">10</div>
            <div role="option" id="large" aria-selected="true">20</div>
          </div>`);
        const trigger = document.querySelector('button');
        const popup = document.getElementById('sizes');
        trigger.onkeydown = event => {
          if (event.key === 'ArrowDown') {
            popup.hidden = false;
            trigger.ariaExpanded = 'true';
            trigger.setAttribute('aria-activedescendant', 'small');
          } else if (event.key === 'Escape' || event.key === 'Enter') {
            event.preventDefault();
            if (event.key === 'Enter') {
              trigger.firstChild.textContent = '10';
              popup.firstElementChild.ariaSelected = 'true';
              popup.lastElementChild.ariaSelected = 'false';
            }
            popup.hidden = true;
            trigger.ariaExpanded = 'false';
            trigger.removeAttribute('aria-activedescendant');
          }
        };
      });
      const trigger = page.locator('button');
      await trigger.evaluate(el => el.style.gap = '2px');
      assert(await has('page-size-spacing'));
      await trigger.evaluate(el => el.style.gap = '');
      assert((await audit()).reviews.some(message => message.includes('rerun')));
      await page.keyboard.press('Tab');
      const focused = () => trigger.evaluate(el => el.matches(':focus-visible'));
      assert(await focused());
      await page.keyboard.press('ArrowDown');
      const popup = page.getByRole('listbox');
      assert(await popup.isVisible());
      await popup.evaluate(el => el.style.colorScheme = getComputedStyle(el).colorScheme === 'dark' ? 'light' : 'dark');
      assert(await has('page-size-popup-theme'));
      await popup.evaluate(el => el.style.colorScheme = '');
      const selected = popup.getByRole('option', { selected: true });
      await selected.evaluate(el => el.style.color = 'Canvas');
      assert(await has('page-size-option-contrast'));
      await selected.evaluate(el => el.style.color = '');
      await selected.evaluate(el => el.style.opacity = '0.5');
      assert((await audit()).reviews.some(message => message.includes('option contrast')));
      await selected.evaluate(el => el.style.opacity = '');
      // Unlike native <select>, an open themed project Select fixture clears both issues and reviews.
      assert.deepEqual((await audit()).issues, []);
      assert.deepEqual((await audit()).reviews, []);
      await page.keyboard.press('Escape');
      assert(await focused() && !await popup.isVisible());
      assert.equal(await trigger.innerText(), '20');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      assert(await focused() && !await popup.isVisible());
      assert.equal(await trigger.innerText(), '10');
      assert.deepEqual((await audit()).issues, []);
      console.log(theme, width, 'pagination passed');
      await page.close();
    }
  }

  // Regression tests for Recast v9 DOM audit gates (AA text contrast, switch mobile hit-target, unloaded webfonts, stuck opacity:0 reveal)
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const audit = () => page.evaluate(probe);
    const has = async (id) => (await audit()).issues.some((issue) => issue.id === id);

    // 1. Low-contrast dark-mode muted subtitle + undersized mobile switch + stuck reveal
    await page.setContent(`<style>
      body { margin: 0; background: #0f172a; color: #f8fafc; font: 14px/1.5 system-ui, sans-serif; }
      #sub { color: #475569; font-size: 13px; }
      #sw { position: relative; width: 22px; height: 20px; padding: 0; border: 0; background: #334155; color: #f8fafc; }
      #reveal { opacity: 0; min-height: 120px; padding: 16px; }
      dialog { opacity: 0; }
    </style>
    <main>
      <h1>Journal</h1>
      <p id="sub">Executed trades and 30-day PnL strip.</p>
      <button id="sw" role="switch" aria-checked="false" aria-label="Auto refresh"></button>
      <section id="reveal"><h2>Portfolio section</h2></section>
      <dialog><p>Closed dialog must not trigger stuck reveal</p></dialog>
    </main>`);
    assert(await has('low-contrast-text'), 'washed-out dark muted subtitle passed');
    assert(await has('undersized-hit-targets'), 'undersized mobile switch passed');
    assert(await has('stuck-hidden-reveal'), 'in-viewport opacity:0 section passed');

    // Fix all 3 defects and confirm clean pass (closed <dialog> must NOT false-positive)
    await page.addStyleTag({ content: `
      #sub { color: #cbd5e1; }
      #sw::after { content: ""; position: absolute; inset: -12px; width: 44px; height: 44px; }
      #reveal { opacity: 1; }
    ` });
    const fixed = await audit();
    assert.deepEqual(fixed.issues, [], `expected 0 issues after fixes, got ${JSON.stringify(fixed.issues)}`);

    // 2. Dark-mode thin antialiased moderate-contrast advisory review
    await page.addStyleTag({ content: `
      #sub { color: #7c8aa0; font-size: 13px; font-weight: 400; -webkit-font-smoothing: antialiased; }
    ` });
    const thinReview = await audit();
    assert.equal(thinReview.pass, true);
    assert(thinReview.reviews.some((m) => /antialiased/i.test(m)), 'expected dark antialiased advisory review');

    // 3. Unloaded / broken @font-face webfont detection
    await page.setContent(`<style>
      @font-face { font-family: 'BrokenPreviewFont'; src: url('data:font/woff2;base64,invalid'); }
      body { margin: 0; background: #0f172a; color: #f8fafc; font-family: 'BrokenPreviewFont', sans-serif; }
    </style><main><h1>Heading</h1></main>`);
    await page.evaluate(() => document.fonts.ready);
    assert(await has('unloaded-webfonts'), 'broken @font-face passed');

    // 4. Hand-coded large SVG hero using generic OS system fonts vs small icon / custom font chart
    await page.setViewportSize({ width: 1100, height: 600 });
    await page.setContent(`<style>body { margin: 0; background: #0d1117; }</style>
      <svg viewBox="0 0 980 254" width="980" height="254">
        <rect width="980" height="254" fill="#151412"/>
        <text x="38" y="100" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="30" fill="#f3efe6">Generic SVG Hero</text>
      </svg>`);
    assert(await has('svg-system-font-hero'), 'system-font SVG hero passed');
    await page.setContent(`<style>body { margin: 0; background: #0d1117; }</style>
      <svg viewBox="0 0 980 254" width="980" height="254">
        <rect width="980" height="254" fill="#151412"/>
        <text x="38" y="100" font-family="system-ui, sans-serif" font-size="12" fill="#f3efe6">Chart axis label</text>
      </svg>`);
    assert.equal(await has('svg-system-font-hero'), false, 'small chart axis label false-positived');

    console.log('v9+ DOM audit gates (text contrast, switch hit-target, stuck reveal, dark antialiased review, unloaded webfonts, svg-system-font-hero) passed');
    await page.close();
  }
} finally {
  await browser.close();
}
