// ==UserScript==
// @name         YouTube Tweaks: Quality, Speed & Title
// @namespace    https://violentmonkey.github.io/
// @version      2.3.1
// @description  Selectable default resolution, speed and theater/normal view, plus a non-clickable, unclipped video title
// @author       lunacy22
// @license      PolyForm-Noncommercial-1.0.0
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @run-at       document-start
// @inject-into  page
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_addValueChangeListener
// @icon         data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1" y="4" width="22" height="16" rx="4" fill="%23FF0000"/><polygon points="10,8.5 16,12 10,15.5" fill="%23FFFFFF"/></svg>
// ==/UserScript==

// Required Notice: Copyright (c) 2026 lunacy22 (https://github.com/lunacy22)
// License: https://polyformproject.org/licenses/noncommercial/1.0.0

(function () {
  'use strict';

  // ---------- Settings ----------
  // [value, label]
  const SETTINGS = {
    resolution: {
      name: 'Resolution',
      choices: [['hd2160', '2160p'], ['hd1440', '1440p'], ['hd1080', '1080p'],
        ['hd720', '720p'], ['large', '480p'], ['medium', '360p'], ['off', 'Off']],
      fallback: 'hd1440',
    },
    speed: {
      name: 'Speed',
      choices: [[1, '1x'], [1.25, '1.25x'], [1.5, '1.5x'], [1.75, '1.75x'], [2, '2x'], ['off', 'Off']],
      fallback: 1.5,
    },
    view: {
      name: 'View',
      choices: [['theater', 'Theater'], ['normal', 'Normal'], ['off', 'Off']],
      fallback: 'theater',
    },
    title: {
      name: 'Title fix',
      choices: [[true, 'On'], [false, 'Off']],
      fallback: true,
    },
    menuItems: {
      name: 'Menu items',
      choices: [[true, 'On'], [false, 'Off']],
      fallback: true,
    },
  };

  // Keep features switched off in version 2.0 switched off
  if (GM_getValue('quality') === false) SETTINGS.resolution.fallback = 'off';
  if (GM_getValue('speed') === false) SETTINGS.speed.fallback = 'off';
  // 'speed' used to hold true/false, so the new value gets its own key
  const storageKey = (key) => (key === 'speed' ? 'rate' : key);
  const isValidSetting = (key, value) =>
    SETTINGS[key].choices.some(([choice]) => choice === value);

  const settings = {};
  for (const key in SETTINGS) {
    const storedValue = GM_getValue(storageKey(key), SETTINGS[key].fallback);
    settings[key] = isValidSetting(key, storedValue) ? storedValue : SETTINGS[key].fallback;
  }

  // ---------- Quality, speed & view ----------
  // Highest first
  const QUALITIES = ['highres', 'hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny'];
  // ID of the video each setting was last applied to
  const done = { resolution: null, speed: null, view: null };
  let lastResolutionErrorId = null;

  function getVideoId() {
    if (location.pathname === '/watch') {
      return new URLSearchParams(location.search).get('v');
    }
    return location.pathname.match(/^\/live\/([^/]+)/)?.[1] ?? null;
  }

  function apply() {
    const id = getVideoId();
    if (!id) { done.resolution = done.speed = done.view = null; return; }

    const need = (key) => settings[key] !== 'off' && done[key] !== id;
    if (!need('resolution') && !need('speed') && !need('view')) return;

    const player = document.getElementById('movie_player');
    if (!player || player.classList.contains('ad-showing')) return;

    const data = player.getVideoData?.();
    if (data?.video_id !== id) return; // player not switched yet

    if (need('resolution')) {
      const getQualityLevels = player.getAvailableQualityLevels;
      const levels = typeof getQualityLevels === 'function'
        ? (getQualityLevels.call(player) ?? []).filter((q) => q !== 'auto')
        : [];
      const setQualityRange = player.setPlaybackQualityRange;
      if (levels.length && typeof setQualityRange === 'function') {
        // Chosen resolution or the next one below; otherwise the lowest available
        const wanted = QUALITIES.slice(QUALITIES.indexOf(settings.resolution));
        const quality = wanted.find((q) => levels.includes(q)) ?? levels.at(-1);
        try {
          setQualityRange.call(player, quality, quality);
          done.resolution = id;
          lastResolutionErrorId = null;
        } catch (error) {
          // Keep the setting pending so a later player event can retry.
          if (lastResolutionErrorId !== id) {
            lastResolutionErrorId = id;
            console.warn('[YouTube Tweaks] Could not set playback quality:', error);
          }
        }
      }
    }

    if (need('speed')) {
      const rate = data.isLive ? 1 : settings.speed;
      if (player.setPlaybackRate) {
        player.setPlaybackRate(rate);
        done.speed = id;
      } else {
        const video = player.querySelector('video');
        if (video) {
          video.playbackRate = rate;
          done.speed = id;
        }
      }
    }

    // Desktop only. In fullscreen, wait until it is closed.
    if (need('view') && !document.fullscreenElement) {
      const page = document.querySelector('ytd-watch-flexy');
      const button = player.querySelector('.ytp-size-button');
      if (page && button) {
        const isTheater = page.hasAttribute('theater');
        if (isTheater !== (settings.view === 'theater')) button.click();
        done.view = id;
      }
    }
  }

  // ---------- Title fix ----------
  const TITLE_SELECTOR = 'ytd-watch-metadata #title h1';
  const INTERACTIVE_SELECTOR = 'a[href], button, input, textarea, select, [role="button"]';

  // Don't force display/visibility/height on the title's children:
  // that can un-hide duplicate title nodes.
  const CSS = `
    ytd-watch-metadata #title {
      max-height: none !important;
      overflow: visible !important;
    }
    ytd-watch-metadata #title h1 {
      display: block !important;
      white-space: normal !important;
      overflow-wrap: anywhere !important;
    }
    ytd-watch-metadata #title h1,
    ytd-watch-metadata #title h1 yt-formatted-string {
      max-height: none !important;
      overflow: visible !important;
      -webkit-line-clamp: none !important;
      line-clamp: none !important;
      cursor: text !important;
      user-select: text !important;
    }
    ytd-watch-metadata #title h1 a[href] {
      cursor: pointer !important;
    }
  `;

  const style = document.createElement('style');
  style.textContent = CSS;

  function syncStyle() {
    const target = document.head || document.documentElement;
    if (!target) {
      document.addEventListener('DOMContentLoaded', syncStyle, { once: true });
      return;
    }
    if (!style.isConnected) target.appendChild(style);
    style.disabled = !settings.title; // only works once attached
  }

  function onTitleClick(event) {
    if (!settings.title || event.button !== 0 || !getVideoId()) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest(TITLE_SELECTOR)) return;
    if (target.closest(INTERACTIVE_SELECTOR)) return; // keep links and buttons working
    event.stopImmediatePropagation();
    event.preventDefault();
  }

  // ---------- Settings window ----------
  // Built with createElement because YouTube blocks innerHTML strings
  const dialog = document.createElement('dialog');
  const selects = {};

  function make(tag, parent, css, text) {
    const element = document.createElement(tag);
    element.style.cssText = css;
    if (text) element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  dialog.style.cssText = 'padding:20px; min-width:260px; border:1px solid #444; ' +
    'border-radius:12px; background:#212121; color:#fff; font:14px Roboto,Arial,sans-serif;';
  make('div', dialog, 'font-size:16px; font-weight:bold; margin-bottom:12px;', 'YouTube Tweaks');

  for (const [key, { name, choices }] of Object.entries(SETTINGS)) {
    const row = make('label', dialog,
      'display:flex; justify-content:space-between; align-items:center; gap:24px; margin:10px 0;');
    make('span', row, '', name);
    const select = make('select', row,
      'min-width:110px; padding:4px; color-scheme:dark; background:#333; color:#fff;');
    for (const [, label] of choices) make('option', select, '', label);
    select.addEventListener('change', () => {
      GM_setValue(storageKey(key), choices[select.selectedIndex][0]);
    });
    selects[key] = select;
  }

  const close = make('button', dialog,
    'display:block; margin:16px 0 0 auto; padding:6px 16px; cursor:pointer;', 'Close');
  close.addEventListener('click', () => dialog.close());
  // Stop YouTube's keyboard shortcuts while using the window
  dialog.addEventListener('keydown', (event) => event.stopPropagation());

  function showValue(key) {
    selects[key].selectedIndex =
      SETTINGS[key].choices.findIndex(([value]) => value === settings[key]);
  }

  function openSettings() {
    Object.keys(SETTINGS).forEach(showValue);
    if (!dialog.isConnected) document.body.appendChild(dialog);
    if (!dialog.open) dialog.showModal();
  }

  // ---------- Menu ----------
  // Settings is always in the menu so the window can be reached.
  // Menu items adds one clickable item per setting that cycles its value.
  let menuIds = [];

  function buildMenu() {
    menuIds.forEach((id) => GM_unregisterMenuCommand(id));
    menuIds = [];
    if (settings.menuItems) {
      for (const [key, { name, choices }] of Object.entries(SETTINGS)) {
        if (key === 'menuItems') continue;
        const index = choices.findIndex(([value]) => value === settings[key]);
        const label = choices[index]?.[1] ?? '?';
        menuIds.push(GM_registerMenuCommand(`${name}: ${label}`, () => {
          const [next] = choices[(index + 1) % choices.length];
          GM_setValue(storageKey(key), next);
        }, { autoClose: false })); // keep the menu open for repeated clicks
      }
    }
    menuIds.push(GM_registerMenuCommand('⚙️ Settings', openSettings));
  }

  // Runs for changes made in this tab or any other
  for (const key in SETTINGS) {
    GM_addValueChangeListener(storageKey(key), (name, oldValue, newValue) => {
      settings[key] = isValidSetting(key, newValue) ? newValue : SETTINGS[key].fallback;
      showValue(key);
      buildMenu();
      if (key === 'title') {
        syncStyle();
      } else if (key !== 'menuItems') {
        done[key] = null; // apply to the current video
        if (key === 'resolution') lastResolutionErrorId = null;
        apply();
      }
    });
  }

  // ---------- Start ----------
  syncStyle();
  buildMenu();
  document.addEventListener('click', onTitleClick, { capture: true });
  document.addEventListener('fullscreenchange', () => requestAnimationFrame(apply));
  for (const type of ['loadeddata', 'playing', 'timeupdate']) {
    document.addEventListener(type, apply, true);
  }
  window.addEventListener('yt-navigate-finish', apply);
})();
