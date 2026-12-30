// ==UserScript==
// @name         X Full Aspect Ratio & Original Gallery
// @namespace    https://github.com/userscripts/x-full-aspect-gallery
// @version      2.7.0
// @description  Full-ratio single media, plus a zoomable original-quality gallery for post photos.
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_openInTab
// @grant        GM_xmlhttpRequest
// @connect      pbs.twimg.com
// @icon         data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230f1419'/%3E%3Crect x='11' y='15' width='42' height='34' rx='5' fill='none' stroke='%231d9bf0' stroke-width='4'/%3E%3Ccircle cx='24' cy='27' r='4.5' fill='%231d9bf0'/%3E%3Cpath d='M16 44l12-12 8 8 6-6 8 10' fill='none' stroke='%23e7e9ea' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E
// @inject-into  content
// @run-at       document-idle
// ==/UserScript==
(() => {
  'use strict';
  const MAX_TALL = 2.2, MAX_WIDE = 3.5, MEDIA = 'img[src*="pbs.twimg.com/media/"]';
  let mode = GM_getValue('mode', 'gallery');

  GM_addStyle(`
    .xg-btn{border:0;border-radius:99px;padding:6px 12px;background:#0009;color:#fff;font:600 13px sans-serif;cursor:pointer;text-shadow:0 1px 3px #000}
    .xg-open{display:block;width:max-content;align-self:flex-start;margin:8px 0;border:1px solid #536471;background:none;font:600 13px sans-serif;cursor:pointer;padding:5px 12px;border-radius:99px}
    .xg-open:hover{background:#1d9bf01a}
    #xg{position:fixed;inset:0;z-index:99999;background:#0009;display:none;touch-action:none;user-select:none;overflow:hidden}
    #xg img.xg-main{position:absolute;left:50%;top:50%;max-width:none;cursor:grab}
    #xg .xg-bar{position:absolute;top:10px;right:10px;display:flex;flex-direction:column;align-items:flex-end;gap:6px;color:#fff;font:13px sans-serif;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 4px #000}
    #xg .xg-row{display:flex;align-items:center;gap:6px}
    #xg .xg-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;padding:0;font-size:24px}
    #xg .xg-prev{left:12px}
    #xg .xg-next{right:12px}
    #xg .xg-thumbs{position:absolute;left:0;right:0;bottom:0;height:84px;box-sizing:border-box;padding:8px;display:flex;justify-content:safe center;align-items:center;gap:8px;overflow-x:auto;overflow-y:hidden;background:#0009;touch-action:pan-x;scrollbar-width:thin;transition:opacity .25s}
    #xg .xg-thumbs.away{opacity:0}
    #xg .xg-thumbs.away *{pointer-events:none}
    #xg .xg-thumbs[hidden]{display:none}
    #xg .xg-thumb{flex:none;width:60px;height:60px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:none;cursor:pointer;opacity:.55}
    #xg .xg-thumb.on{border-color:#1d9bf0;opacity:1}
    #xg .xg-thumb img{display:block;width:100%;height:100%;object-fit:cover}
    #xg .xg-status{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:99px;background:#000b;color:#fff;font:600 14px sans-serif;white-space:nowrap;pointer-events:none}
    #xg .xg-status.low{top:auto;bottom:100px}
    #xg .xg-status[hidden],#xg .xg-status [hidden]{display:none}
    #xg .xg-status button{pointer-events:auto;background:#1d9bf0}
    .xg-full [style*="background-image"]{background-size:contain!important}
  `);

  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  const orig = (src) => {
    const u = new URL(src);
    u.searchParams.set('name', 'orig');
    return u.href;
  };
  const statusOf = (a) => a.getAttribute('href').match(/\/status\/(\d+)\/photo\//)?.[1];
  // All loaded photos of one post, in photo-number order
  const photos = (article, id) => {
    const found = new Map();
    article.querySelectorAll(`a[href*="/status/${id}/photo/"]`).forEach((a) => {
      const img = a.querySelector(MEDIA);
      if (img) found.set(+a.getAttribute('href').split('/photo/')[1].split(/[/?]/)[0], img.src);
    });
    return [...found].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  };

  const prefixOf = (article, id) => {
    const href = article.querySelector(`a[href*="/status/${id}/photo/"]`)?.getAttribute('href') || '';
    return `${href.match(/([^/]+)\/status\//)?.[1] || 'x'}_${id}`;
  };

  // ---------- Gallery ----------
  let list = [], prefix = 'x', index = 0, scale = 1, fit = 1, x = 0, y = 0, moved = false;
  const points = new Map();
  const main = el('img', { className: 'xg-main', draggable: false });
  const info = el('span');
  const button = (text, fn) => el('button', { className: 'xg-btn', textContent: text, onclick: fn });
  const row = (...kids) => el('div', { className: 'xg-row' }, ...kids);
  const prevBtn = button('‹', () => show(index - 1));
  const nextBtn = button('›', () => show(index + 1));
  prevBtn.className += ' xg-nav xg-prev';
  nextBtn.className += ' xg-nav xg-next';
  const openBtn = button('Open tab', () => GM_openInTab(orig(list[index]), { active: false }));
  const openAllBtn = button('Open all', openAll);
  const saveBtn = button('Download', () => save([list[index]], index, saveBtn));
  const saveAllBtn = button('Download all', () => save(list, 0, saveAllBtn));
  // Top right: viewing controls, then one action per line. Arrows sit on their own sides.
  const bar = el('div', { className: 'xg-bar' },
    row(info, button('Fit', () => reset()), button('1:1', () => zoom(1 / scale)), button('✕', () => close())),
    openBtn, openAllBtn, saveBtn, saveAllBtn);
  const thumbs = el('div', { className: 'xg-thumbs' });
  const statusText = el('span');
  const retryBtn = button('Retry', () => show(index));
  const status = el('div', { className: 'xg-status' }, statusText, retryBtn);
  // low: keep the message off the picture when a preview is showing
  function setStatus(text, retry = false, low = false) {
    status.hidden = !text;
    statusText.textContent = text;
    retryBtn.hidden = !retry;
    status.classList.toggle('low', low);
  }
  const box = el('div', { id: 'xg' }, main, prevBtn, nextBtn, bar, thumbs, status);
  document.body.append(box);
  // Wheel over the strip scrolls it instead of zooming
  thumbs.addEventListener('wheel', (e) => {
    e.preventDefault(); e.stopPropagation();
    thumbs.scrollLeft += (e.deltaX || e.deltaY) * (e.deltaMode === 1 ? 33 : 1);
  }, { passive: false });
  // Hide the strip after 2s unless the pointer is on it
  let hideTimer = 0, overThumbs = false;
  function peek() {
    clearTimeout(hideTimer);
    thumbs.classList.remove('away');
    if (!overThumbs) hideTimer = setTimeout(() => thumbs.classList.add('away'), 2000);
  }
  // Track the pointer's height: more reliable than enter/leave on the strip
  function hover(over) {
    if (over === overThumbs) return;
    overThumbs = over;
    peek();
  }
  const atBottom = (e) => !thumbs.hidden && e.clientY >= innerHeight - 84;
  box.addEventListener('pointermove', (e) => hover(atBottom(e)));
  box.addEventListener('pointerdown', (e) => hover(atBottom(e)));
  box.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') hover(false); });
  box.addEventListener('pointercancel', () => hover(false));
  box.addEventListener('pointerleave', () => hover(false));

  // ---------- Open / download ----------
  let openTimer = 0;
  function stopOpening() { clearTimeout(openTimer); openTimer = 0; openAllBtn.textContent = 'Open all'; }
  // One background tab at a time so they don't all load at once; click again to stop
  function openAll() {
    if (openTimer) return stopOpening();
    const queue = list.map(orig);
    let i = 0;
    const next = () => {
      GM_openInTab(queue[i++], { active: false });
      if (i >= queue.length) return stopOpening();
      openAllBtn.textContent = `Stop (${i}/${queue.length})`;
      openTimer = setTimeout(next, 800);
    };
    next();
  }
  const getBytes = (url) => new Promise((resolve, reject) => GM_xmlhttpRequest({
    method: 'GET', url, responseType: 'arraybuffer', timeout: 60000,
    onload: (r) => (r.status === 200 ? resolve(new Uint8Array(r.response)) : reject(new Error(r.status))),
    onerror: reject, ontimeout: reject,
  }));
  const fileName = (src, i) => `${prefix}_${String(i + 1).padStart(2, '0')}.${new URL(src).searchParams.get('format') || 'jpg'}`;
  function download(blob, name) {
    const a = el('a', { href: URL.createObjectURL(blob), download: name });
    box.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc32 = (d) => { let c = -1; for (let i = 0; i < d.length; i++) c = crcTable[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  // Uncompressed zip: images are already compressed
  function zip(files) {
    const le = (...f) => { const b = []; for (const [v, n] of f) for (let i = 0; i < n; i++) b.push((v >>> (8 * i)) & 255); return new Uint8Array(b); };
    const parts = [], dir = [];
    let offset = 0;
    for (const { name, data } of files) {
      const n = new TextEncoder().encode(name);
      const common = [[20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [n.length, 2], [0, 2]];
      parts.push(le([0x04034b50, 4], ...common), n, data);
      dir.push(le([0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]), n);
      offset += 30 + n.length + data.length;
    }
    const size = dir.reduce((t, d) => t + d.length, 0);
    return new Blob([...parts, ...dir, le([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2])], { type: 'application/zip' });
  }
  let saving = false;
  async function save(srcs, first, btn) {
    if (saving) return;
    saving = true;
    const label = btn.textContent, files = [], base = prefix, all = btn === saveAllBtn;
    const names = srcs.map((src, i) => fileName(src, first + i)), urls = srcs.map(orig);
    let failed = 0;
    try {
      for (let i = 0; i < urls.length; i++) { // one at a time
        btn.textContent = `Saving ${i + 1}/${urls.length}`;
        try { files.push({ name: names[i], data: await getBytes(urls[i]) }); } catch { failed++; }
      }
      if (files.length) {
        if (all) download(zip(files), `${base}.zip`);
        else download(new Blob([files[0].data]), files[0].name);
      }
      btn.textContent = failed ? `${failed} failed` : label;
    } catch (err) {
      console.error('Gallery save failed', err);
      btn.textContent = 'Save failed';
    } finally {
      saving = false;
      if (btn.textContent !== label) setTimeout(() => { btn.textContent = label; }, 3000);
    }
  }

  function draw() {
    const limX = (main.naturalWidth * scale + innerWidth) / 2 - 60;
    const limY = (main.naturalHeight * scale + innerHeight) / 2 - 60;
    x = Math.max(-limX, Math.min(limX, x));
    y = Math.max(-limY, Math.min(limY, y));
    main.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${scale})`;
  }
  function reset() {
    fit = Math.min(1, innerWidth * 0.95 / main.naturalWidth, innerHeight * 0.88 / main.naturalHeight) || 1;
    scale = fit; x = y = 0; draw();
  }
  function zoom(f, cx = innerWidth / 2, cy = innerHeight / 2) {
    const next = Math.max(fit / 2, Math.min(10, scale * f)), r = next / scale;
    const dx = cx - innerWidth / 2, dy = cy - innerHeight / 2;
    x = dx - (dx - x) * r; y = dy - (dy - y) * r; scale = next; draw();
  }
  function show(i) {
    index = (i + list.length) % list.length;
    const src = list[index];
    [...thumbs.children].forEach((t, n) => t.classList.toggle('on', n === index));
    const active = thumbs.children[index];
    thumbs.scrollLeft = active.offsetLeft - (thumbs.clientWidth - active.offsetWidth) / 2;
    const count = `${index + 1}/${list.length}`;
    info.textContent = count;
    setStatus('Loading…');
    main.style.visibility = 'hidden';
    let preview = false;
    main.onload = () => {
      main.style.visibility = '';
      info.textContent = `${count} · ${main.naturalWidth}×${main.naturalHeight}${preview ? ' · preview only' : ''}`;
      if (preview) setStatus('Original failed to load', true, true);
      else setStatus('');
      reset();
    };
    main.onerror = () => {
      if (preview) { setStatus('Failed to load', true); return; }
      preview = true;
      main.src = src;
    };
    main.src = orig(src);
  }
  function open(srcs, i = 0, name = 'x') {
    stopOpening();
    prefix = name; list = srcs; points.clear();
    box.style.display = 'block';
    overThumbs = false;
    prevBtn.hidden = nextBtn.hidden = thumbs.hidden = list.length < 2;
    thumbs.replaceChildren(...list.map((src, n) => el('button', { className: 'xg-thumb', title: `Image ${n + 1}`, onclick: () => show(n) },
      el('img', { src, draggable: false }))));
    document.documentElement.style.overflow = 'hidden';
    show(i);
    peek();
  }
  function close() {
    stopOpening();
    box.style.display = 'none';
    document.documentElement.style.overflow = '';
  }

  box.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    if (!points.size) moved = false;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY, onBackdrop: e.target === box });
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', (e) => {
    const p = points.get(e.pointerId);
    if (!p) return;
    const other = [...points].find(([id]) => id !== e.pointerId)?.[1];
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (other) { // pinch
      const before = Math.hypot(p.x - other.x, p.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before) zoom(after / before, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
      moved = true;
    } else {
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true; x += dx; y += dy; draw();
    }
    p.x = e.clientX; p.y = e.clientY;
  });
  const up = (e) => {
    const p = points.get(e.pointerId);
    points.delete(e.pointerId);
    if (e.type === 'pointerup' && p?.onBackdrop && !moved) close();
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
    zoom(Math.exp(-Math.max(-100, Math.min(100, px)) * 0.002), e.clientX, e.clientY);
  }, { passive: false });
  box.addEventListener('dblclick', (e) => {
    if (e.target.closest('button, .xg-thumbs')) return;
    if (Math.abs(scale - fit) < 0.01) zoom((fit < 1 ? 1 : 2) / scale, e.clientX, e.clientY);
    else reset();
  });
  addEventListener('resize', () => { if (box.style.display === 'block') reset(); });
  addEventListener('popstate', close); // browser Back/Forward
  addEventListener('keydown', (e) => {
    if (box.style.display !== 'block' || e.ctrlKey || e.metaKey || e.altKey) return;
    const action = { Escape: close, ArrowLeft: () => show(index - 1), ArrowRight: () => show(index + 1),
      '+': () => zoom(1.25), '=': () => zoom(1.25), '-': () => zoom(0.8), 0: reset }[e.key];
    if (action) { e.preventDefault(); e.stopImmediatePropagation(); action(); }
  }, true);

  // ---------- Mode toggle ----------
  let menuId;
  function menu() {
    if (menuId !== undefined) GM_unregisterMenuCommand(menuId);
    const caption = `Carousel click: ${mode === 'gallery' ? 'Gallery' : 'As-is'} (switch)`;
    menuId = GM_registerMenuCommand(caption, () => { mode = mode === 'gallery' ? 'asis' : 'gallery'; GM_setValue('mode', mode); menu(); }) ?? caption;
  }
  menu();
  GM_registerMenuCommand('Show diagnostics', () => alert(
    `posts: ${document.querySelectorAll('article').length}\nphoto links: ${document.querySelectorAll('article a[href*="/photo/"]').length}\n` +
    `images: ${document.querySelectorAll('article ' + MEDIA).length}\ngallery buttons: ${document.querySelectorAll('.xg-open').length}`));

  // One delegated listener, so re-rendered posts need no rebinding
  addEventListener('click', (e) => {
    if (mode !== 'gallery' || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest?.('a[href*="/photo/"]');
    if (!a) return;
    const article = a.closest('article') || a.parentElement;
    const srcs = photos(article, statusOf(a)), img = a.querySelector(MEDIA);
    if (!srcs.length || !img) return;
    e.preventDefault(); e.stopImmediatePropagation();
    open(srcs, Math.max(0, srcs.indexOf(img.src)), prefixOf(article, statusOf(a)));
  }, true);

  // ---------- Full aspect ratio (single media only) ----------
  const resized = new WeakMap(); // node -> { key, changes }
  function restore(node) {
    for (const [style, prop, before, after] of resized.get(node)?.changes || []) {
      if (style[prop] === after) style[prop] = before; // leave values X has since replaced
    }
    resized.delete(node);
    node.classList.remove('xg-full');
  }
  function uncrop(media, w, h) {
    if (!w || !h || h / w > MAX_TALL || w / h > MAX_WIDE) return;
    let node = media;
    for (let i = 0; i < 8 && node && node.tagName !== 'ARTICLE'; i++, node = node.parentElement) {
      const spacer = [...node.children].find((c) => c.style.paddingBottom && !c.childElementCount);
      if (!spacer) continue;
      if (resized.has(node)) return;
      const changes = [];
      const set = (style, prop, value) => {
        const before = style[prop];
        style[prop] = value;
        changes.push([style, prop, before, style[prop]]);
      };
      set(spacer.style, 'paddingBottom', `${h / w * 100}%`);
      set(node.style, 'width', '100%');
      set(node.style, 'maxWidth', `calc(85vh * ${w / h})`); // caps height without cropping
      resized.set(node, { key: mediaKey(media), changes });
      node.classList.add('xg-full');
      return;
    }
  }
  const mediaKey = (m) => (m.querySelector(MEDIA)?.src || m.currentSrc || m.src || '').split('?')[0];

  function scan() {
    document.querySelectorAll('article').forEach((article) => {
      const links = [...article.querySelectorAll('a[href*="/photo/"]')].filter((a) => a.querySelector(MEDIA));
      const ids = [...new Set(links.map(statusOf).filter(Boolean))];
      const multi = ids.find((id) => photos(article, id).length > 1);
      let btn = article.querySelector('.xg-open');
      const videos = article.querySelectorAll('video');
      const single = !multi && links.length + videos.length === 1 ? links[0] || videos[0] : null;
      // Undo resizing on anything X has reused for different media
      article.querySelectorAll('.xg-full').forEach((node) => {
        if (!single || !node.contains(single) || resized.get(node)?.key !== mediaKey(single)) restore(node);
      });
      if (multi) {
        if (!btn) {
          btn = el('button', { className: 'xg-open', title: 'Open gallery' });
          btn.onclick = (e) => { e.stopPropagation(); open(photos(article, btn.dataset.id), 0, prefixOf(article, btn.dataset.id)); };
          // action row: the group with several controls and no media
          const actions = [...article.querySelectorAll('[role="group"]')].find((g) =>
            !g.querySelector(MEDIA) && g.querySelectorAll('a,button,[role="button"]').length >= 3);
          if (actions) actions.before(btn); else article.append(btn);
        }
        // Match X's main text colour in light and dark themes
        const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
        btn.style.color = r + g + b > 382 ? '#0f1419' : '#e7e9ea';
        btn.dataset.id = multi;
        const text = `⊞ Gallery (${photos(article, multi).length})`;
        if (btn.textContent !== text) btn.textContent = text;
        return;
      }
      btn?.remove();
      if (!single) return;
      const img = links[0]?.querySelector(MEDIA);
      if (img) uncrop(single, img.naturalWidth, img.naturalHeight);
      else uncrop(single, single.videoWidth, single.videoHeight);
    });
  }

  let timer = 0;
  const schedule = () => { timer ||= setTimeout(() => { timer = 0; scan(); }, 150); };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  addEventListener('load', schedule, true);
  addEventListener('loadedmetadata', schedule, true);
  schedule();
})();
