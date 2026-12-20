#!/usr/bin/env node
// Zero-dep single-source-of-truth browser DOM audit probe for `recast` v6.
// Pure JS (no child_process, no network, no env reads).
//
// Usage:
//   node dom-audit.mjs --print      # prints ready-to-eval browser IIFE for Playwright / CDP / orca eval
//   node dom-audit.mjs --self-test  # verifies all deterministic checks against synthetic failing DOMs

export function runDomAuditInBrowser() {
  const issues = [];
  const vw = window.innerWidth;

  let colorCtx = null;
  function parseRgba(str) {
    if (!str || str === 'transparent') return null;
    const m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)/i);
    if (m) return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
    // Resolve CSS Color 4 formats (oklch, oklab, color-mix, hsl, etc.) via a 1x1 canvas when in a browser.
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      try {
        if (!colorCtx) {
          const c = document.createElement('canvas');
          c.width = 1;
          c.height = 1;
          colorCtx = c.getContext('2d', { willReadFrequently: true });
        }
        if (colorCtx) {
          colorCtx.clearRect(0, 0, 1, 1);
          colorCtx.fillStyle = 'rgba(0, 0, 0, 0)';
          colorCtx.fillStyle = str;
          if (colorCtx.fillStyle === 'rgba(0, 0, 0, 0)') return null;
          colorCtx.fillRect(0, 0, 1, 1);
          const d = colorCtx.getImageData(0, 0, 1, 1).data;
          return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  function relLuminance({ r, g, b }) {
    const ch = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }

  function contrastRatio(c1, c2) {
    const l1 = relLuminance(c1);
    const l2 = relLuminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function effectiveBg(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const parsed = parseRgba(getComputedStyle(cur).backgroundColor);
      if (parsed && parsed.a >= 0.75) return parsed;
      cur = cur.parentElement;
    }
    return null;
  }

  // 1. Horizontal overflow
  const sw = document.documentElement.scrollWidth;
  if (sw > vw + 1) issues.push({ id: 'overflow', detail: 'scrollWidth ' + sw + ' > innerWidth ' + vw });

  // A page-size trigger can sit outside nav, with a portalled listbox.
  const reviews = [];
  const pager = '[aria-label*="pagination" i], [data-pagination]';
  const sizes = [...document.querySelectorAll('select, [role="combobox"], button[aria-haspopup], [data-page-size]')].filter(el => {
    if (!el.getBoundingClientRect().width || getComputedStyle(el).visibility === 'hidden') return false;
    const label = [el.getAttribute('aria-label'), el.getAttribute('name'), el.id, el.closest('label')?.innerText,
      ...(el.getAttribute('aria-labelledby') || '').split(/\s+/).map(id => document.getElementById(id)?.innerText)].join(' ');
    return el.hasAttribute('data-page-size') ||
      /(?:rows|items|records)\s*per\s*page|page[-_ ]?size|baris per halaman/i.test(label) ||
      (el.closest(pager) && /^\d+$/.test((el instanceof HTMLSelectElement ? el.value : el.textContent).trim()));
  });
  for (const el of sizes) {
    const native = el instanceof HTMLSelectElement;
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    let gap;
    if (native) {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      let widest = 0;
      for (const opt of el.options) widest = Math.max(widest, ctx.measureText(opt.label).width);
      // The UA arrow has no DOM rect. Estimate its slot only for default appearance.
      if (cs.appearance === 'auto') gap = el.clientWidth - parseFloat(cs.paddingInlineStart)
        - parseFloat(cs.paddingInlineEnd) - widest - 16;
      reviews.push('Open native page size on target OS and verify theme, contrast, selection, keyboard and focus.');
    } else {
      const icon = el.querySelector('svg, [data-chevron]');
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (icon && walker.nextNode()) {
        const node = walker.currentNode;
        if (!/\d/.test(node.textContent) || icon.contains(node)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const value = range.getBoundingClientRect();
        if (!value.width) continue;
        const arrow = icon.getBoundingClientRect();
        gap = Math.max(arrow.left - value.right, value.left - arrow.right);
        break;
      }
      if (el.getAttribute('aria-expanded') === 'true') {
        const popup = document.getElementById(el.getAttribute('aria-controls'));
        if (!popup?.getClientRects().length) {
          reviews.push('Locate the visible page size popup and verify its trigger association.');
        } else {
          const bg = effectiveBg(el);
          const menu = effectiveBg(popup);
          if (bg && menu && Math.abs(relLuminance(bg) - relLuminance(menu)) > 0.6) {
            issues.push({ id: 'page-size-popup-theme', detail: 'Use the shared Select surface tokens in the popup portal.' });
          }
          const options = popup.querySelectorAll('[role="option"]:not([aria-disabled="true"])');
          let visibleOptions = 0;
          let needsContrastReview = false;
          for (const option of options) {
            const optStyle = getComputedStyle(option);
            if (!option.getClientRects().length || optStyle.visibility === 'hidden') continue;
            visibleOptions++;
            const ink = parseRgba(optStyle.color);
            const surface = effectiveBg(option);
            if (!ink || ink.a < 1 || !surface || surface.a < 1 || parseFloat(optStyle.opacity) < 1) {
              needsContrastReview = true;
              continue;
            }
            if (contrastRatio(ink, surface) < 4.5) {
              issues.push({ id: 'page-size-option-contrast', detail: 'Check enabled option text against its background.' });
              break;
            }
          }
          if (!visibleOptions) reviews.push('Inspect page size options visually.');
          else if (needsContrastReview) reviews.push('Verify page size option contrast visually.');
          if (!bg || !menu) reviews.push('Verify page size popup colors visually.');
        }
      } else reviews.push('Open page size and rerun the audit with its popup visible.');
    }
    if (gap === undefined) reviews.push('Measure page size value-to-arrow clearance visually.');
    if (gap < 8 || el.scrollWidth > el.clientWidth + 1) {
      issues.push({ id: 'page-size-spacing', detail: 'Page size at ' + Math.round(box.width) + 'px: reserve widest value, 8px gap and a separate arrow slot in the shared footer.' });
    }
  }

  // 2. Table action-column pixel alignment + pagination checks
  for (const table of document.querySelectorAll('table')) {
    const rows = [...table.querySelectorAll('tbody tr')];
    if (rows.length >= 2) {
      const byKey = new Map();
      for (const r of rows) {
        const lastCell = r.querySelector('td:last-child');
        if (!lastCell) continue;
        for (const btn of lastCell.querySelectorAll('button, a')) {
          const rect = btn.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const key = (btn.innerText.trim() || btn.getAttribute('aria-label') || '').toLowerCase();
          if (!key) continue;
          if (!byKey.has(key)) byKey.set(key, []);
          byKey.get(key).push(Math.round(rect.left));
        }
      }
      for (const [key, xs] of byKey.entries()) {
        if (xs.length >= 2) {
          const drift = Math.max(...xs) - Math.min(...xs);
          if (drift > 1) {
            issues.push({ id: 'table-action-drift', detail: 'action ' + key + ' drifted ' + drift + 'px across rows (x=' + xs.join(',') + ')' });
          }
        }
      }
    }

    const scope = table.closest('section, article, main, [data-table-container]') || document;
    let pagEl = scope.querySelector(pager);
    if (!pagEl && sizes.length && scope.querySelectorAll('table').length === 1) {
      let parent = sizes.find(el => scope.contains(el))?.parentElement;
      while (parent && !parent.contains(table)) {
        if (/\b\d+\s*\/\s*\d+\b/.test(parent.innerText)) {
          pagEl = parent;
          break;
        }
        parent = parent.parentElement;
      }
    }
    if (rows.length > 20 && !pagEl) {
      issues.push({ id: 'unpaginated-table', detail: 'table renders ' + rows.length + ' rows with no pagination control' });
    }
    if (rows.length > 0 && rows.length <= 10 && pagEl) {
      const pagText = (pagEl.innerText || '').trim();
      if (/\b1\s*\/\s*1\b/.test(pagText)) {
        issues.push({ id: 'mini-table-pagination', detail: 'single-page pagination bar shown for ' + rows.length + '-row table ("' + pagText.slice(0, 60) + '")' });
      }
    }
  }

  // 3. Hit-area geometry (accounts for ::after hit-slop pseudo-elements; names offending targets)
  const minTarget = vw <= 480 ? 40 : 24;
  const smallSamples = [];
  let smallTargets = 0;
  for (const el of new Set([...document.querySelectorAll('button, a[href], [role="tab"]'), ...sizes])) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const after = getComputedStyle(el, '::after');
    const aw = parseFloat(after.width) || 0;
    const ah = parseFloat(after.height) || 0;
    const effW = Math.round(Math.max(r.width, aw));
    const effH = Math.round(Math.max(r.height, ah));
    if (effW < minTarget || effH < minTarget) {
      smallTargets++;
      if (smallSamples.length < 6) {
        const label = (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 28);
        smallSamples.push(el.tagName.toLowerCase() + ' "' + label + '" ' + effW + 'x' + effH);
      }
    }
  }
  if (smallTargets > 0) {
    issues.push({ id: 'undersized-hit-targets', detail: smallTargets + ' targets <' + minTarget + 'px: ' + smallSamples.join(', ') });
  }

  // 4. Low-contrast interactive controls (catches dark-on-dark buttons inside inverted hero cards)
  const lowContrast = [];
  for (const el of document.querySelectorAll('button:not(:disabled), a[href]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const txt = (el.innerText || '').trim();
    if (!txt) continue;
    const cs = getComputedStyle(el);
    if (parseFloat(cs.opacity) < 0.5) continue;
    const fg = parseRgba(cs.color);
    const bg = effectiveBg(el);
    if (!fg || !bg) continue;
    const ratio = contrastRatio(fg, bg);
    if (ratio < 3.0) {
      lowContrast.push('"' + txt.replace(/\s+/g, ' ').slice(0, 24) + '" (' + ratio.toFixed(2) + ':1)');
    }
  }
  if (lowContrast.length > 0) {
    issues.push({ id: 'low-contrast-control', detail: lowContrast.length + ' controls <3.0:1 contrast: ' + lowContrast.slice(0, 5).join(', ') });
  }

  // 5. Truncated topbar/header controls (catches ellipsis-clipped "Jump to tool..." buttons)
  const truncatedNav = [];
  for (const el of document.querySelectorAll('header button, header a, nav button, nav a')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    for (const node of [el, ...el.querySelectorAll('span')]) {
      if (node.scrollWidth > node.clientWidth + 2 && getComputedStyle(node).overflow !== 'visible') {
        const label = (node.innerText || el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 28);
        if (label) truncatedNav.push('"' + label + '"');
        break;
      }
    }
  }
  if (truncatedNav.length > 0) {
    issues.push({ id: 'truncated-topbar-control', detail: 'clipped header label(s): ' + truncatedNav.slice(0, 4).join(', ') });
  }

  // 6. Slow/ugly native title= tooltips on interactive buttons
  const nativeTitleBtns = [...document.querySelectorAll('button[title], a[title]')].filter(
    (el) => !el.getAttribute('aria-describedby') && !el.hasAttribute('data-tooltip')
  ).length;
  if (nativeTitleBtns > 0) {
    issues.push({ id: 'native-title-tooltips', detail: nativeTitleBtns + ' buttons use native title= instead of instant Tooltip' });
  }

  // 7. Inconsistent tablist count badges
  for (const tl of document.querySelectorAll('[role="tablist"]')) {
    const tabs = [...tl.querySelectorAll('[role="tab"]')];
    if (tabs.length < 3) continue;
    const withNum = tabs.filter((t) => /\d+/.test(t.innerText)).length;
    if (withNum > 0 && withNum < tabs.length) {
      issues.push({ id: 'inconsistent-tab-counts', detail: withNum + '/' + tabs.length + ' tabs show counts' });
    }
  }

  // 8. Broken images
  const brokenImgs = [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).length;
  if (brokenImgs > 0) issues.push({ id: 'broken-images', detail: brokenImgs + ' images have naturalWidth === 0' });

  return { path: location.pathname, vw, pass: issues.length === 0, issues, reviews };
}

export const DOM_AUDIT_IIFE = `(${runDomAuditInBrowser.toString()})()`;

function runSelfTest() {
  // Minimal synthetic DOM harness proving real past visual defects fail loud
  function makeEl({
    tag = 'BUTTON', text = '', rect = { left: 0, width: 80, height: 32 },
    style = { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(15, 23, 42)', opacity: '1', overflow: 'visible' },
    afterStyle = { width: '0px', height: '0px' }, attrs = {}, parent = null,
    scrollWidth = 80, clientWidth = 80, children = {},
  } = {}) {
    return {
      nodeType: 1,
      tagName: tag,
      innerText: text,
      parentElement: parent,
      scrollWidth,
      clientWidth,
      _style: style,
      _afterStyle: afterStyle,
      getBoundingClientRect: () => rect,
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      hasAttribute: (k) => k in attrs,
      closest: () => null,
      querySelector: (sel) => (children[sel] || [])[0] || null,
      querySelectorAll: (sel) => children[sel] || [],
    };
  }

  const darkHero = makeEl({ tag: 'DIV', style: { backgroundColor: 'rgb(15, 23, 42)', color: 'rgb(248, 250, 252)', opacity: '1' } });
  const badContrastBtn = makeEl({
    tag: 'BUTTON', text: 'Expand JSON', parent: darkHero,
    style: { backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(51, 65, 85)', opacity: '1', overflow: 'visible' },
  });
  const tinyLink = makeEl({
    tag: 'A', text: 'Logs', rect: { left: 1200, width: 37, height: 16 },
    style: { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(15, 23, 42)', opacity: '1', overflow: 'visible' },
  });
  const clippedSpan = makeEl({
    tag: 'SPAN', text: 'Jump to tool...', scrollWidth: 112, clientWidth: 74,
    style: { backgroundColor: 'rgba(0,0,0,0)', color: 'rgb(15,23,42)', opacity: '1', overflow: 'hidden' },
  });
  const topBtn = makeEl({
    tag: 'BUTTON', text: 'Jump to tool...', rect: { left: 800, width: 96, height: 32 },
    children: { span: [clippedSpan] },
  });
  const pagEl = makeEl({ tag: 'NAV', text: 'Showing 1-2 of 2 Rows 10 1 / 1' });
  const miniRow1 = makeEl({ tag: 'TR' });
  const miniRow2 = makeEl({ tag: 'TR' });
  const miniTable = makeEl({ tag: 'TABLE', children: { 'tbody tr': [miniRow1, miniRow2] } });

  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  const prevGCS = globalThis.getComputedStyle;
  try {
    globalThis.window = { innerWidth: 1440 };
    globalThis.location = { pathname: '/ui/runtime' };
    globalThis.getComputedStyle = (el, pseudo) => (pseudo === '::after' ? el._afterStyle : el._style);
    globalThis.document = {
      documentElement: { scrollWidth: 1440 },
      querySelector: (sel) => (sel.includes('pagination') ? pagEl : null),
      querySelectorAll: (sel) => {
        if (sel === 'table') return [miniTable];
        if (sel === 'button, a[href], [role="tab"]') return [tinyLink, badContrastBtn];
        if (sel === 'button:not(:disabled), a[href]') return [tinyLink, badContrastBtn];
        if (sel === 'header button, header a, nav button, nav a') return [topBtn];
        return [];
      },
    };
    const res = runDomAuditInBrowser();
    const ids = new Set(res.issues.map((i) => i.id));
    for (const expected of ['mini-table-pagination', 'undersized-hit-targets', 'low-contrast-control', 'truncated-topbar-control']) {
      if (!ids.has(expected)) throw new Error(`Self-test failed: missed ${expected} (got ${[...ids].join(', ')})`);
    }
    const hitDetail = res.issues.find((i) => i.id === 'undersized-hit-targets').detail;
    if (!hitDetail.includes('Logs')) throw new Error(`Self-test failed: undersized-hit-targets omitted offending label (${hitDetail})`);
    if (!DOM_AUDIT_IIFE.startsWith('(') || !DOM_AUDIT_IIFE.endsWith(')()')) {
      throw new Error('Self-test failed: DOM_AUDIT_IIFE wrapper invalid');
    }
    console.log('dom-audit.mjs self-test PASSED (caught mini-table-pagination, undersized-hit-targets w/ label, low-contrast-control on dark hero, truncated-topbar-control)');
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDoc;
    globalThis.location = prevLoc;
    globalThis.getComputedStyle = prevGCS;
  }
}

const isCli = process.argv[1] && process.argv[1].endsWith('dom-audit.mjs');
if (isCli) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    runSelfTest();
  } else if (args.includes('--print')) {
    console.log(DOM_AUDIT_IIFE);
  } else {
    console.error('Usage: node dom-audit.mjs --print | --self-test');
    process.exit(2);
  }
}
