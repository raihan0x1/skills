#!/usr/bin/env node
// Zero-dep single-source-of-truth browser DOM audit probe for `recast`.
// Pure JS (no child_process, no env reads). In the page it re-requests only image URLs the page's own CSS already uses.
// The printed expression returns a promise: await it (page.evaluate does; raw CDP needs awaitPromise: true).
//
// Usage:
//   node dom-audit.mjs --print      # prints ready-to-eval browser IIFE for Playwright / CDP / orca eval
//   node dom-audit.mjs --self-test  # verifies all deterministic checks against synthetic failing DOMs

export async function runDomAuditInBrowser() {
  const issues = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight || 900;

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

  function compositeOver(fg, bg, extraOpacity = 1) {
    const a = Math.max(0, Math.min(1, (fg.a ?? 1) * extraOpacity));
    return {
      r: fg.r * a + bg.r * (1 - a),
      g: fg.g * a + bg.g * (1 - a),
      b: fg.b * a + bg.b * (1 - a),
      a: 1,
    };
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

  function effectiveOpacity(el) {
    let op = 1;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const v = parseFloat(getComputedStyle(cur).opacity);
      if (!Number.isNaN(v)) op *= v;
      cur = cur.parentElement;
    }
    return op;
  }

  function effectiveBgInfo(el) {
    const translucent = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const cs = getComputedStyle(cur);
      const parsed = parseRgba(cs.backgroundColor);
      if (parsed && parsed.a >= 0.99) {
        let out = parsed;
        for (let i = translucent.length - 1; i >= 0; i--) {
          out = compositeOver(translucent[i], out);
        }
        return { color: out, hasBgImage: false };
      }
      if (cs.backgroundImage && cs.backgroundImage !== 'none') {
        return { color: null, hasBgImage: true };
      }
      if (parsed && parsed.a > 0) translucent.push(parsed);
      cur = cur.parentElement;
    }
    if (translucent.length) {
      const top = translucent.find((c) => c.a >= 0.75);
      if (top) return { color: top, hasBgImage: false };
    }
    return { color: null, hasBgImage: false };
  }

  function effectiveBg(el) {
    return effectiveBgInfo(el).color;
  }

  function hasDirectText(el) {
    if (el.childNodes && typeof el.childNodes.length === 'number') {
      for (const n of el.childNodes) {
        if (n.nodeType === 3 && /\S/.test(n.nodeValue || '')) return true;
      }
      return false;
    }
    return Boolean((el.innerText || '').trim());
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

  // 3. Hit-area geometry (buttons, links, tabs, switches, checkboxes, radios, summary; respects ::after/::before hit-slop & wrapping <label>)
  const minTarget = vw <= 480 ? 40 : 24;
  const smallSamples = [];
  let smallTargets = 0;
  const hitSelector = 'button, a[href], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], summary, input[type="checkbox"], input[type="radio"]';
  for (const el of new Set([...document.querySelectorAll(hitSelector), ...sizes])) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.getAttribute('aria-hidden') === 'true') continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const after = getComputedStyle(el, '::after');
    const aw = parseFloat(after?.width) || 0;
    const ah = parseFloat(after?.height) || 0;
    const before = getComputedStyle(el, '::before');
    const useBefore = before && before !== cs && before.content && before.content !== 'none';
    const bw = useBefore ? (parseFloat(before.width) || 0) : 0;
    const bh = useBefore ? (parseFloat(before.height) || 0) : 0;
    let lw = 0;
    let lh = 0;
    if (el.tagName === 'INPUT') {
      const lbl = el.closest?.('label') || el.labels?.[0];
      if (lbl) {
        const lr = lbl.getBoundingClientRect();
        lw = lr.width;
        lh = lr.height;
      }
    }
    const effW = Math.round(Math.max(r.width, aw, bw, lw));
    const effH = Math.round(Math.max(r.height, ah, bh, lh));
    if (effW < minTarget || effH < minTarget) {
      smallTargets++;
      if (smallSamples.length < 6) {
        const label = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('role') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 28);
        smallSamples.push(el.tagName.toLowerCase() + ' "' + label + '" ' + effW + 'x' + effH);
      }
    }
  }
  if (smallTargets > 0) {
    issues.push({ id: 'undersized-hit-targets', detail: smallTargets + ' targets <' + minTarget + 'px: ' + smallSamples.join(', ') });
  }

  // 4. Low-contrast interactive controls (catches dark-on-dark buttons & dimmed segmented tabs)
  const lowContrast = [];
  for (const el of document.querySelectorAll('button:not(:disabled), a[href], [role="tab"]:not([aria-disabled="true"])')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const txt = (el.innerText || '').trim();
    if (!txt) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const effOp = effectiveOpacity(el);
    if (effOp < 0.05) continue;
    const fg = parseRgba(cs.color);
    const bgInfo = effectiveBgInfo(el);
    if (!fg || !bgInfo.color || bgInfo.hasBgImage) continue;
    const ratio = contrastRatio(compositeOver(fg, bgInfo.color, effOp), bgInfo.color);
    if (ratio < 3.0) {
      lowContrast.push('"' + txt.replace(/\s+/g, ' ').slice(0, 24) + '" (' + ratio.toFixed(2) + ':1)');
    }
  }
  if (lowContrast.length > 0) {
    issues.push({ id: 'low-contrast-control', detail: lowContrast.length + ' controls <3.0:1 contrast: ' + lowContrast.slice(0, 5).join(', ') });
  }

  // 5. Low-contrast readable text (WCAG 2.1 AA: 4.5:1 normal, 3.0:1 large; catches washed-out dark-mode subtitles & labels)
  const lowTextSamples = [];
  let lowTextCount = 0;
  let darkAntialiasedThin = false;
  const textSelector = 'p, li, small, label, td, th, figcaption, dd, dt, h1, h2, h3, h4, h5, h6, [role="tab"], [data-muted], span';
  for (const el of document.querySelectorAll(textSelector)) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    if (!hasDirectText(el)) continue;
    const txt = (el.innerText || '').trim();
    if (!txt) continue;
    if (el.getAttribute('aria-hidden') === 'true' || el.getAttribute('aria-disabled') === 'true') continue;
    if (el.closest?.('[aria-hidden="true"], [hidden], [inert], :disabled, [aria-disabled="true"], .sr-only')) continue;
    if (el.getAttribute('role') !== 'tab' && el.parentElement?.closest?.('button, a[href]')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const effOp = effectiveOpacity(el);
    if (effOp <= 0.02) continue;
    const fg = parseRgba(cs.color);
    const bgInfo = effectiveBgInfo(el);
    if (!fg || !bgInfo.color || bgInfo.hasBgImage) continue;
    const fontSize = parseFloat(cs.fontSize) || 16;
    const fontWeight = parseInt(cs.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const minRatio = isLarge ? 3.0 : 4.5;
    const ratio = contrastRatio(compositeOver(fg, bgInfo.color, effOp), bgInfo.color);
    if (ratio < minRatio) {
      lowTextCount++;
      if (lowTextSamples.length < 5) {
        lowTextSamples.push('"' + txt.replace(/\s+/g, ' ').slice(0, 26) + '" (' + ratio.toFixed(2) + ':1 < ' + minRatio.toFixed(1) + ':1)');
      }
    } else if (
      !darkAntialiasedThin &&
      ratio < 6.0 &&
      relLuminance(bgInfo.color) < 0.12 &&
      fontSize <= 14 &&
      fontWeight <= 400 &&
      cs.webkitFontSmoothing === 'antialiased'
    ) {
      darkAntialiasedThin = true;
    }
  }
  if (lowTextCount > 0) {
    issues.push({ id: 'low-contrast-text', detail: lowTextCount + ' text node(s) below WCAG AA: ' + lowTextSamples.join(', ') });
  }
  if (darkAntialiasedThin) {
    reviews.push('Dark-mode small text (<=14px, weight <=400) uses -webkit-font-smoothing: antialiased at moderate contrast; verify stroke legibility visually.');
  }

  // 6. Truncated topbar/header controls (catches ellipsis-clipped "Jump to tool..." buttons)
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

  // 7. Slow/ugly native title= tooltips on interactive buttons
  const nativeTitleBtns = [...document.querySelectorAll('button[title], a[title]')].filter(
    (el) => !el.getAttribute('aria-describedby') && !el.hasAttribute('data-tooltip')
  ).length;
  if (nativeTitleBtns > 0) {
    issues.push({ id: 'native-title-tooltips', detail: nativeTitleBtns + ' buttons use native title= instead of instant Tooltip' });
  }

  // 8. Inconsistent tablist count badges
  for (const tl of document.querySelectorAll('[role="tablist"]')) {
    const tabs = [...tl.querySelectorAll('[role="tab"]')];
    if (tabs.length < 3) continue;
    const withNum = tabs.filter((t) => /\d+/.test(t.innerText)).length;
    if (withNum > 0 && withNum < tabs.length) {
      issues.push({ id: 'inconsistent-tab-counts', detail: withNum + '/' + tabs.length + ' tabs show counts' });
    }
  }

  // 9. Broken images
  const brokenImgs = [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).length;
  if (brokenImgs > 0) issues.push({ id: 'broken-images', detail: brokenImgs + ' images have naturalWidth === 0' });

  // 10. Unloaded / errored @font-face webfonts (catches silent system-font/Menlo fallback in offline mockups & builds)
  if (typeof document.fonts !== 'undefined' && document.fonts && typeof document.fonts[Symbol.iterator] === 'function') {
    const byFamily = new Map();
    for (const face of document.fonts) {
      const displayName = String(face.family || '').replace(/^['"]|['"]$/g, '').trim();
      const key = displayName.toLowerCase();
      if (!key) continue;
      if (!byFamily.has(key)) byFamily.set(key, { displayName, loaded: 0, error: 0, total: 0 });
      const entry = byFamily.get(key);
      entry.total++;
      if (face.status === 'loaded') entry.loaded++;
      else if (face.status === 'error') entry.error++;
    }
    if (byFamily.size > 0) {
      const activeFamilies = new Set();
      const probeEls = document.body
        ? [document.body, ...document.querySelectorAll('h1, h2, h3, p, button, code')]
        : [...document.querySelectorAll('h1, h2, h3, p, button, code')];
      const genericFonts = new Set(['sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', '-apple-system', 'blinkmacsystemfont']);
      for (const el of probeEls.slice(0, 40)) {
        const fam = getComputedStyle(el)?.fontFamily || '';
        for (const token of fam.split(',').slice(0, 2)) {
          const clean = token.replace(/^['"]|['"]$/g, '').trim().toLowerCase();
          if (clean && !genericFonts.has(clean)) activeFamilies.add(clean);
        }
      }
      const badFonts = [];
      for (const [key, info] of byFamily.entries()) {
        if (info.error > 0 || (activeFamilies.has(key) && info.loaded === 0)) {
          badFonts.push(info.displayName + (info.error > 0 ? ' (error)' : ' (unloaded)'));
        }
      }
      if (badFonts.length > 0) {
        issues.push({ id: 'unloaded-webfonts', detail: 'declared webfont(s) not loaded: ' + badFonts.slice(0, 5).join(', ') });
      }
    }
  }

  // 11. In-viewport content stuck at opacity:0 (catches broken scroll-reveal / IntersectionObserver scripts)
  const stuckNodes = [];
  const stuckSamples = [];
  const revealSelector = 'section, article, main > div, h1, h2, h3, [data-reveal], [class*="reveal"]';
  for (const el of document.querySelectorAll(revealSelector)) {
    if (stuckNodes.some((ancestor) => ancestor.contains?.(el))) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 24) continue;
    const inView = r.bottom > 40 && r.top < vh - 40 && r.right > 0 && r.left < vw;
    if (!inView) continue;
    if (el.closest?.('[hidden], [aria-hidden="true"], [inert], dialog:not([open]), [popover]:not(:popover-open), [role="tooltip"], [role="dialog"][aria-hidden="true"], .sr-only')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const ownOp = parseFloat(cs.opacity);
    if (Number.isNaN(ownOp) || ownOp > 0.02) continue;
    const hasMedia = Boolean(el.querySelector?.('img, svg, canvas, video'));
    const txt = (el.innerText || '').trim();
    if (!txt && !hasMedia) continue;
    stuckNodes.push(el);
    if (stuckSamples.length < 4) {
      stuckSamples.push(el.tagName.toLowerCase() + ' "' + (txt || 'media').replace(/\s+/g, ' ').slice(0, 24) + '"');
    }
  }
  if (stuckNodes.length > 0) {
    issues.push({ id: 'stuck-hidden-reveal', detail: stuckNodes.length + ' in-viewport element(s) stuck at opacity:0: ' + stuckSamples.join(', ') });
  }

  // 12. Hand-coded large SVG hero/banner cards relying on generic OS system fonts for headline typography
  const sysSvgFonts = new Set([
    '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'helvetica', 'helvetica neue',
    'arial', 'sans-serif', 'serif', 'ui-monospace', 'sfmono-regular', 'menlo', 'consolas',
    'monospace', 'system-ui',
  ]);
  const sysSvgHits = [];
  for (const svg of document.querySelectorAll('svg')) {
    const r = svg.getBoundingClientRect();
    if (r.width < 360 || r.height < 120) continue;
    const svgCs = getComputedStyle(svg);
    if (svgCs.display === 'none' || svgCs.visibility === 'hidden') continue;
    for (const t of svg.querySelectorAll('text')) {
      const txt = (t.textContent || t.innerText || '').trim();
      if (!txt) continue;
      const tCs = getComputedStyle(t);
      const fs = parseFloat(tCs.fontSize) || 0;
      if (fs < 20) continue;
      const primary = (tCs.fontFamily || '').split(',')[0]?.replace(/^['"]|['"]$/g, '').trim().toLowerCase();
      if (primary && sysSvgFonts.has(primary)) {
        sysSvgHits.push('"' + txt.replace(/\s+/g, ' ').slice(0, 26) + '" (' + primary + ' ' + Math.round(fs) + 'px)');
        break;
      }
    }
  }
  if (sysSvgHits.length > 0) {
    issues.push({ id: 'svg-system-font-hero', detail: sysSvgHits.length + ' large SVG hero/banner(s) use generic system font headlines: ' + sysSvgHits.slice(0, 3).join(', ') });
  }

  // 13. Art marked data-must-see="name" that is hidden, shifted out of view, or covered (opt-in, reviews only)
  const marked = [...document.querySelectorAll('[data-must-see]')];
  if (marked.length > 0) {
    // Background art is usually pointer-events:none, which hit testing skips.
    const hittable = new CSSStyleSheet();
    hittable.replaceSync('* { pointer-events: auto !important; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, hittable];
    try {
      for (const el of marked) {
        const name = el.getAttribute('data-must-see') || el.tagName.toLowerCase();
        const art = el.closest('svg') ? el : el.querySelector('svg, img, canvas, video') || el;
        const drawing = art !== el || el.closest('svg') !== null;
        const r = art.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(art).visibility === 'hidden' || effectiveOpacity(art) < 0.05) {
          reviews.push('Marked art "' + name + '" is hidden; confirm that this state should not show it.');
          continue;
        }
        let seen = 0;
        let total = 0;
        for (let i = 0; i < 100; i++) {
          const x = r.left + r.width * ((i % 10) + 0.5) / 10;
          const y = r.top + r.height * (Math.floor(i / 10) + 0.5) / 10;
          if (y < 0 || y >= vh) continue;
          const inside = x >= 0 && x < vw;
          let hit = false;
          let covered = false;
          for (const top of inside ? document.elementsFromPoint(x, y) : []) {
            hit = top === art || (drawing && art.contains(top));
            // Reaching the shape's own <svg> means this point is a gap in the shape.
            if (hit || (top.tagName === 'svg' && top.contains(art))) break;
            const fill = parseRgba(getComputedStyle(top).backgroundColor);
            covered = /^(?:IMG|VIDEO|CANVAS)$/.test(top.tagName) || (fill !== null && fill.a >= 0.9);
            if (covered && effectiveOpacity(top) >= 0.9) break;
            covered = false;
          }
          if (inside && !hit && !covered && art.ownerSVGElement) continue;
          total++;
          if (hit) seen++;
        }
        if (total === 0) {
          reviews.push('Scroll marked art "' + name + '" into view and rerun the audit.');
        } else if (seen / total < 0.5) {
          reviews.push('Only ' + Math.round(100 * seen / total) + '% of marked art "' + name + '" is visible; check for a shift, clipping or content covering it.');
        }
      }
    } finally {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== hittable);
    }
  }

  // 14. CSS images that do not load. A failed mask hides the whole element, text included.
  const cssImages = new Map();
  for (const el of document.querySelectorAll('*')) {
    if (!el.getClientRects().length) continue;
    for (const pseudo of ['', '::before', '::after']) {
      const cs = getComputedStyle(el, pseudo || null);
      if (cs.visibility === 'hidden' || (pseudo && (cs.content === 'none' || cs.content === 'normal'))) continue;
      for (const prop of ['mask-image', '-webkit-mask-box-image-source', 'background-image', 'border-image-source']) {
        const value = cs.getPropertyValue(prop) || '';
        // image-set() may list formats this browser never requests.
        if (value.includes('image-set(')) continue;
        for (const m of value.matchAll(/url\("((?:[^"\\]|\\.)*)"\)/g)) {
          const url = m[1].replace(/\\(.)/g, '$1');
          if (url.startsWith('#')) continue;
          const mask = prop.includes('mask');
          const key = mask + url;
          if (!cssImages.has(key)) {
            const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : '';
            cssImages.set(key, { url, mask, where: prop + ' on ' + el.tagName.toLowerCase() + cls + pseudo });
          }
        }
      }
    }
  }
  const imageStates = await Promise.all([...cssImages.values()].map(({ url, mask, where }) => new Promise((done) => {
    const img = new Image();
    // Browsers fetch masks with CORS, so a mask can fail where a background loads.
    if (mask) img.crossOrigin = 'anonymous';
    img.onload = () => done(null);
    img.onerror = () => done({ where, failed: true });
    setTimeout(() => done({ where, failed: false }), 5000);
    img.src = url;
  })));
  const brokenCssImages = imageStates.filter((state) => state?.failed).map((state) => state.where);
  if (brokenCssImages.length > 0) {
    issues.push({ id: 'unloaded-css-image', detail: brokenCssImages.length + ' CSS image URL(s) do not load: ' + brokenCssImages.slice(0, 5).join(', ') });
  }
  const slowCssImages = imageStates.filter((state) => state && !state.failed).map((state) => state.where);
  if (slowCssImages.length > 0) reviews.push('CSS image still loading after 5s: ' + slowCssImages.slice(0, 5).join(', '));

  return { path: location.pathname, vw, pass: issues.length === 0, issues, reviews };
}

export const DOM_AUDIT_IIFE = `(${runDomAuditInBrowser.toString()})()`;

async function runSelfTest() {
  // Minimal synthetic DOM harness proving real past visual defects fail loud
  function makeEl({
    tag = 'BUTTON', text = '', rect = { left: 0, top: 100, right: 80, bottom: 132, width: 80, height: 32 },
    style = { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(15, 23, 42)', opacity: '1', overflow: 'visible', fontSize: '14px', fontWeight: '400', fontFamily: 'Manrope, sans-serif' },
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
      contains: () => false,
      querySelector: (sel) => (children[sel] || [])[0] || null,
      querySelectorAll: (sel) => children[sel] || [],
    };
  }

  const darkHero = makeEl({ tag: 'DIV', style: { backgroundColor: 'rgb(15, 23, 42)', color: 'rgb(248, 250, 252)', opacity: '1', fontSize: '14px', fontWeight: '400', fontFamily: 'Manrope, sans-serif' } });
  const badContrastBtn = makeEl({
    tag: 'BUTTON', text: 'Expand JSON', parent: darkHero,
    style: { backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(51, 65, 85)', opacity: '1', overflow: 'visible', fontSize: '14px', fontWeight: '500', fontFamily: 'Manrope, sans-serif' },
  });
  const lowContrastSubtitle = makeEl({
    tag: 'P', text: 'Executed trades and PnL', parent: darkHero,
    style: { backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(96, 108, 128)', opacity: '1', overflow: 'visible', fontSize: '13px', fontWeight: '400', fontFamily: 'Urbanist, sans-serif' },
  });
  const tinyLink = makeEl({
    tag: 'A', text: 'Logs', rect: { left: 1200, top: 10, right: 1237, bottom: 26, width: 37, height: 16 },
    style: { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(15, 23, 42)', opacity: '1', overflow: 'visible', fontSize: '14px', fontWeight: '400', fontFamily: 'Manrope, sans-serif' },
  });
  const tinySwitch = makeEl({
    tag: 'BUTTON', text: '', attrs: { role: 'switch', 'aria-label': 'Auto refresh' },
    rect: { left: 20, top: 80, right: 42, bottom: 100, width: 22, height: 20 },
    style: { backgroundColor: 'rgb(15, 23, 42)', color: 'rgb(248, 250, 252)', opacity: '1', overflow: 'visible' },
  });
  const stuckReveal = makeEl({
    tag: 'SECTION', text: 'Flagship case studies',
    rect: { left: 0, top: 200, right: 600, bottom: 500, width: 600, height: 300 },
    style: { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(15, 23, 42)', opacity: '0', display: 'block', visibility: 'visible' },
  });
  const svgHeroText = makeEl({
    tag: 'TEXT', text: 'Generic SVG Headline',
    style: { fontSize: '30px', fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif', display: 'block', visibility: 'visible' },
  });
  const svgHero = makeEl({
    tag: 'SVG',
    rect: { left: 0, top: 0, right: 980, bottom: 254, width: 980, height: 254 },
    style: { display: 'block', visibility: 'visible' },
    children: { text: [svgHeroText] },
  });
  const clippedSpan = makeEl({
    tag: 'SPAN', text: 'Jump to tool...', scrollWidth: 112, clientWidth: 74,
    style: { backgroundColor: 'rgba(0,0,0,0)', color: 'rgb(15,23,42)', opacity: '1', overflow: 'hidden', fontSize: '14px', fontWeight: '400' },
  });
  const topBtn = makeEl({
    tag: 'BUTTON', text: 'Jump to tool...', rect: { left: 800, top: 10, right: 896, bottom: 42, width: 96, height: 32 },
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
    globalThis.window = { innerWidth: 1440, innerHeight: 900 };
    globalThis.location = { pathname: '/ui/runtime' };
    globalThis.getComputedStyle = (el, pseudo) => (pseudo === '::after' ? el._afterStyle : el._style);
    globalThis.document = {
      documentElement: { scrollWidth: 1440 },
      body: darkHero,
      fonts: [{ family: '"Urbanist"', status: 'unloaded' }, { family: 'Manrope', status: 'error' }],
      querySelector: (sel) => (sel.includes('pagination') ? pagEl : null),
      querySelectorAll: (sel) => {
        if (sel === 'table') return [miniTable];
        if (sel.includes('[role="switch"]')) return [tinyLink, tinySwitch, badContrastBtn];
        if (sel.includes('button:not(:disabled)')) return [tinyLink, badContrastBtn];
        if (sel.startsWith('p, li,')) return [lowContrastSubtitle];
        if (sel.startsWith('section, article')) return [stuckReveal];
        if (sel === 'svg') return [svgHero];
        if (sel === 'header button, header a, nav button, nav a') return [topBtn];
        if (sel === 'h1, h2, h3, p, button, code') return [lowContrastSubtitle];
        return [];
      },
    };
    const res = await runDomAuditInBrowser();
    const ids = new Set(res.issues.map((i) => i.id));
    for (const expected of [
      'mini-table-pagination',
      'undersized-hit-targets',
      'low-contrast-control',
      'low-contrast-text',
      'truncated-topbar-control',
      'unloaded-webfonts',
      'stuck-hidden-reveal',
      'svg-system-font-hero',
    ]) {
      if (!ids.has(expected)) throw new Error(`Self-test failed: missed ${expected} (got ${[...ids].join(', ')})`);
    }
    const hitDetail = res.issues.find((i) => i.id === 'undersized-hit-targets').detail;
    if (!hitDetail.includes('Logs') || !hitDetail.includes('Auto refresh')) {
      throw new Error(`Self-test failed: undersized-hit-targets omitted offending labels (${hitDetail})`);
    }
    if (!DOM_AUDIT_IIFE.startsWith('(') || !DOM_AUDIT_IIFE.endsWith(')()')) {
      throw new Error('Self-test failed: DOM_AUDIT_IIFE wrapper invalid');
    }
    console.log('dom-audit.mjs self-test PASSED (caught pagination, hit-targets+switch, control & AA text contrast, topbar clipping, unloaded webfonts, stuck reveal)');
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
    await runSelfTest();
  } else if (args.includes('--print')) {
    console.log(DOM_AUDIT_IIFE);
  } else {
    console.error('Usage: node dom-audit.mjs --print | --self-test');
    process.exit(2);
  }
}
