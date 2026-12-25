import { execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { runWorkflowTests } from './test-recast-flow.mjs';
import { runRecastCoreTests } from './test-recast-core.mjs';

const run = (...args) => execFileSync(process.execPath, args, { encoding: 'utf8' });
const dir = 'skills/recast/scripts';
await runRecastCoreTests();

// page-check: one page that breaks every check it adds, and one that moves but does it properly.
const pageDir = mkdtempSync(join(tmpdir(), 'recast-page-check-'));
const pageCheck = (name, html) => new Promise((done) => {
  const file = join(pageDir, name);
  writeFileSync(file, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Fixture</title>${html}</html>`);
  let out = '';
  const child = spawn(process.execPath, [dir + '/page-check.mjs', file, '--json']);
  child.stdout.on('data', (chunk) => (out += chunk));
  child.on('close', (code) => done({ code, ids: new Set(JSON.parse(out).problems.map((p) => p.id)) }));
});
const spin = '@keyframes spin { to { rotate: 1turn } } i { display: block; width: 40px; height: 40px; background: #06c }';
const [broken, sound] = await Promise.all([
  pageCheck('broken.html', `<style>${spin} i { animation: spin 2s linear infinite } h1 { width: 100px; font-size: 60px }</style>
    <h1>Unbreakable</h1><div style="width:2200px">wide</div><i></i><button style="height:20px">Go</button>
    <script>const loop = () => requestAnimationFrame(loop); loop(); addEventListener('resize', loop); missing()</script>`),
  pageCheck('sound.html', `<style>${spin} @media (prefers-reduced-motion: no-preference) { i { animation: spin 2s linear infinite } }
    button { min-width: 88px; height: 48px; background: #fff; color: #111; border: 2px solid #111 }</style>
    <h1>Steady</h1><i></i><button>Pause</button>`),
]);
rmSync(pageDir, { recursive: true });
for (const id of ['sideways-scroll', 'text-outside-its-box', 'small-touch-target', 'moves-with-reduced-motion', 'no-pause-control', 'resize-adds-loops', 'page-error']) {
  assert(broken.ids.has(id), `page-check missed ${id}`);
}
assert.equal(broken.code, 1);
assert.deepEqual([...sound.ids], [], 'page-check must stay silent on a sound page');
assert.equal(sound.code, 0);
console.log('page-check (widths, text, touch, motion, resize, errors) passed');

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

    // 5. Content that is painted away: broken CSS images, and marked art that is hidden, shifted or covered
    await page.setViewportSize({ width: 1000, height: 700 });
    const svgUri = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9'%3E%3Cpath d='M0 0h9v9H0z'/%3E%3C/svg%3E";
    const scene = async (css = '', marker = 'data-must-see="lantern"') => {
      await page.setContent(`<style>
        body { margin: 0; background: #fff; color: #111; }
        .scene { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
        .scene svg { display: block; width: 100%; height: 100%; }
        main { position: relative; width: 360px; min-height: 700px; background: #fff; }
        .bubble { padding: 16px; background: #eee; -webkit-mask-box-image: url("${svgUri}") 3 fill; }
        .icon { width: 20px; height: 20px; background: linear-gradient(#111, #111); mask: url(#cut); }
        ${css}
      </style>
      <div class="scene" ${marker}><svg viewBox="0 0 1000 700"><mask id="cut"><rect width="20" height="20" fill="#fff"/></mask><rect width="1000" height="700" fill="#cde"/><circle cx="800" cy="350" r="90" fill="#d80"/></svg></div>
      <main><p class="bubble">Where did the lantern go?</p><div class="icon"></div></main>`);
      return audit();
    };
    const clean = await scene();
    assert.deepEqual([clean.issues, clean.reviews], [[], []], 'intact scene and valid masks must stay quiet');
    const brokenImage = (result) => result.issues.find((issue) => issue.id === 'unloaded-css-image')?.detail ?? '';
    assert.match(brokenImage(await scene('.bubble { -webkit-mask-box-image: url("%3Csvg") 3 fill; }')), /mask.*p\.bubble/, 'bubble hidden by a broken mask passed');
    assert.match(brokenImage(await scene('.icon::before { content: ""; background: url("data:image/png;base64,AAAA"); }')), /background.*div\.icon::before/, 'broken pseudo-element background passed');
    for (const [css, expected] of [
      ['.scene { visibility: hidden; }', /lantern.*hidden/],
      ['.scene svg { transform: translateX(60%); }', /lantern.*visible/],
      ['main { width: 940px; }', /lantern.*visible/],
    ]) {
      const { pass, reviews } = await scene(css);
      assert.equal(pass, true);
      assert(reviews.some((message) => expected.test(message)), `marked art passed silently with ${css}`);
      assert.deepEqual((await scene(css, '')).reviews, [], 'unmarked art must not be guessed at');
    }
    assert.deepEqual((await scene('main { width: 940px; background: none; } .bubble { width: 200px; }')).reviews, [], 'transparent column does not cover art');
    const ring = '<g data-must-see="ring"><circle cx="800" cy="350" r="90" fill="none" stroke="#d80" stroke-width="8"/></g>';
    for (const [css, count] of [['', 0], ['main { width: 940px; }', 1]]) {
      await scene(css, '');
      await page.evaluate((markup) => { document.querySelector('.scene svg').innerHTML += markup; }, ring);
      assert.equal((await audit()).reviews.length, count, 'an outlined shape is judged on its strokes, not its gaps');
    }
    await scene('.scene { position: relative; margin-top: 900px; height: 700px; }');
    assert((await audit()).reviews.some((message) => /scroll.*lantern/i.test(message)), 'off-screen art must ask for a scroll, not claim it is covered');
    console.log('painted-away content (broken CSS images, hidden, shifted and covered art) passed');
    await page.close();
  }
} finally {
  await browser.close();
}
