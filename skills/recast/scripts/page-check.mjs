#!/usr/bin/env node
// One command for the checks a screenshot cannot show. Runs dom-audit.mjs in a real browser, then width, motion,
// and touch checks. No dependency of its own: it uses the Playwright it finds.
//
// Usage:
//   node page-check.mjs <file.html | http://localhost:3000/route> [--json]
// Exit: 0 pass, 1 problems found, 2 blocked (no Playwright or no browser)

import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runDomAuditInBrowser } from './dom-audit.mjs';

const WIDTHS = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
const IDLE_MS = 5200; // WCAG 2.2.2: motion that starts by itself and lasts over 5 s needs a way to stop it
const TOUCH_PX = 44;

const target = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!target) {
  console.error('Usage: node page-check.mjs <file.html | http://localhost:3000/route> [--json]');
  process.exit(2);
}
const isWeb = /^https?:\/\//.test(target);
if (!isWeb && !existsSync(target)) {
  console.error(`BLOCKED: ${target} does not exist.`);
  process.exit(2);
}
const url = isWeb ? target : pathToFileURL(resolve(target)).href;

function findChromium() {
  const npx = join(homedir(), '.npm/_npx');
  const roots = [process.cwd(), import.meta.dirname, ...(existsSync(npx) ? readdirSync(npx).map((d) => join(npx, d)) : [])];
  for (const root of roots) {
    for (const name of ['playwright', 'playwright-core']) {
      try {
        return createRequire(join(root, 'noop.js'))(name).chromium;
      } catch {
        // try the next place
      }
    }
  }
  return null;
}

let browser;
try {
  // Headless Chromium on macOS draws on the CPU unless told otherwise, which makes scenes look slow.
  const args = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
  browser = await findChromium().launch({ args });
} catch {
  console.error('BLOCKED: no Playwright browser found. Run `npm i --no-save playwright && npx playwright install chromium`,');
  console.error('or paste the output of `dom-audit.mjs --print` into a browser console. Report these checks as UNVERIFIED until then.');
  process.exit(2);
}

const problems = [];
const report = (id, detail) => problems.push({ id, detail });
const loadErrors = new Set();

async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => loadErrors.add(e.message));
  page.on('console', (m) => m.type() === 'error' && loadErrors.add(m.text()));
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    window.__frames = 0;
    window.requestAnimationFrame = (fn) => {
      window.__frames++;
      return request(fn);
    };
  });
  await page.goto(url);
  await page.waitForTimeout(700);
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
  return page;
}

const scrollTo = async (page, part) => {
  await page.evaluate((p) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * p), part);
  await page.waitForTimeout(120);
};

// Lazy and scroll-revealed content only counts once someone has scrolled past it.
async function walk(page) {
  for (let i = 0; i <= 12; i++) {
    await page.evaluate((p) => scrollTo(0, document.documentElement.scrollHeight * p), i / 12);
    await page.waitForTimeout(45);
  }
  await scrollTo(page, 0);
  await page.waitForTimeout(400);
}

async function framesPerSecond(page, ms = 800) {
  const before = await page.evaluate(() => window.__frames);
  await page.waitForTimeout(ms);
  return Math.round((((await page.evaluate(() => window.__frames)) - before) / ms) * 1000);
}

const endlessAnimations = (page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => {
        const box = a.effect?.target?.getBoundingClientRect();
        const endless = a.effect?.getComputedTiming().endTime === Infinity && a.timeline === document.timeline;
        return a.playState === 'running' && endless && box && box.bottom > 0 && box.top < innerHeight;
      })
      .map((a) => a.animationName || 'script animation'),
  );

const textOutsideItsBox = (page) =>
  page.evaluate(() => {
    const found = [];
    for (const el of document.querySelectorAll('h1,h2,h3,h4,p,b,strong,button,a,dt,dd,li,summary,label,legend,td,th')) {
      const style = getComputedStyle(el);
      if (!el.offsetWidth || el.clientWidth < 4 || style.display === 'inline' || style.visibility === 'hidden') continue;
      if (/auto|scroll/.test(style.overflowX) || style.textOverflow === 'ellipsis' || el.scrollWidth <= el.clientWidth + 2) continue;
      const right = el.getBoundingClientRect().right + 2;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        if (walker.currentNode.data.trim() && [...range.getClientRects()].some((r) => r.width && r.right > right)) {
          found.push(el.textContent.trim().slice(0, 28));
          break;
        }
      }
    }
    return found;
  });

const smallTargets = (page) =>
  page.evaluate((min) => {
    const controls = 'button,summary,select,[role=button],[role=switch],input:not([type=radio],[type=checkbox],[type=range],[type=hidden])';
    return [...document.querySelectorAll(controls)]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (!box.width || !box.height || el.disabled || style.visibility === 'hidden' || style.opacity === '0') return false;
        const slop = getComputedStyle(el, '::after');
        const reach = (size, side) => (slop.content !== 'none' && slop.position === 'absolute' ? Math.max(size, parseFloat(slop[side]) || 0) : size);
        return reach(box.height, 'height') < min - 0.5 || reach(box.width, 'width') < min - 0.5;
      })
      .map((el) => {
        const box = el.getBoundingClientRect();
        return `${(el.getAttribute('aria-label') || el.textContent || el.name || el.id).trim().slice(0, 20)} ${Math.round(box.width)}x${Math.round(box.height)}`;
      });
  }, TOUCH_PX);

async function auditThemes() {
  for (const colorScheme of ['light', 'dark']) {
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const page = await open({ viewport: { width, height }, colorScheme });
      await walk(page);
      const result = await page.evaluate(`(${runDomAuditInBrowser.toString()})()`);
      for (const issue of result.issues) report(issue.id, `${colorScheme} ${width}px: ${issue.detail}`);
      await page.context().close();
    }
  }
}

async function checkWidths() {
  for (const width of WIDTHS) {
    const page = await open({ viewport: { width, height: width < 700 ? 800 : 900 } });
    await walk(page);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (sideways > 1) report('sideways-scroll', `${width}px: page is ${sideways}px too wide`);
    // Sticky headers often carry more half way down than at the top.
    for (const part of [0, 0.5]) {
      await scrollTo(page, part);
      const cut = await textOutsideItsBox(page);
      if (cut.length) report('text-outside-its-box', `${width}px, ${part ? 'half way down' : 'top'}: ${[...new Set(cut)].slice(0, 4).join(' | ')}`);
    }
    if (width === 390) {
      const small = await smallTargets(page);
      if (small.length) report('small-touch-target', `${small.length} under ${TOUCH_PX}px at 390px: ${small.slice(0, 5).join(', ')}`);
    }
    await page.context().close();
  }
}

async function checkReducedMotion() {
  const page = await open({ reducedMotion: 'reduce' });
  await walk(page);
  await page.waitForTimeout(IDLE_MS);
  const rate = await framesPerSecond(page);
  const loops = await endlessAnimations(page);
  if (rate > 5 || loops.length) report('moves-with-reduced-motion', `still ${rate} frames per second while idle ${loops.join(', ')}`.trim());
  await page.context().close();
}

async function checkOwnMotion() {
  const page = await open();
  for (const part of [0, 0.33, 0.66]) {
    await scrollTo(page, part);
    await page.waitForTimeout(IDLE_MS);
    const moving = (await framesPerSecond(page, 500)) > 20 || (await endlessAnimations(page)).length > 0;
    const canStop = await page.evaluate(() =>
      [...document.querySelectorAll('button,[role=button],[role=switch],input[type=checkbox]')].some(
        (el) => el.matches('[data-motion-toggle]') || /\b(pause|stop|jeda|hentikan)\b/i.test(`${el.getAttribute('aria-label') ?? ''} ${el.textContent} ${el.title}`),
      ),
    );
    if (moving && !canStop) {
      report('no-pause-control', `something moves by itself for over 5 s at ${Math.round(part * 100)}% of the page. Stop it, or mark its button data-motion-toggle`);
      break;
    }
  }
  await page.context().close();
}

async function checkResize() {
  const page = await open();
  await page.waitForTimeout(3000);
  const before = await framesPerSecond(page);
  for (const width of [1300, 1200, 1100, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1200);
  const after = await framesPerSecond(page);
  if (after > before * 1.4 + 8) report('resize-adds-loops', `${before} frames per second before, ${after} after four resizes. Cancel the pending frame first`);
  await page.context().close();
}

await Promise.all([auditThemes(), checkWidths(), checkReducedMotion(), checkOwnMotion()]);
await checkResize(); // alone, because it compares frame rates
await browser.close();
for (const message of loadErrors) report('page-error', message.slice(0, 200));

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ target, pass: problems.length === 0, problems }, null, 2));
} else {
  for (const p of problems) console.log(`FAIL ${p.id}: ${p.detail}`);
  console.log(problems.length ? `${problems.length} problem(s). Fix, then run again.` : 'PASS. Still open the page and use it: this does not judge looks, copy, or flow.');
}
process.exit(problems.length ? 1 : 0);
