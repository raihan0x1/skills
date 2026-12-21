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
} finally {
  await browser.close();
}
