// ==UserScript==
// @name         YouTube Tweaks: Quality, Speed & Title
// @namespace    https://violentmonkey.github.io/
// @version      2.0.1
// @description  Toggleable 1440p default, 1.5x default speed, and a non-clickable, unclipped video title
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
  const FEATURES = {
    quality: 'Default 1440p',
    speed: 'Default 1.5x speed',
    title: 'Title fix',
  };
  const enabled = {};
  for (const key in FEATURES) enabled[key] = GM_getValue(key, true);

  // ---------- Quality & speed ----------
  const SPEED = 1.5;
  const QUALITIES = ['hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny'];
  let qualityDoneId = null;
  let speedDoneId = null;

  function getVideoId() {
    if (location.pathname === '/watch') {
      return new URLSearchParams(location.search).get('v');
    }
    return location.pathname.match(/^\/live\/([^/]+)/)?.[1] ?? null;
  }

  function apply() {
    const id = getVideoId();
    if (!id) { qualityDoneId = speedDoneId = null; return; }

    const needQuality = enabled.quality && id !== qualityDoneId;
    const needSpeed = enabled.speed && id !== speedDoneId;
    if (!needQuality && !needSpeed) return;

    const player = document.getElementById('movie_player');
    if (!player || player.classList.contains('ad-showing')) return;

    const data = player.getVideoData?.();
    if (data?.video_id !== id) return; // player not switched yet

    if (needQuality) {
      const levels = (player.getAvailableQualityLevels?.() ?? []).filter((q) => q !== 'auto');
      if (levels.length) {
        // Levels are listed highest first, so at(-1) is the lowest
        const quality = QUALITIES.find((q) => levels.includes(q)) ?? levels.at(-1);
        player.setPlaybackQualityRange?.(quality, quality);
        qualityDoneId = id;
      }
    }

    if (needSpeed) {
      const rate = data.isLive ? 1 : SPEED;
      if (player.setPlaybackRate) {
        player.setPlaybackRate(rate);
        speedDoneId = id;
      } else {
        const video = player.querySelector('video');
        if (video) {
          video.playbackRate = rate;
          speedDoneId = id;
        }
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
    style.disabled = !enabled.title; // only works once attached
  }

  function onTitleClick(event) {
    if (!enabled.title || event.button !== 0 || !getVideoId()) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest(TITLE_SELECTOR)) return;
    if (target.closest(INTERACTIVE_SELECTOR)) return; // keep links and buttons working
    event.stopImmediatePropagation();
    event.preventDefault();
  }

  // ---------- Menu ----------
  let menuIds = [];

  function buildMenu() {
    menuIds.forEach((id) => GM_unregisterMenuCommand(id));
    menuIds = Object.entries(FEATURES).map(([key, label]) =>
      GM_registerMenuCommand(`${enabled[key] ? '✅' : '❌'} ${label}`, () => {
        GM_setValue(key, !enabled[key]);
      })
    );
  }

  // Runs for changes made in this tab or any other
  for (const key in FEATURES) {
    GM_addValueChangeListener(key, (name, oldValue, newValue) => {
      enabled[key] = newValue;
      buildMenu();
      if (key === 'title') {
        syncStyle();
      } else if (newValue) {
        if (key === 'quality') qualityDoneId = null;
        else speedDoneId = null;
        apply();
      }
    });
  }

  // ---------- Start ----------
  syncStyle();
  buildMenu();
  document.addEventListener('click', onTitleClick, { capture: true });
  for (const type of ['loadeddata', 'playing', 'timeupdate']) {
    document.addEventListener(type, apply, true);
  }
  window.addEventListener('yt-navigate-finish', apply);
})();
