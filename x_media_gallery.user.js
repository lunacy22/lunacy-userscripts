// ==UserScript==
// @name         X Full Aspect Ratio & Original Gallery
// @namespace    https://github.com/userscripts/x-full-aspect-gallery
// @version      2.13.5
// @description  Zoomable original-quality photo gallery for X posts and profile Media tabs.
// @updateURL    https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/x_media_gallery.meta.js
// @downloadURL  https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/x_media_gallery.user.js
// @homepageURL  https://github.com/lunacy22/lunacy-userscripts
// @supportURL   https://github.com/lunacy22/lunacy-userscripts/issues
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
// @sandbox      JavaScript
// @inject-into  page
// @run-at       document-idle
// ==/UserScript==
(() => {
  'use strict';

  const MAX_CONCURRENT_DOWNLOADS = 2;
  const MEDIA = 'img[src*="pbs.twimg.com/media/"]';
  const PHOTO_LINK = 'a[href*="/photo/"]';
  const storedMode = GM_getValue('mode', 'gallery');
  let mode = storedMode === 'asis' ? 'asis' : 'gallery';

  GM_addStyle(`
    .xg-btn{border:0;border-radius:99px;padding:6px 12px;background:#0009;color:#fff;font:600 13px sans-serif;cursor:pointer;text-shadow:0 1px 3px #000}
    #xg .xg-btn:disabled{opacity:.5;cursor:default}
    .xg-buttons{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
    .xg-open{border:1px solid #536471;background:none;font:600 13px sans-serif;cursor:pointer;padding:5px 12px;border-radius:99px}
    .xg-open:hover{background:#1d9bf01a}
    #xg{position:fixed;inset:0;z-index:99999;background:#0009;display:none;touch-action:none;user-select:none;overflow:hidden}
    #xg img.xg-main{position:absolute;left:50%;top:50%;max-width:none;cursor:grab}
    #xg img.xg-main:active{cursor:grabbing}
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
  `);

  const el = (tag, props = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key.includes('-')) node.setAttribute(key, value);
      else node[key] = value;
    }
    node.append(...kids);
    return node;
  };

  function imageURL(src) {
    try {
      const url = new URL(src, location.href);
      if (url.protocol !== 'https:' || url.hostname !== 'pbs.twimg.com') return null;
      return url;
    } catch {
      return null;
    }
  }

  function orig(src) {
    const url = imageURL(src);
    if (!url) throw new TypeError('Unsupported image URL');
    url.searchParams.set('name', 'orig');
    return url.href;
  }

  const statusOf = (anchor) => anchor?.getAttribute('href')?.match(/\/status\/(\d+)\/photo\//)?.[1] || null;
  // A photo belongs to the nearest post or quote card around it
  const SCOPE = 'article,[data-slot="embedded-tweet-frame"],[role="link"][data-href*="/status/"],[role="link"]:has(time)';
  const belongsTo = (node, scope) => node.closest(SCOPE) === scope;

  function photoNumberOf(anchor) {
    const number = Number(anchor.getAttribute('href')?.split('/photo/')[1]?.split(/[/?#]/)[0]);
    return Number.isInteger(number) && number > 0 ? number : null;
  }

  // Collect only photos belonging to the specified status ID within this article.
  function photos(article, id) {
    const found = new Map();
    article.querySelectorAll(`a[href*="/status/${id}/photo/"]`).forEach((anchor) => {
      if (!belongsTo(anchor, article)) return;
      const img = anchor.querySelector(MEDIA);
      if (!img) return;
      const number = photoNumberOf(anchor);
      const src = img.currentSrc || img.src;
      if (number !== null && src) found.set(number, src);
    });
    const sorted = [...found].sort((a, b) => a[0] - b[0]);
    const srcs = sorted.map((entry) => entry[1]);
    srcs.numbers = sorted.map((entry) => entry[0]);
    return srcs;
  }

  function prefixOf(article, id) {
    const anchor = [...article.querySelectorAll(`a[href*="/status/${id}/photo/"]`)]
      .find((candidate) => belongsTo(candidate, article));
    const href = anchor?.getAttribute('href') || '';
    const username = href.match(/([^/]+)\/status\//)?.[1] || 'x';
    return `${username}_${id}`.replace(/[^a-z0-9_-]/gi, '_').slice(0, 120) || `x_${id}`;
  }

  // Resolve effective light/dark button text color, skipping transparent ancestors.
  function getButtonTextColor() {
    let current = document.body;
    while (current) {
      const bg = getComputedStyle(current).backgroundColor;
      const nums = bg.match(/[\d.]+/g)?.map(Number) || [];
      const [red = 0, green = 0, blue = 0, alpha = 1] = nums;
      if (alpha > 0) return red + green + blue > 382 ? '#0f1419' : '#e7e9ea';
      current = current.parentElement;
    }
    return '#e7e9ea';
  }

  // ---------- Gallery ----------
  let list = [];
  let prefix = 'x';
  let index = 0;
  let scale = 1;
  let fit = 1;
  let x = 0;
  let y = 0;
  let moved = false;
  let imageWidth = 0;
  let imageHeight = 0;
  let imageRequest = 0;
  let activeLoader = null;
  let previousFocus = null;
  let previousOverflow = null;
  const points = new Map();

  const main = el('img', { className: 'xg-main', draggable: false, alt: 'Original image' });
  const info = el('span');
  const button = (text, fn, label = text, shortcut = '', ariaShortcut = '') => {
    const node = el('button', {
      className: 'xg-btn', textContent: text, type: 'button', 'aria-label': label, onclick: fn,
    });
    // Native title tooltips work without another overlay and remain available to assistive tech.
    if (shortcut) node.title = `${label} (${shortcut})`;
    if (ariaShortcut) node.setAttribute('aria-keyshortcuts', ariaShortcut);
    return node;
  };
  const row = (...kids) => el('div', { className: 'xg-row' }, ...kids);
  const prevBtn = button('‹', () => step(-1), 'Previous image', '←', 'ArrowLeft');
  const nextBtn = button('›', () => step(1), 'Next image', '→', 'ArrowRight');
  const closeBtn = button('✕', () => close(), 'Close gallery', 'Esc', 'Escape');
  prevBtn.className += ' xg-nav xg-prev';
  nextBtn.className += ' xg-nav xg-next';

  // Each record's prefix is "<user>_<post id>"
  const viewBtn = button('View post', () => {
    const [, user, id] = list[index]?.prefix.match(/^(.*)_(\d+)$/) || [];
    if (id) GM_openInTab(`${location.origin}/${user === 'x' ? 'i' : user}/status/${id}`, { active: false });
  }, 'Open original post', 'V', 'V');

  const openBtn = button('Open tab', () => {
    const src = list[index]?.src;
    if (!src) return;
    try {
      GM_openInTab(orig(src), { active: false });
    } catch (error) {
      console.warn('Could not open image URL', error);
      setStatus('Invalid image URL', false, true);
    }
  }, 'Open original image in a new tab', 'O', 'O');

  const loadBtn = button('Load all post photos', () => loadPost(), 'Load all photos from this post', 'M', 'M');
  const postNote = el('span', { role: 'status' });
  const openAllBtn = button('Open all', openAll, 'Open all images in separate tabs', 'A', 'A');
  const saveBtn = button('Download', () => save([list[index]].filter(Boolean), saveBtn), 'Download current image', 'D', 'D');
  const saveAllBtn = button('Download all', () => save(list.slice(), saveAllBtn), 'Download all images', 'Shift+D', 'Shift+D');

  const bar = el('div', { className: 'xg-bar' },
    row(info,
      button('Fit', () => reset(), 'Fit image to window', 'F / 0', 'F 0'),
      button('1:1', () => zoom(1 / scale), 'Show image at 100% scale', '1', '1'),
      closeBtn),
    postNote, loadBtn, viewBtn, openBtn, openAllBtn, saveBtn, saveAllBtn);

  const thumbs = el('div', { className: 'xg-thumbs' });
  const statusText = el('span');
  const retryBtn = button('Retry', () => show(index), 'Retry loading image', 'R', 'R');
  const status = el('div', { className: 'xg-status', role: 'status', 'aria-live': 'polite' }, statusText, retryBtn);

  const box = el('div', {
    id: 'xg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Original image gallery',
    'aria-hidden': 'true', tabIndex: -1,
  }, main, prevBtn, nextBtn, bar, thumbs, status);

  document.body.append(box);

  function setStatus(text, retry = false, low = false) {
    status.hidden = !text;
    statusText.textContent = text;
    retryBtn.hidden = !retry;
    status.classList.toggle('low', low);
  }

  // The thumbnail strip scrolls horizontally instead of zooming the image.
  thumbs.addEventListener('wheel', (event) => {
    event.preventDefault();
    event.stopPropagation();
    thumbs.scrollLeft += (event.deltaX || event.deltaY) * (event.deltaMode === 1 ? 33 : 1);
  }, { passive: false });

  let hideTimer = 0;
  let overThumbs = false;

  function peek() {
    clearTimeout(hideTimer);
    thumbs.classList.remove('away');
    if (
      !overThumbs &&
      !thumbs.hidden &&
      box.style.display === 'block' &&
      !thumbs.querySelector(':focus-visible')
    ) {
      hideTimer = setTimeout(() => thumbs.classList.add('away'), 2000);
    }
  }

  // Keep thumbnails visible when navigated via keyboard Tab.
  thumbs.addEventListener('focusin', (event) => {
    if (!event.target.matches(':focus-visible')) return;
    clearTimeout(hideTimer);
    thumbs.classList.remove('away');
  });
  thumbs.addEventListener('focusout', (event) => {
    if (!thumbs.contains(event.relatedTarget)) peek();
  });

  function hover(over) {
    if (over === overThumbs) return;
    overThumbs = over;
    peek();
  }

  const atBottom = (event) => !thumbs.hidden && event.clientY >= innerHeight - 84;
  box.addEventListener('pointermove', (event) => hover(atBottom(event)));
  box.addEventListener('pointerdown', (event) => hover(atBottom(event)));
  box.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') hover(false); });
  box.addEventListener('pointercancel', () => hover(false));
  box.addEventListener('pointerleave', () => hover(false));

  // ---------- Open / download ----------
  let openTimer = 0;

  function stopOpening() {
    clearTimeout(openTimer);
    openTimer = 0;
    openAllBtn.textContent = 'Open all';
    openAllBtn.title = 'Open all images in separate tabs (A)';
  }

  // Open one background tab every 800ms; clicking the button again stops the queue.
  function openAll() {
    if (openTimer) {
      stopOpening();
      return;
    }

    const queue = list.map(({ src }) => {
      try { return orig(src); } catch { return null; }
    }).filter(Boolean);

    let nextIndex = 0;

    const next = () => {
      try {
        if (nextIndex >= queue.length) {
          stopOpening();
          return;
        }

        GM_openInTab(queue[nextIndex++], { active: false });

        if (nextIndex >= queue.length) {
          stopOpening();
          return;
        }

        openAllBtn.textContent = `Stop (${nextIndex}/${queue.length})`;
        openAllBtn.title = 'Stop opening tabs (A)';
        openTimer = setTimeout(next, 800);
      } catch (error) {
        console.error('Gallery tab opening failed', error);
        stopOpening();
      }
    };

    next();
  }

  function getBytes(url) {
    return new Promise((resolve, reject) => GM_xmlhttpRequest({
      method: 'GET',
      url,
      responseType: 'arraybuffer',
      timeout: 60000,
      onload: (response) => {
        if (response.status < 200 || response.status >= 300 || !response.response) {
          reject(new Error(`HTTP ${response.status || 'error'}`));
          return;
        }

        const contentType = response.responseHeaders?.match(/(?:^|\r?\n)content-type:\s*([^;\r\n]+)/i)?.[1]?.trim().toLowerCase() || '';
        resolve({ data: new Uint8Array(response.response), mime: contentType });
      },
      onerror: reject,
      ontimeout: () => reject(new Error('Request timed out')),
    }));
  }

  function normalizeExt(raw) {
    const ext = raw?.toLowerCase();
    if (!['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tif', 'tiff'].includes(ext)) return null;
    if (ext === 'jpeg') return 'jpg';
    if (ext === 'tiff') return 'tif';
    return ext;
  }

  function extensionFor(src, mime) {
    const byMime = {
      'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png',
      'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif',
      'image/bmp': 'bmp', 'image/tiff': 'tif',
    };

    if (byMime[mime]) return byMime[mime];

    const url = imageURL(src);
    if (!url) return 'jpg';

    return (
      normalizeExt(url.searchParams.get('format')) ||
      normalizeExt(url.pathname.match(/\.([a-z0-9]+)$/i)?.[1]) ||
      'jpg'
    );
  }

  function fileName(base, src, number, mime) {
    return `${base}_${String(number + 1).padStart(2, '0')}.${extensionFor(src, mime)}`;
  }

  function download(blob, name) {
    const objectURL = URL.createObjectURL(blob);
    const anchor = el('a', { href: objectURL, download: name, style: 'display:none' });
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectURL), 60000);
  }

  const crcTable = Array.from({ length: 256 }, (_, number) => {
    for (let bit = 0; bit < 8; bit++) {
      number = number & 1 ? 0xedb88320 ^ (number >>> 1) : number >>> 1;
    }
    return number >>> 0;
  });

  const crc32 = (data) => {
    let crc = -1;
    for (let i = 0; i < data.length; i++) {
      crc = crcTable[(crc ^ data[i]) & 255] ^ (crc >>> 8);
    }
    return (crc ^ -1) >>> 0;
  };

  // Uncompressed ZIP: image files are already compressed. Reject ZIP32 overflows
  // explicitly instead of silently generating a corrupt archive.
  function zip(files) {
    if (files.length > 0xffff) throw new Error('Too many files for a standard ZIP archive');

    const littleEndian = (...fields) => {
      const bytes = new Uint8Array(fields.reduce((total, field) => total + field[1], 0));
      let offset = 0;

      for (const [value, size] of fields) {
        for (let i = 0; i < size; i++) bytes[offset++] = (value >>> (8 * i)) & 255;
      }

      return bytes;
    };

    const parts = [];
    const directory = [];
    let offset = 0;

    for (const { name, data } of files) {
      const encodedName = new TextEncoder().encode(name);

      if (encodedName.length > 0xffff || data.length > 0xffffffff || offset > 0xffffffff) {
        throw new Error('Archive exceeds standard ZIP32 limits');
      }

      const common = [
        [20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2],
        [crc32(data), 4], [data.length, 4], [data.length, 4],
        [encodedName.length, 2], [0, 2],
      ];

      parts.push(littleEndian([0x04034b50, 4], ...common), encodedName, data);

      directory.push(
        littleEndian([0x02014b50, 4], [20, 2], ...common,
          [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]),
        encodedName,
      );

      offset += 30 + encodedName.length + data.length;
    }

    const directorySize = directory.reduce((total, part) => total + part.length, 0);

    if (offset > 0xffffffff || directorySize > 0xffffffff || offset + directorySize > 0xffffffff) {
      throw new Error('Archive exceeds standard ZIP32 limits');
    }

    return new Blob([
      ...parts,
      ...directory,
      littleEndian([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2],
        [directorySize, 4], [offset, 4], [0, 2]),
    ], { type: 'application/zip' });
  }

  let saving = false;
  const saveResetTimers = new WeakMap();

  async function save(records, btn) {
    if (!records.length) return;
    if (saving) return;
    if (records.length > 50 && !confirm(`Download ${records.length} original photos into one zip?`)) return;

    saving = true;
    saveBtn.disabled = saveAllBtn.disabled = true;

    clearTimeout(saveResetTimers.get(btn));
    saveResetTimers.delete(btn);

    const originalLabel = btn === saveAllBtn ? 'Download all' : 'Download';
    const base = prefix;
    const isAll = btn === saveAllBtn;
    let completed = 0;
    let failed = 0;

    btn.textContent = `Saving 0/${records.length}`;

    try {
      // Use a small worker pool to cap simultaneous requests without reverting
      // to fully sequential downloads. Store by source index to preserve ZIP order.
      const results = new Array(records.length);
      let nextIndex = 0;

      async function downloadWorker() {
        while (true) {
          const i = nextIndex++;
          if (i >= records.length) return;
          const { src, prefix: owner, number } = records[i];

          try {
            const response = await getBytes(orig(src));
            results[i] = {
              status: 'fulfilled',
              value: {
                name: fileName(owner, src, number - 1, response.mime),
                data: response.data,
                mime: response.mime,
              },
            };
          } catch (error) {
            console.warn(`Could not download gallery image ${i + 1}`, error);
            results[i] = { status: 'rejected', reason: error };
          } finally {
            completed++;
            btn.textContent = `Saving ${completed}/${records.length}`;
          }
        }
      }

      const workerCount = Math.min(MAX_CONCURRENT_DOWNLOADS, records.length);
      await Promise.all(Array.from({ length: workerCount }, () => downloadWorker()));

      const files = [];

      for (const result of results) {
        if (result?.status === 'fulfilled') {
          files.push(result.value);
        } else {
          failed++;
        }
      }

      if (files.length) {
        if (isAll) {
          download(zip(files), `${base}.zip`);
        } else {
          download(
            new Blob([files[0].data], { type: files[0].mime || 'application/octet-stream' }),
            files[0].name,
          );
        }
      }

      btn.textContent = failed ? `${failed} failed` : (files.length ? 'Saved' : 'Download failed');
    } catch (error) {
      console.error('Gallery save failed', error);
      btn.textContent = 'Save failed';
    } finally {
      saving = false;
      saveBtn.disabled = saveAllBtn.disabled = false;

      if (btn.textContent !== originalLabel) {
        const timerId = setTimeout(() => {
          btn.textContent = originalLabel;
          saveResetTimers.delete(btn);
        }, 3000);
        saveResetTimers.set(btn, timerId);
      }
    }
  }

  // ---------- Image display / interaction ----------
  function draw() {
    if (!imageWidth || !imageHeight) return;

    // Keep the generous legacy pan range. The tighter image-overflow bounds
    // made movement nearly impossible while the image was fitted to the viewport.
    // The Fit button remains the quick way to recenter an image after dragging.
    const limitX = Math.max(0, (imageWidth * scale + innerWidth) / 2 - 60);
    const limitY = Math.max(0, (imageHeight * scale + innerHeight) / 2 - 60);

    x = Math.max(-limitX, Math.min(limitX, x));
    y = Math.max(-limitY, Math.min(limitY, y));

    main.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${scale})`;
  }

  function reset() {
    if (!imageWidth || !imageHeight) return;

    fit = Math.min(1, innerWidth * 0.95 / imageWidth, innerHeight * 0.88 / imageHeight) || 1;
    scale = fit;
    x = 0;
    y = 0;

    draw();
  }

  function zoom(factor, centerX = innerWidth / 2, centerY = innerHeight / 2) {
    if (!imageWidth || !imageHeight || !Number.isFinite(factor) || factor <= 0) return;

    const next = Math.max(fit / 2, Math.min(10, scale * factor));
    const ratio = next / scale;

    const dx = centerX - innerWidth / 2;
    const dy = centerY - innerHeight / 2;

    x = dx - (dx - x) * ratio;
    y = dy - (dy - y) * ratio;
    scale = next;

    draw();
  }

  function cancelImageLoad() {
    if (!activeLoader) return;

    activeLoader.onload = null;
    activeLoader.onerror = null;
    activeLoader.src = '';
    activeLoader = null;
  }

  function show(requestedIndex) {
    if (!list.length) return;

    index = ((requestedIndex % list.length) + list.length) % list.length;

    const { src } = list[index];
    const request = ++imageRequest;

    cancelImageLoad();

    imageWidth = 0;
    imageHeight = 0;

    main.style.visibility = 'hidden';
    main.removeAttribute('src');

    setStatus('Loading…');

    markThumb();
    markPost();
    info.textContent = `${index + 1}/${list.length}`;
    if (feed) followPage();

    let originalURL;

    try {
      originalURL = orig(src);
    } catch (error) {
      console.warn('Invalid gallery image URL', error);
      setStatus('Invalid image URL', true);
      return;
    }

    const previewURL = src;

    const loadCandidate = (url, isPreview) => {
      const loader = new Image();
      activeLoader = loader;
      loader.decoding = 'async';

      loader.onload = () => {
        if (request !== imageRequest) return;

        activeLoader = null;

        imageWidth = loader.naturalWidth;
        imageHeight = loader.naturalHeight;

        if (!imageWidth || !imageHeight) {
          setStatus('Image has invalid dimensions', true);
          return;
        }

        main.src = url;
        main.style.visibility = '';

        info.textContent = `${index + 1}/${list.length} · ${imageWidth}×${imageHeight}${isPreview ? ' · preview only' : ''}`;

        if (isPreview) {
          setStatus('Original failed to load', true, true);
        } else {
          setStatus('');
        }

        reset();
      };

      loader.onerror = () => {
        if (request !== imageRequest) return;

        activeLoader = null;

        if (!isPreview && previewURL !== url) {
          loadCandidate(previewURL, true);
        } else {
          main.removeAttribute('src');
          setStatus('Failed to load', true);
        }
      };

      loader.src = url;
    };

    loadCandidate(originalURL, false);
  }

  // ---------- Profile Media tab ----------
  // Tiles are not inside articles, and X drops them as you scroll, so remember every one seen.
  let feed = null; // { user, items: Map(key -> record), sorted: [record], waiting, notice, timer }
  const onMediaTab = () => /^\/[^/]+\/media\/?$/.test(location.pathname);
  const tileLinks = () => [...(document.querySelector('main') || document.body).querySelectorAll(PHOTO_LINK)]
    .filter((a) => !box.contains(a) && statusOf(a) && photoNumberOf(a) && a.querySelector(MEDIA));
  const tileKey = (a) => `${statusOf(a)}/${photoNumberOf(a)}`;

  // Newest post first, matching the grid. list[i] always belongs to feed.sorted[i].
  function collectTiles() {
    let added = false;
    for (const a of tileLinks()) {
      const key = tileKey(a);
      const top = a.getBoundingClientRect().top + scrollY; // lets us return after X drops the tile
      const known = feed.items.get(key);
      if (known) { known.top = top; continue; }
      const img = a.querySelector(MEDIA);
      const src = img.currentSrc || img.src;
      if (!imageURL(src)) continue;
      const id = statusOf(a);
      const user = a.getAttribute('href').match(/([^/]+)\/status\//)?.[1] || feed.user;
      feed.items.set(key, { key, id, order: BigInt(id), number: photoNumberOf(a), src, top, prefix: `${user}_${id}` });
      added = true;
    }
    if (added) sortFeed();
    return added;
  }

  function sortFeed() {
    feed.sorted = [...feed.items.values()].sort((a, b) =>
      (a.order === b.order ? a.number - b.number : a.order > b.order ? -1 : 1));
  }

  // Resolve linked Relay records without recursively walking unrelated tweet fields.
  function resolveRelayCollection(value, source, depth = 0) {
    if (!value || depth > 8) return [];
    if (Array.isArray(value)) {
      return value.flatMap((item) => resolveRelayCollection(item, source, depth + 1));
    }
    if (Array.isArray(value.__refs)) {
      return value.__refs.flatMap((ref) =>
        resolveRelayCollection(source.get(ref), source, depth + 1)
      );
    }
    if (value.__ref) {
      return resolveRelayCollection(source.get(value.__ref), source, depth + 1);
    }
    return [value];
  }

  // The redesigned X client keeps the full post media collection in Relay even when
  // the Media tab DOM renders only the first photo. This must run in the page realm:
  // content-world/Xray wrappers can hide or block access to React Fiber properties.
  function relayPhotoSourcesFromElement(element, id) {
    if (!element || !id) return null;

    try {
      const el = element.wrappedJSObject || element;
      const fiberKey = Object.keys(el).find((key) => key.startsWith('__reactFiber$'));
      if (!fiberKey) return null;

      for (let fiber = el[fiberKey], depth = 0;
           fiber && depth < 800;
           fiber = fiber.return, depth++) {
        const props = fiber.memoizedProps;
        if (!props) continue;

        // Some X components already carry the complete media list in their props.
        const directList = props.mediaItems || props.tweet?.media_entities2 ||
          props.tweet?.legacy?.extended_entities?.media;
        if (Array.isArray(directList) && directList.some((item) => item?.media_url_https)) {
          return [...new Set(directList
            .filter((item) => item?.type === 'photo' && imageURL(item.media_url_https))
            .map((item) => item.media_url_https))];
        }

        const environment = [
          props,
          props.value,
          props.environment,
          props.value?.environment,
        ].find((candidate) => candidate && typeof candidate.getStore === 'function');

        if (!environment) continue;

        const source = environment.getStore()?.getSource();
        if (!source || typeof source.get !== 'function') continue;

        const tweet = source.get(btoa(`Tweet:${id}`));
        if (!tweet) continue;

        const collection = tweet.media_entities2 ?? tweet.legacy?.extended_entities?.media;
        if (!collection) {
          // Another provider/store may exist higher in the React tree.
          continue;
        }

        const media = resolveRelayCollection(collection, source);
        const urls = media
          .filter((item) => item?.type === 'photo' && imageURL(item.media_url_https))
          .map((item) => item.media_url_https);

        return [...new Set(urls)];
      }
    } catch (error) {
      console.warn('Could not retrieve post photos from X Relay store', error);
    }

    return null;
  }

  function getPostPhotos(record) {
    if (!record) return null;
    if (record.relayPhotos !== undefined) return record.relayPhotos;

    // The tile's image is the best React Fiber starting point in the current X UI;
    // nearby wrappers are fallbacks in case the tile markup changes.
    const links = tileLinks();
    const tile = links.find((anchor) => tileKey(anchor) === record.key) ||
      links.find((anchor) => statusOf(anchor) === record.id);

    if (!tile) return null;

    // X currently attaches the most useful React props to the media image itself.
    const image = tile.querySelector(MEDIA);
    const candidates = image ? [image, tile] : [tile];
    for (let parent = tile.parentElement, depth = 0;
         parent && depth < 5;
         parent = parent.parentElement, depth++) {
      candidates.push(parent);
    }

    for (const element of candidates) {
      const sources = relayPhotoSourcesFromElement(element, record.id);
      if (sources !== null) {
        record.relayPhotos = sources;
        return sources;
      }
    }

    return null;
  }

  function loadPost() {
    const current = feed;
    const record = list[index];
    if (!current || !record || record.total) return;

    const srcs = getPostPhotos(record);
    if (!Array.isArray(srcs)) {
      setStatus('X media data is unavailable for this post. Reopen the Media tab and try again.', false, true);
      return;
    }

    if (srcs.length === 0) {
      setStatus('No photo records were found in X media data.', false, true);
      return;
    }

    if (srcs.length === 1) {
      record.total = 1;
      markPost();
      setStatus('This post has only one photo', false, true);
      return;
    }

    loadBtn.disabled = true;
    loadBtn.textContent = 'Loading post…';

    try {
      srcs.forEach((src, n) => {
        const key = `${record.id}/${n + 1}`;
        const item = current.items.get(key) || { ...record, key };
        Object.assign(item, {
          number: n + 1,
          src,
          total: srcs.length,
          relayPhotos: srcs,
        });
        current.items.set(key, item);
      });

      record.total = srcs.length;
      sortFeed();
      refreshFeed();
    } catch (error) {
      console.warn('Could not load the post photos', error);
      if (feed === current && list[index]?.id === record.id) {
        setStatus('Could not load this post.', false, true);
      }
    } finally {
      loadBtn.disabled = false;
      markPost();
    }
  }

  // Show the button only when Relay confirms that this post has multiple photos.
  function markPost() {
    const record = feed && list[index];
    const srcs = record ? getPostPhotos(record) : null;
    const multi = Array.isArray(srcs) && srcs.length > 1;

    loadBtn.hidden = !record || !multi || !!record.total;
    if (!loadBtn.disabled) loadBtn.textContent = 'Load all post photos';

    postNote.textContent = !record ? ''
      : record.total > 1 ? `Photo ${record.number} of ${record.total} in this post`
        : multi ? '⧉ This post has more photos'
          : srcs === null ? 'Media info unavailable — try reopening this tile' : '';
    postNote.hidden = !postNote.textContent;
  }

  function openFeed(anchor) {
    feed = {
      user: location.pathname.split('/')[1],
      items: new Map(),
      sorted: [],
      waiting: false,
      notice: false,
      timer: 0,
    };
    collectTiles();
    const items = feed.sorted;
    const start = items.findIndex((item) => item.key === tileKey(anchor));
    const current = feed; // open() resets state for ordinary galleries
    open(items, Math.max(0, start), `${current.user}_media`, current);
  }

  function syncFeed() {
    if (!feed || box.style.display !== 'block') return;
    if (collectTiles()) refreshFeed();
    else markPost(); // an already-known tile may have been re-mounted by X virtualization
  }

  function refreshFeed() {
    const key = thumbs.children[index]?.dataset.key;
    list = feed.sorted;
    index = Math.max(0, feed.sorted.findIndex((item) => item.key === key));
    buildThumbs();
    markThumb();
    markPost();
    info.textContent = info.textContent.replace(/^\d+\/\d+/, `${index + 1}/${list.length}`);
    prevBtn.hidden = nextBtn.hidden = thumbs.hidden = list.length < 2;
    const waiting = feed.waiting;
    if (feed.notice) { // new photos arrived, so the old message is wrong
      stopWaiting();
      setStatus('');
    }
    if (waiting && index < list.length - 1) {
      show(index + 1);
    }
  }

  function stopWaiting() {
    if (!feed) return;
    clearTimeout(feed.timer);
    feed.waiting = feed.notice = false;
  }

  // Keep the page behind the gallery in step so X lazy-loads the neighbours
  function followPage() {
    const item = feed.sorted[index];
    const tile = tileLinks().find((a) => statusOf(a) === item.id);
    // Near the end, put the tile at the top: it stays visible, with room below for X to load more
    const nearEnd = index >= list.length - 4;
    const block = nearEnd ? 'start' : 'center';
    if (tile) return tile.scrollIntoView({ block });
    scrollTo(0, Math.max(0, item.top - (nearEnd ? 0 : innerHeight / 2)));
    seekTile(item, block, 8);
  }

  // The stored position can be stale (e.g. after a resize), so walk toward the tile
  function seekTile(item, block, tries) {
    const targetFeed = feed;
    setTimeout(() => {
      if (!targetFeed || feed !== targetFeed || list[index]?.key !== item.key) return;
      const links = tileLinks();
      const found = links.find((a) => statusOf(a) === item.id);
      if (found) return found.scrollIntoView({ block });
      const rank = new Map(feed.sorted.map((record, n) => [record.key, n]));
      // Judge only by tiles on screen: others may be left over from before the jump
      const loaded = links.filter((a) => { const r = a.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
        .map((a) => rank.get(tileKey(a))).filter((n) => n !== undefined);
      const target = rank.get(item.key);
      if (loaded.length && loaded.every((n) => n < target)) scrollBy(0, innerHeight * 0.8);
      else if (loaded.length && loaded.every((n) => n > target)) scrollBy(0, -innerHeight * 0.8);
      if (tries > 1) seekTile(item, block, tries - 1);
    }, 300);
  }

  function step(delta) {
    if (!feed) return show(index + delta);
    stopWaiting();
    const target = index + delta;
    if (target < 0) return;
    if (target < list.length) return show(target);
    feed.waiting = feed.notice = true;
    setStatus('Loading more\u2026', false, true);
    scrollBy(0, innerHeight);
    feed.timer = setTimeout(() => {
      feed.waiting = false;
      setStatus('No more photos loaded', false, true);
    }, 5000);
  }

  function buildThumbs() {
    const existing = new Map([...thumbs.children].map((node) => [node.dataset.key, node]));
    list.forEach(({ key, src }, number) => {
      let node = existing.get(key);
      if (!node) {
        node = el('button', {
          className: 'xg-thumb',
          type: 'button',
          onclick: (event) => {
            if (event.detail) node.blur(); // mouse click: don't keep focus on the strip
            stopWaiting();
            show([...thumbs.children].indexOf(node));
          },
        }, el('img', { src, loading: 'lazy', decoding: 'async', draggable: false, alt: '' }));
        node.dataset.key = key;
      }
      node.title = `Image ${number + 1} — select image`;
      node.setAttribute('aria-label', `Show image ${number + 1}`);
      if (thumbs.children[number] !== node) thumbs.insertBefore(node, thumbs.children[number] || null);
    });
  }

  function markThumb() {
    [...thumbs.children].forEach((thumb, number) => thumb.classList.toggle('on', number === index));
    const active = thumbs.children[index];
    if (active) thumbs.scrollLeft = active.offsetLeft - (thumbs.clientWidth - active.offsetWidth) / 2;
  }

  function lockPageScroll() {
    if (previousOverflow) return;

    const style = document.documentElement.style;

    previousOverflow = {
      value: style.getPropertyValue('overflow'),
      priority: style.getPropertyPriority('overflow'),
    };

    style.setProperty('overflow', 'hidden');
  }

  function restorePageScroll() {
    if (!previousOverflow) return;

    const style = document.documentElement.style;

    if (previousOverflow.value) {
      style.setProperty('overflow', previousOverflow.value, previousOverflow.priority);
    } else {
      style.removeProperty('overflow');
    }

    previousOverflow = null;
  }

  function open(srcs, requestedIndex = 0, name = 'x', source = null) {
    // Feed records arrive ready-made; a post's photo URLs are turned into the same shape
    const base = String(name || 'x').replace(/[^a-z0-9_-]/gi, '_').slice(0, 120) || 'x';
    const records = source ? srcs : srcs.filter((src) => imageURL(src))
      .map((src, i) => ({ key: String(i), src, prefix: base, number: i + 1 }));

    if (!records.length) return;

    stopOpening();
    stopWaiting();
    cancelImageLoad();
    imageRequest++;
    feed = source;
    openAllBtn.hidden = !!feed; // the media tab can hold hundreds

    prefix = base;
    list = records;

    points.clear();
    moved = false;

    if (box.style.display !== 'block') {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      lockPageScroll();
    }

    box.style.display = 'block';
    box.setAttribute('aria-hidden', 'false');

    overThumbs = false;

    prevBtn.hidden = nextBtn.hidden = thumbs.hidden = list.length < 2;
    thumbs.classList.remove('away');

    thumbs.replaceChildren();
    buildThumbs();

    show(requestedIndex);
    peek();
    closeBtn.focus({ preventScroll: true });
  }

  function close() {
    if (box.style.display !== 'block') return;

    stopOpening();
    stopWaiting();
    feed = null;
    clearTimeout(hideTimer);

    imageRequest++;
    cancelImageLoad();

    points.clear();
    moved = false;

    box.style.display = 'none';
    box.setAttribute('aria-hidden', 'true');

    main.removeAttribute('src');
    main.style.visibility = 'hidden';

    thumbs.replaceChildren();
    thumbs.classList.remove('away');

    list = [];

    imageWidth = imageHeight = 0;

    restorePageScroll();

    if (previousFocus?.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }

    previousFocus = null;
  }

  box.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest?.('button')) return; // left button only
    // A scrollable strip (and its scrollbar) is for scrolling, not for moving the image
    if (event.target === thumbs && (event.pointerType === 'touch' || thumbs.scrollWidth > thumbs.clientWidth)) return;

    if (!points.size) moved = false;

    points.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      onBackdrop: event.target === box,
    });

    try {
      box.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer may already be unavailable. */
    }
  });

  box.addEventListener('pointermove', (event) => {
    const point = points.get(event.pointerId);

    if (!point) return;
    // The release can get lost, e.g. to a context menu
    if (event.pointerType === 'mouse' && !event.buttons) return points.delete(event.pointerId);

    const other = [...points].find(([pointerId]) => pointerId !== event.pointerId)?.[1];

    const dx = event.clientX - point.x;
    const dy = event.clientY - point.y;

    if (other) {
      const before = Math.hypot(point.x - other.x, point.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);

      if (before) {
        zoom(after / before, (event.clientX + other.x) / 2, (event.clientY + other.y) / 2);
      }

      moved = true;
    } else {
      if (!moved && Math.hypot(dx, dy) < 4) return;

      moved = true;
      x += dx;
      y += dy;

      draw();
    }

    point.x = event.clientX;
    point.y = event.clientY;
  });

  const finishPointer = (event) => {
    const point = points.get(event.pointerId);

    points.delete(event.pointerId);

    if (event.type === 'pointerup' && point?.onBackdrop && !moved) {
      close();
    }

    if (!points.size) moved = false;
  };

  box.addEventListener('pointerup', finishPointer);
  box.addEventListener('pointercancel', finishPointer);

  box.addEventListener('wheel', (event) => {
    event.preventDefault();

    const pixels = event.deltaY * (event.deltaMode === 1 ? 33 : 1);

    zoom(
      Math.exp(-Math.max(-100, Math.min(100, pixels)) * 0.002),
      event.clientX,
      event.clientY,
    );
  }, { passive: false });

  box.addEventListener('dblclick', (event) => {
    if (event.target.closest?.('button, .xg-thumbs')) return;

    if (Math.abs(scale - fit) < 0.01) {
      zoom((fit < 1 ? 1 : 2) / scale, event.clientX, event.clientY);
    } else {
      reset();
    }
  });

  addEventListener('resize', () => {
    if (box.style.display === 'block') reset();
  });

  addEventListener('popstate', close);

  function isEditableTarget(target) {
    const element = target instanceof Element ? target : target?.parentElement;
    return !!element?.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]');
  }

  function clickAvailable(control) {
    if (!control.hidden && !control.disabled) control.click();
  }

  addEventListener('keydown', (event) => {
    if (box.style.display !== 'block' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (isEditableTarget(event.target)) return;

    event.stopPropagation(); // keep X's shortcuts off the page behind the gallery

    if (event.key === 'Tab') {
      const focusable = [...box.querySelectorAll('button:not([hidden]):not(:disabled)')]
        .filter((node) => node.offsetParent !== null);

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!box.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }

      return;
    }

    let action = null;
    const key = event.key;

    // Shift is reserved for the explicit Download all chord, plus '+' on keyboards
    // where it is produced by Shift+=.
    if (event.shiftKey) {
      if (event.code === 'KeyD') action = () => clickAvailable(saveAllBtn);
      else if (key === '+') action = () => zoom(1.25);
      else return;
    } else {
      switch (key) {
        case 'Escape': action = close; break;
        case 'ArrowLeft': action = () => step(-1); break;
        case 'ArrowRight': action = () => step(1); break;
        case '+':
        case '=': action = () => zoom(1.25); break;
        case '-': action = () => zoom(0.8); break;
        case '0': action = reset; break;
        case '1': action = () => zoom(1 / scale); break;
        default: break;
      }

      if (!action) {
        switch (event.code) {
          case 'KeyF': action = reset; break;
          case 'KeyV': action = () => clickAvailable(viewBtn); break;
          case 'KeyO': action = () => clickAvailable(openBtn); break;
          case 'KeyM': action = () => clickAvailable(loadBtn); break;
          case 'KeyA': action = () => clickAvailable(openAllBtn); break;
          case 'KeyD': action = () => clickAvailable(saveBtn); break;
          case 'KeyR': action = () => clickAvailable(retryBtn); break;
          default: break;
        }
      }
    }

    // Let held arrows/zoom keys repeat, but never repeatedly trigger downloads or tabs.
    if (event.repeat && !['ArrowLeft', 'ArrowRight', '+', '=', '-'].includes(key)) return;

    if (action) {
      event.preventDefault();
      event.stopImmediatePropagation();
      action();
    }
  }, true);

  // ---------- Mode toggle ----------
  let menuId;

  function menu() {
    if (menuId !== undefined) GM_unregisterMenuCommand(menuId);

    const caption = `Photo click: ${mode === 'gallery' ? 'Gallery' : 'As-is'} (switch)`;

    menuId = GM_registerMenuCommand(caption, () => {
      mode = mode === 'gallery' ? 'asis' : 'gallery';
      GM_setValue('mode', mode);
      menu();
    }) ?? caption;
  }

  menu();

  GM_registerMenuCommand('Show diagnostics', () => alert(
    `posts: ${document.querySelectorAll('article').length}\n` +
    `photo links: ${document.querySelectorAll(`article ${PHOTO_LINK}`).length}\n` +
    `images: ${document.querySelectorAll(`article ${MEDIA}`).length}\n` +
    `gallery buttons: ${document.querySelectorAll('.xg-open').length}`,
  ));

  // One delegated listener handles posts inserted or rerendered by X.
  addEventListener('click', (event) => {
    if (mode !== 'gallery' || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const anchor = event.target.closest?.(PHOTO_LINK);

    if (!anchor) return;

    if (onMediaTab() && !anchor.closest('article')) {
      if (!statusOf(anchor) || !anchor.querySelector(MEDIA)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openFeed(anchor);
      return;
    }

    const article = anchor.closest(SCOPE);
    const id = statusOf(anchor);

    if (!article || !id || !belongsTo(anchor, article)) return;

    const srcs = photos(article, id);
    const img = anchor.querySelector(MEDIA);

    if (!srcs.length || !img) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    open(srcs, Math.max(0, srcs.numbers.indexOf(photoNumberOf(anchor))), prefixOf(article, id));
  }, true);

  function owned(article, selector) {
    return [...article.querySelectorAll(selector)]
      .filter((node) => belongsTo(node, article));
  }

  const isEmbedded = (article) => !!article.parentElement?.closest('article');

  // Buttons go above the outer post's action row: one for its photos, one for a quoted post's
  function updateButtons(article, own, getTextColor) {
    if (isEmbedded(article)) {
      owned(article, '.xg-open').forEach((button) => button.remove());
      return;
    }
    const targets = own ? [own] : [];
    for (const quoted of article.querySelectorAll(SCOPE)) {
      const ids = [...new Set(owned(quoted, PHOTO_LINK).map(statusOf).filter(Boolean))];
      for (const id of ids) {
        const count = photos(quoted, id).length;
        if (count > 1) targets.push({ id, count, quoted: true });
      }
    }

    let bar = owned(article, '.xg-buttons')[0];
    if (!targets.length) return bar?.remove();
    bar ||= el('div', { className: 'xg-buttons' });

    const existing = new Map([...bar.children].map((button) => [button.dataset.id, button]));
    targets.forEach((target, position) => {
      let btn = existing.get(target.id);
      existing.delete(target.id);
      if (!btn) {
        const created = el('button', { className: 'xg-open', title: 'Open gallery', type: 'button' });
        created.dataset.id = target.id;
        created.onclick = (event) => {
          event.stopPropagation();
          const id = created.dataset.id;
          const source = [article, ...article.querySelectorAll(SCOPE)].find((a) => photos(a, id).length);
          if (source) open(photos(source, id), 0, prefixOf(source, id));
        };
        btn = created;
      }
      btn.style.color = getTextColor();
      const label = target.quoted && own ? 'Quoted gallery' : 'Gallery';
      const text = `⊞ ${label} (${target.count})`;
      if (btn.textContent !== text) btn.textContent = text;
      if (bar.children[position] !== btn) bar.insertBefore(btn, bar.children[position] || null);
    });
    existing.forEach((button) => button.remove());

    // Your own posts' action row has no role="group", so find it by its reply button
    const row = owned(article, '[data-engagement-action="reply"]')[0]?.parentElement ||
      owned(article, '[role="group"]').find((group) =>
        !group.querySelector(MEDIA) && group.querySelectorAll('a,button,[role="button"]').length >= 3);
    if (row) { if (bar.nextElementSibling !== row) row.before(bar); }
    else if (!bar.isConnected) article.append(bar);
  }

  function scanArticle(article, getTextColor) {
    if (!article?.isConnected || article.tagName !== 'ARTICLE') return;

    // Single pass: group only this post's own photos by status ID
    const byStatus = new Map();

    for (const anchor of owned(article, PHOTO_LINK)) {
      const id = statusOf(anchor);
      if (!id) continue;

      const img = anchor.querySelector(MEDIA);
      if (!img) continue;

      const number = photoNumberOf(anchor);
      const src = img.currentSrc || img.src;
      if (number !== null && src) {
        if (!byStatus.has(id)) byStatus.set(id, new Map());
        byStatus.get(id).set(number, src);
      }
    }

    let multiId = null;
    let multiCount = 0;
    for (const [id, map] of byStatus) {
      if (map.size > 1) {
        multiId = id;
        multiCount = map.size;
        break;
      }
    }


    updateButtons(article, multiId ? { id: multiId, count: multiCount } : null, getTextColor);

  }

  // ---------- Incremental DOM scanning ----------
  const pendingArticles = new Set();

  let scanTimer = 0;
  let fullScanPending = false;

  function scheduleScan(full = false) {
    if (full) fullScanPending = true;
    if (scanTimer) return;

    scanTimer = setTimeout(() => {
      scanTimer = 0;

      // Lazy single theme read shared across the whole flush batch.
      let cachedTextColor = null;
      const getTextColor = () => (cachedTextColor ??= getButtonTextColor());

      if (fullScanPending) {
        fullScanPending = false;
        pendingArticles.clear();

        document.querySelectorAll('article').forEach((article) => scanArticle(article, getTextColor));

        return;
      }

      const batch = [...pendingArticles];
      pendingArticles.clear();

      batch.forEach((article) => scanArticle(article, getTextColor));
    }, 120);
  }

  function queueArticle(article) {
    if (!article || article.tagName !== 'ARTICLE' || !article.isConnected) return;

    pendingArticles.add(article);
    const outer = article.parentElement?.closest('article');
    if (outer) pendingArticles.add(outer);
    scheduleScan();
  }

  function queueSubtree(node) {
    if (!(node instanceof Element)) return;

    const owner = node.closest('article');

    if (owner) queueArticle(owner);
    if (node.matches('article')) queueArticle(node);

    node.querySelectorAll('article').forEach(queueArticle);
  }

  let feedTimer = 0;
  const hasTile = (node) => node instanceof Element && !box.contains(node) &&
    (!!node.closest(PHOTO_LINK) || !!node.querySelector(PHOTO_LINK));
  const touchesTiles = (record) => (record.type === 'attributes'
    ? hasTile(record.target)
    : [...record.addedNodes].some(hasTile));
  const observer = new MutationObserver((records) => {
    if (feed && records.some(touchesTiles)) feedTimer ||= setTimeout(() => { feedTimer = 0; syncFeed(); }, 150);

    for (const record of records) {
      if (record.type === 'attributes') {
        queueArticle(record.target.closest('article'));
        continue;
      }

      const owner = record.target instanceof Element
        ? record.target.closest('article')
        : null;

      if (owner) queueArticle(owner);

      for (const node of record.addedNodes) {
        queueSubtree(node);
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'href'],
  });

  scheduleScan(true);
})();