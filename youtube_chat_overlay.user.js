// ==UserScript==
// @name         YouTube Live Chat Bubble Overlay
// @namespace    https://www.youtube.com/
// @version      2.9.3
// @description  Overlays YouTube live chat on the video with dim high-contrast bubbles, saved toggles, full-width theater mode, and a bars toggle button that fades with the player controls.
// @license      PolyForm-Noncommercial-1.0.0
// @updateURL    https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/youtube_chat_overlay.user.js
// @downloadURL  https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/youtube_chat_overlay.user.js
// @match        https://www.youtube.com/*
// @grant        none
// @run-at       document-idle
// @icon         data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1" y="4" width="22" height="16" rx="4" fill="%23FF0000"/><polygon points="10,8.5 16,12 10,15.5" fill="%23FFFFFF"/></svg>
// ==/UserScript==

(function () {
  'use strict';

  // ==================== USER CONFIGURATION ====================
  const CONFIG = {
    enabledByDefault: true,
    overlaySide: 'right',          // 'right' or 'left'
    overlayWidth: 360,             // px, minimum preferred width
    maxOverlayWidth: 460,          // px, upper limit on large players
    topMargin: 10,                 // px from top of video player
    bottomMargin: 60,              // px from bottom (leaves player controls clear)
    sideMargin: 12,                // px from edge of video player
    fullscreenBottomMargin: 150,   // px kept free for controls and like/share buttons
    debug: false,                  // log fullscreen/line details to the console (F12)
    scrollWithPage: true,          // overlay scrolls natively (false = old method)
    yieldToCards: true,            // dim the chat while an info/end card is under it
    firefoxPipGutter: 40,          // px freed for Firefox's PiP toggle while hovering (0 = off)

    bubbleBg: 'rgba(12, 12, 12, 0.4)', // higher-contrast dim fill for bubbles (no per-bubble blur)
    barBg: 'rgba(12, 12, 12, 0.4)',    // blurred glass fill for static header & input bars
    popupBg: 'rgba(15, 15, 15, 0.9)',   // denser fill for emoji picker / popups
    barBlur: '6px',                     // backdrop blur applied only to static bars & popups
    bubbleRadius: '12px',
    fontSize: 'clamp(13px, 3.7vw, 17px)', // grows with the chat width

    showAvatars: true,
    showAuthorNames: true,
    showHeaderByDefault: true,     // Top/Live chat switcher & menu
    showInputByDefault: true,      // typing, emojis, Super Chat, reactions
    hideWelcomeBanner: true,       // hides the static privacy notice box
    topFadeMask: true,             // smoothly fades older messages near the top
    clickThroughByDefault: false,  // false = chat stays fully clickable & scrollable
  };
  // ============================================================

  const isChatFrame =
    location.pathname.startsWith('/live_chat') ||
    location.pathname.startsWith('/live_chat_replay');

  const STORAGE_KEY = 'yt-chat-bubble-overlay-prefs-v1';
  function loadPrefs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  const isFramed = window !== window.parent;
  // Leave popout chat and other YouTube iframes (embeds etc.) alone
  if (isChatFrame ? !isFramed : isFramed) return;

  // ---------- 1. INSIDE THE LIVE CHAT IFRAME ----------
  if (isChatFrame) {
    const STYLE_ID = 'yt-chat-bubble-overlay-iframe-style';
    const prefs = loadPrefs();
    let overlayEnabled = prefs.overlayEnabled ?? CONFIG.enabledByDefault;
    let showInput = prefs.showInput ?? CONFIG.showInputByDefault;
    let showHeader = prefs.showHeader ?? CONFIG.showHeaderByDefault;

    function buildIframeCSS() {
      const displayAvatars = CONFIG.showAvatars
        ? ''
        : 'yt-img-shadow#author-photo { display: none !important; }';
      const displayAuthor = CONFIG.showAuthorNames
        ? ''
        : 'yt-live-chat-author-chip { display: none !important; }';
      const hideWelcome = CONFIG.hideWelcomeBanner
        ? 'yt-live-chat-viewer-engagement-message-renderer { display: none !important; }'
        : '';

      const headerCSS = showHeader
        ? `
          /* Single unified dim glass top bar — strip opaque inner wrappers & borders */
          yt-live-chat-header-renderer {
            background: ${CONFIG.barBg} !important;
            background-color: ${CONFIG.barBg} !important;
            border-radius: ${CONFIG.bubbleRadius} !important;
            margin: 2px 6px 4px 6px !important;
            padding: 4px 10px !important;
            min-height: 36px !important;
            height: auto !important;
            border: 1px solid rgba(255, 255, 255, 0.08) !important;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.24) !important;
            backdrop-filter: blur(${CONFIG.barBlur}) !important;
            -webkit-backdrop-filter: blur(${CONFIG.barBlur}) !important;
          }
          yt-live-chat-header-renderer::before,
          yt-live-chat-header-renderer::after {
            display: none !important;
            content: none !important;
            border: none !important;
          }
          yt-live-chat-header-renderer #primary-content,
          yt-live-chat-header-renderer #label,
          yt-live-chat-header-renderer tp-yt-paper-listbox,
          yt-live-chat-header-renderer yt-sort-filter-sub-menu-renderer {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
          }
        `
        : 'yt-live-chat-header-renderer { display: none !important; }';

      const inputCSS = showInput
        ? `
          /* Single unified dim glass bottom bar — strip nested opaque boxes & borders */
          #input-panel {
            background: ${CONFIG.barBg} !important;
            background-color: ${CONFIG.barBg} !important;
            border-radius: ${CONFIG.bubbleRadius} !important;
            margin: 4px 6px 2px 6px !important;
            padding: 4px 8px !important;
            border: 1px solid rgba(255, 255, 255, 0.08) !important;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.24) !important;
            backdrop-filter: blur(${CONFIG.barBlur}) !important;
            -webkit-backdrop-filter: blur(${CONFIG.barBlur}) !important;
          }
          #input-panel::before,
          #input-panel::after,
          yt-live-chat-message-input-renderer::before,
          yt-live-chat-message-input-renderer::after {
            display: none !important;
            content: none !important;
            border: none !important;
          }

          /* Clear nested solid dark backgrounds inside the input bar */
          #input-panel #container,
          #input-panel #input-outer,
          #input-panel #input-selector,
          #input-panel #top,
          #input-panel #bottom,
          #input-panel #panel-pages,
          #input-panel yt-live-chat-message-input-renderer,
          #input-panel yt-live-chat-message-input-renderer #container,
          #input-panel yt-live-chat-message-input-renderer #top,
          #input-panel yt-live-chat-message-input-renderer #input-container,
          #input-panel yt-live-chat-message-input-renderer #buttons,
          #input-panel #reaction-control-panel-overlay,
          #input-panel #reaction-control-panel-view-model,
          #input-panel yt-reaction-control-panel-view-model,
          #input-panel yt-reaction-control-panel-button-view-model,
          #input-panel yt-reaction-control-panel-overlay-view-model {
            background: transparent !important;
            background-color: transparent !important;
            border: none !important;
            box-shadow: none !important;
          }

          /* Also clear wrappers YouTube adds around the input */
          #input-panel > div,
          #input-panel yt-live-chat-message-input-renderer,
          #input-panel yt-live-chat-message-input-renderer div:not(#input) {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
          }

          /* Soft translucent pill for the actual text field */
          #input-panel yt-live-chat-text-input-field-renderer {
            background: rgba(255, 255, 255, 0.08) !important;
            border-radius: 999px !important;
            border: 1px solid rgba(255, 255, 255, 0.1) !important;
            padding: 4px 12px !important;
            margin: 0 !important;
          }
          #input-panel yt-live-chat-text-input-field-renderer #label,
          #input-panel yt-live-chat-text-input-field-renderer #input,
          #input-panel yt-live-chat-text-input-field-renderer #underline,
          #input-panel yt-live-chat-text-input-field-renderer #focused {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
          }
          #input-panel yt-live-chat-text-input-field-renderer #unfocused,
          #input-panel yt-live-chat-text-input-field-renderer #focused {
            display: none !important;
          }

          /* Subtle circular dim button for the heart / reaction control */
          #input-panel yt-reaction-control-panel-button-view-model button,
          #input-panel #reaction-control-panel-button button {
            background: rgba(255, 255, 255, 0.08) !important;
            border: 1px solid rgba(255, 255, 255, 0.08) !important;
            border-radius: 999px !important;
          }

          /* Emoji picker, polls, and Super Chat popups stay readable */
          yt-emoji-picker-renderer,
          yt-live-chat-restricted-participation-renderer,
          tp-yt-iron-pages#panel-pages > *:not(yt-live-chat-message-input-renderer) {
            background: ${CONFIG.popupBg} !important;
            border-radius: ${CONFIG.bubbleRadius} !important;
            backdrop-filter: blur(${CONFIG.barBlur}) !important;
            -webkit-backdrop-filter: blur(${CONFIG.barBlur}) !important;
          }
        `
        : `
          #input-panel,
          yt-live-chat-message-input-renderer,
          #reaction-control-panel-view-model {
            display: none !important;
          }
        `;

      const topFade = CONFIG.topFadeMask
        ? `
          #item-scroller {
            -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 8%, black 100%) !important;
            mask-image: linear-gradient(to bottom, transparent 0%, black 8%, black 100%) !important;
          }
        `
        : '';

      const layoutCSS = location.pathname.startsWith('/live_chat_replay')
        ? '#input-panel, #panel-pages { display: none !important; }'
        : `
          #input-panel { flex: 0 0 auto !important; }
          #input-panel:empty { display: none !important; }
          yt-live-chat-renderer #item-list { flex: 1 1 0 !important; min-height: 0 !important; }
        `;

      return `
        /* Force light-on-dark colours inside the chat, even in YouTube's light theme */
        yt-live-chat-renderer {
          color-scheme: dark;
          --yt-live-chat-primary-text-color: #fff;
          --yt-live-chat-secondary-text-color: rgba(255, 255, 255, 0.72);
          --yt-live-chat-tertiary-text-color: rgba(255, 255, 255, 0.56);
          --yt-spec-text-primary: #fff;
          --yt-spec-text-secondary: #bbb;
          --yt-spec-icon-inactive: #ddd;
          --iron-icon-fill-color: #ddd;
          --yt-live-chat-secondary-background-color: ${CONFIG.popupBg};
          --yt-live-chat-action-panel-background-color: ${CONFIG.popupBg};
        }
        yt-live-chat-header-renderer #label,
        yt-live-chat-header-renderer #label-text,
        #input-panel #input,
        #input-panel #label {
          color: #fff !important;
        }

        /* Transparent chat canvas */
        html,
        body,
        yt-live-chat-app,
        yt-live-chat-renderer,
        #contents,
        #chat,
        #item-list,
        yt-live-chat-item-list-renderer,
        #item-scroller,
        #items,
        yt-live-chat-renderer #contents,
        yt-live-chat-renderer #chat-messages,
        yt-live-chat-ticker-renderer,
        #ticker,
        #container.yt-live-chat-ticker-renderer {
          background: transparent !important;
          background-color: transparent !important;
          border: none !important;
          box-shadow: none !important;
        }

        /* Subtle transparent scrollbar (still scrollable) */
        #item-scroller {
          scrollbar-width: thin !important;
          scrollbar-color: rgba(255, 255, 255, 0.25) transparent !important;
        }
        #item-scroller::-webkit-scrollbar {
          width: 5px !important;
        }
        #item-scroller::-webkit-scrollbar-track {
          background: transparent !important;
        }
        #item-scroller::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.25) !important;
          border-radius: 999px !important;
        }

        ${headerCSS}
        ${inputCSS}
        ${topFade}

        #separator,
        #reaction-control-panel-overlay {
          border: none !important;
          box-shadow: none !important;
        }
        #separator {
          display: none !important;
        }

        /* No divider lines from any structural wrapper */
        yt-live-chat-app, yt-live-chat-renderer,
        yt-live-chat-renderer > *, #contents > *, #chat-messages > *,
        #item-list, #item-list > *, #item-scroller, #action-panel {
          border: none !important;
          box-shadow: none !important;
          outline: none !important;
        }
        yt-live-chat-renderer > *::before, yt-live-chat-renderer > *::after,
        #contents > *::before, #contents > *::after,
        #chat-messages > *::before, #chat-messages > *::after,
        #item-list::before, #item-list::after, hr {
          display: none !important;
        }

        /* Keep pinned banners matching the dim glass bar style */
        yt-live-chat-banner-manager {
          margin: 2px 6px !important;
        }
        /* No box of its own: an empty banner would draw a line. The pinned message inside keeps its bubble. */
        yt-live-chat-banner-renderer {
          background: transparent !important;
          border: none !important;
          box-shadow: none !important;
        }

        /* Stack bubbles cleanly toward the bottom without breaking scroll up */
        yt-live-chat-item-list-renderer #items {
          display: flex !important;
          flex-direction: column !important;
          align-items: ${CONFIG.overlaySide === 'right' ? 'flex-end' : 'flex-start'} !important;
          padding: 4px 6px 6px 6px !important;
          gap: 4px !important;
        }
        /* High-performance, crisp 12px dim bubble (no per-bubble backdrop-filter) */
        yt-live-chat-text-message-renderer {
          background: ${CONFIG.bubbleBg} !important;
          border-radius: ${CONFIG.bubbleRadius} !important;
          padding: 4px 24px 4px 9px !important; /* right side reserved for the menu dots */
          margin: 0 !important;
          width: fit-content !important;
          max-width: calc(100% - 8px) !important;
          box-sizing: border-box !important;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25) !important;
          border: 1px solid rgba(255, 255, 255, 0.06) !important;
          font-size: ${CONFIG.fontSize} !important;
          line-height: 1.35 !important;
          contain: layout style paint;
        }

        /* Author avatar & name inside bubble */
        yt-live-chat-text-message-renderer #author-photo {
          width: 19px !important;
          height: 19px !important;
          margin-right: 6px !important;
          margin-top: 1px !important;
          flex-shrink: 0 !important;
        }

        yt-live-chat-text-message-renderer #author-name {
          color: #e8e8e8 !important;
          font-size: calc(${CONFIG.fontSize} - 1px) !important;
          font-weight: 600 !important;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.72) !important;
        }

        /* Preserve owner / moderator / member colors */
        yt-live-chat-text-message-renderer #author-name.owner {
          color: #ffd600 !important;
          background: transparent !important;
        }
        yt-live-chat-text-message-renderer #author-name.moderator {
          color: #7ea6ff !important;
        }
        yt-live-chat-text-message-renderer #author-name.member {
          color: #4ade80 !important;
        }

        /* Message text */
        yt-live-chat-text-message-renderer #message {
          color: #ffffff !important;
          font-size: ${CONFIG.fontSize} !important;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.78) !important;
          word-break: break-word !important;
        }

        /* Keep three-dot message menu accessible on hover */
        yt-live-chat-text-message-renderer #menu {
          opacity: 0 !important;
          background: transparent !important;
        }
        yt-live-chat-text-message-renderer:hover #menu {
          opacity: 1 !important;
        }

        /* Paid / Super Chat / Membership / Sticker bubbles matched to 12px radius */
        yt-live-chat-paid-message-renderer,
        yt-live-chat-membership-item-renderer,
        yt-live-chat-paid-sticker-renderer {
          border-radius: ${CONFIG.bubbleRadius} !important;
          overflow: hidden !important;
          max-width: calc(100% - 8px) !important;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3) !important;
          margin: 0 !important;
          contain: layout style paint;
        }

        /* Gift and system notices get a bubble too */
        ytd-sponsorships-live-chat-gift-redemption-announcement-renderer,
        yt-live-chat-mode-change-message-renderer,
        yt-live-chat-viewer-engagement-message-renderer,
        yt-gift-message-view-model {
          background: ${CONFIG.bubbleBg} !important;
          border-radius: ${CONFIG.bubbleRadius} !important;
          padding: 4px 9px !important;
          margin: 0 !important;
          max-width: calc(100% - 8px) !important;
          box-sizing: border-box !important;
          color: #fff !important;
        }
        ytd-sponsorships-live-chat-gift-purchase-announcement-renderer {
          border-radius: ${CONFIG.bubbleRadius} !important;
          overflow: hidden !important;
        }

        #timestamp {
          font-size: 11px !important;
          color: rgba(255, 255, 255, 0.65) !important;
        }

        #show-more {
          background: ${CONFIG.barBg} !important;
          border-radius: 999px !important;
          border: 1px solid rgba(255, 255, 255, 0.1) !important;
        }

        ${layoutCSS}
        ${hideWelcome}
        ${displayAvatars}
        ${displayAuthor}

        /* No entrance, slide or fade animations in the message list */
        #items,
        #items > *,
        #items #menu {
          animation: none !important;
          transition: none !important;
        }
      `;
    }

    function applyIframeStyle() {
      let style = document.getElementById(STYLE_ID);
      if (!overlayEnabled) {
        if (style) style.remove();
        return;
      }
      if (!style) {
        style = document.createElement('style');
        style.id = STYLE_ID;
        document.documentElement.appendChild(style);
      }
      style.textContent = buildIframeCSS();
    }

    window.addEventListener('message', (event) => {
      if (event.origin !== 'https://www.youtube.com') return;
      if (event.source !== window.parent) return;
      const data = event.data;
      if (!data || data.source !== 'yt-chat-bubble-overlay') return;
      if (typeof data.enabled === 'boolean') overlayEnabled = data.enabled;
      if (typeof data.showInput === 'boolean') showInput = data.showInput;
      if (typeof data.showHeader === 'boolean') showHeader = data.showHeader;
      applyIframeStyle();
    });

    // Tell the page when YouTube's own X is clicked
    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('#close-button')) return;
      window.parent.postMessage(
        { source: 'yt-chat-bubble-overlay', nativeClose: true },
        'https://www.youtube.com'
      );
    }, true);

    // Forward hotkeys even when focus is inside the chat iframe (ignoring text inputs)
    window.addEventListener('keydown', (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (['KeyC', 'KeyB', 'KeyI', 'KeyH', 'KeyP'].includes(e.code)) {
        e.preventDefault();
        window.parent.postMessage(
          { source: 'yt-chat-bubble-overlay', hotkey: e.code },
          'https://www.youtube.com'
        );
      }
    });

    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { source: 'yt-chat-bubble-overlay', requestState: true },
        'https://www.youtube.com'
      );
    }

    applyIframeStyle();

    if (CONFIG.debug) {
      console.log('[YT overlay] chat frame loaded', new Date().toLocaleTimeString());
      let lineTimer = 0;
      const reportLines = () => {
        const found = [];
        for (const el of document.querySelectorAll('*')) {
          const r = el.getBoundingClientRect();
          if (r.width < innerWidth * 0.8 || !r.height) continue;
          for (const pseudo of [null, '::before', '::after']) {
            const cs = getComputedStyle(el, pseudo);
            if (pseudo && cs.content === 'none') continue;
            const border = ['Top', 'Bottom'].some((side) =>
              parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none');
            const thin = !pseudo && r.height <= 3 && cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
            if (border || thin) {
              found.push(`${el.tagName.toLowerCase()}#${el.id}${pseudo || ''} y=${Math.round(r.top)}-${Math.round(r.bottom)}`);
            }
          }
        }
        console.log(`[YT overlay] wide lines (frame ${innerWidth}x${innerHeight}):`, found.join(' | ') || 'none');
      };
      const later = () => { clearTimeout(lineTimer); lineTimer = setTimeout(reportLines, 3000); };
      window.addEventListener('resize', later);
      later();
    }
    return;
  }

  // ---------- 2. ON THE YOUTUBE WATCH PAGE ----------
  const PARENT_STYLE_ID = 'yt-chat-bubble-overlay-parent-style';
  const BARS_BTN_ID = 'yt-chat-bubble-bars-btn';
  const CLOSE_BTN_ID = 'yt-chat-bubble-close-btn';
  const CLOSE_PATH = 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const BARS_ON_PATH = 'M4 3h16v4H4zM4 10h16v4H4zM4 17h16v4H4z';
  const BARS_OFF_PATH = 'M4 3h16v1.5H4zM4 10h16v4H4zM4 19.5h16V21H4z';
  const CHAT_PATH = 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z';

  function savePrefs() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ overlayEnabled, showHeader, showInput, clickThrough })
      );
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }

  const saved = loadPrefs();
  let overlayEnabled =
    typeof saved.overlayEnabled === 'boolean' ? saved.overlayEnabled : CONFIG.enabledByDefault;
  let showInput =
    typeof saved.showInput === 'boolean' ? saved.showInput : CONFIG.showInputByDefault;
  let showHeader =
    typeof saved.showHeader === 'boolean' ? saved.showHeader : CONFIG.showHeaderByDefault;
  let clickThrough =
    typeof saved.clickThrough === 'boolean' ? saved.clickThrough : CONFIG.clickThroughByDefault;

  let userClosed = false;
  let closedAt = 0;
  let closeTimer = 0;
  let syncScheduled = false;
  let lastLayoutKey = '';
  let lastPosKey = '';
  let lastBtnPosKey = '';
  let cachedCanScroll = false;
  let cachedCanScrollKey = '';
  let lastOverlayBox = null;
  let observedPlayer = null;
  let observedFlexy = null;
  let observedChat = null;

  let observedUsable = false;
  let chatHovered = false;
  let pointerOnVideo = false;
  let pointerX = 0;
  let pointerTimer = 0;

  function setPointerOnVideo(value) {
    if (pointerOnVideo === value) return;
    pointerOnVideo = value;
    scheduleSync();
  }

  // Release the gutter after 3 s of stillness, unless the pointer is on the chat or in the gutter
  const useFirefoxPipGutter = Boolean(
    CONFIG.firefoxPipGutter > 0 &&
    CONFIG.overlaySide === 'right' &&
    /Firefox/.test(navigator.userAgent)
  );

  function armPointerTimer() {
    if (!useFirefoxPipGutter) return;
    clearTimeout(pointerTimer);
    pointerTimer = setTimeout(() => {
      const rect = observedPlayer?.getBoundingClientRect();
      const inGutter = rect && pointerX > rect.right - CONFIG.firefoxPipGutter - CONFIG.sideMargin;
      if (!chatHovered && !inGutter) setPointerOnVideo(false);
    }, 3000);
  }

  let mouseScheduled = false;
  let pendingMouseX = 0;
  let pendingMouseY = 0;

  if (useFirefoxPipGutter) {
    document.addEventListener('mousemove', (e) => {
      if (!isWatchPage() || !observedPlayer || !overlayEnabled) return;
      pendingMouseX = e.clientX;
      pendingMouseY = e.clientY;
      if (mouseScheduled) return;
      mouseScheduled = true;
      requestAnimationFrame(() => {
        mouseScheduled = false;
        const rect = observedPlayer?.getBoundingClientRect();
        if (!rect) return;
        pointerX = pendingMouseX;
        setPointerOnVideo(
          pendingMouseX >= rect.left && pendingMouseX <= rect.right &&
          pendingMouseY >= rect.top && pendingMouseY <= rect.bottom
        );
        armPointerTimer();
      });
    }, { capture: true, passive: true });
    document.documentElement.addEventListener('mouseleave', () => setPointerOnVideo(false));
  }
  let wasShown = false;
  let domCheckScheduled = false;

  function isWatchPage() {
    return location.pathname === '/watch' || location.pathname.startsWith('/live/');
  }

  function isChatUsable(chat) {
    return Boolean(chat && !chat.hasAttribute('hidden') && chat.querySelector('iframe#chatframe'));
  }

  const onChatEnter = () => {
    chatHovered = true;
    if (useFirefoxPipGutter) setPointerOnVideo(true);
    scheduleSync();
  };
  const onChatLeave = () => {
    chatHovered = false;
    armPointerTimer();
    scheduleSync();
  };

  const resizeObserver = new ResizeObserver(() => scheduleSync());
  const attrObserver = new MutationObserver(() => scheduleSync());
  const RELEVANT_DOM_SELECTOR = '#movie_player, ytd-watch-flexy, ytd-live-chat-frame#chat, iframe#chatframe';

  function nodeContainsRelevantTarget(node) {
    return Boolean(
      node?.nodeType === 1 &&
      (node.matches(RELEVANT_DOM_SELECTOR) || node.querySelector(RELEVANT_DOM_SELECTOR))
    );
  }

  // Coalesce only mutations that can replace the player, watch container, or chat frame.
  const domObserver = new MutationObserver((records) => {
    const relevant = records.some((record) =>
      Array.from(record.addedNodes).some(nodeContainsRelevantTarget) ||
      Array.from(record.removedNodes).some(nodeContainsRelevantTarget)
    );
    if (!relevant || domCheckScheduled) return;
    domCheckScheduled = true;
    requestAnimationFrame(() => {
      domCheckScheduled = false;
      const chat = document.querySelector('ytd-live-chat-frame#chat');
      if (
        document.querySelector('#movie_player') !== observedPlayer ||
        document.querySelector('ytd-watch-flexy') !== observedFlexy ||
        chat !== observedChat ||
        isChatUsable(chat) !== observedUsable
      ) {
        bindObservers();
        scheduleSync();
      }
    });
  });

  function bindObservers() {
    const player = document.querySelector('#movie_player');
    const flexy = document.querySelector('ytd-watch-flexy');
    const chat = document.querySelector('ytd-live-chat-frame#chat');
    observedUsable = isChatUsable(chat);

    if (player === observedPlayer && flexy === observedFlexy && chat === observedChat) return;

    resizeObserver.disconnect();
    attrObserver.disconnect();
    if (chat !== observedChat) {
      observedChat?.removeEventListener('mouseenter', onChatEnter);
      observedChat?.removeEventListener('mouseleave', onChatLeave);
      chat?.addEventListener('mouseenter', onChatEnter);
      chat?.addEventListener('mouseleave', onChatLeave);
      chatHovered = false;
    }
    observedPlayer = player;
    observedFlexy = flexy;
    observedChat = chat;
    cachedCanScrollKey = '';
    lastBtnPosKey = '';

    if (player) {
      resizeObserver.observe(player);
      attrObserver.observe(player, { attributes: true, attributeFilter: ['class'] });
    }
    if (flexy) {
      resizeObserver.observe(flexy); // catches layout shifts that move the player
      attrObserver.observe(flexy, { attributes: true, attributeFilter: ['theater'] });
    }
    if (chat) {
      attrObserver.observe(chat, { attributes: true, attributeFilter: ['collapsed', 'hidden'] });
    }
  }

  function scheduleSync() {
    if (syncScheduled) return;
    syncScheduled = true;
    requestAnimationFrame(() => {
      syncScheduled = false;
      try {
        syncOverlayPosition();
      } catch (err) {
        console.error('[YT Chat Bubble Overlay]', err);
      }
    });
  }

  function ensureParentStyle() {
    if (document.getElementById(PARENT_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = PARENT_STYLE_ID;
    style.textContent = `
      /* Overlay frame positioned over the video player */
      ytd-live-chat-frame#chat.yt-chat-bubble-active {
        position: fixed !important;
        z-index: 2000 !important;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        margin: 0 !important;
        min-height: 0 !important;
        max-height: none !important;
      }

      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-scrolls {
        position: absolute !important;
      }

      /* Only the chat itself: no dividers or extra sections from the frame */
      ytd-live-chat-frame#chat.yt-chat-bubble-active > :not(#chatframe),
      ytd-live-chat-frame#chat.yt-chat-bubble-active::before,
      ytd-live-chat-frame#chat.yt-chat-bubble-active::after {
        display: none !important;
      }

      /* Video finished: hide everything, but keep the chat loaded */
      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-ended,
      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-ended #chatframe {
        visibility: hidden !important;
        pointer-events: none !important;
      }
      .yt-chat-btn.yt-chat-ended {
        display: none !important;
      }

      /* Get out of the way of the settings menu */
      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-yield {
        opacity: 0.08 !important;
        pointer-events: none !important;
      }
      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-yield #chatframe {
        pointer-events: none !important;
      }

      ytd-live-chat-frame#chat.yt-chat-bubble-active #chatframe {
        background: transparent !important;
        border: none !important;
        width: 100% !important;
        height: 100% !important;
      }

      /* Hidden when video is scrolled off-screen */
      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-offscreen,
      .yt-chat-btn.yt-chat-offscreen {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      /* Optional click-through mode (Alt+P) */
      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-passthrough,
      ytd-live-chat-frame#chat.yt-chat-bubble-active.yt-chat-passthrough #chatframe {
        pointer-events: none !important;
      }

      /* Hide YouTube's outer "Hide chat" bar so overlay stays clean */
      ytd-live-chat-frame#chat.yt-chat-bubble-active #show-hide-button {
        display: none !important;
      }

      /* Force the overlay to render, whatever YouTube sets on the sidebar chat */
      ytd-live-chat-frame#chat.yt-chat-bubble-active {
        display: flex !important;
        flex-direction: column !important;
        visibility: visible !important;
      }
      ytd-live-chat-frame#chat.yt-chat-bubble-active #chatframe {
        display: block !important;
        visibility: visible !important;
        position: absolute !important;
        inset: 0 !important;
        min-height: 0 !important;
        max-height: none !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      :fullscreen ytd-live-chat-frame#chat.yt-chat-bubble-active {
        z-index: 2147483000 !important;
      }
      :fullscreen .yt-chat-btn {
        z-index: 2147483001 !important;
      }

      /* ===== ICON-ONLY AUTO-FADING HIDE/SHOW BARS BUTTON ===== */
      .yt-chat-btn {
        position: fixed;
        z-index: 2005;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: ${CONFIG.barBg};
        backdrop-filter: blur(${CONFIG.barBlur});
        -webkit-backdrop-filter: blur(${CONFIG.barBlur});
        color: rgba(255, 255, 255, 0.92);
        cursor: pointer;
        user-select: none;
        opacity: 0.8;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.26);
        transition: opacity 180ms ease, background 160ms ease, transform 120ms ease;
      }
      .yt-chat-btn:hover,
      .yt-chat-btn:focus-visible {
        background: rgba(20, 20, 20, 0.82);
        opacity: 1;
        outline: none;
      }
      /* Fade with the player controls */
      .yt-chat-btn.is-idle:not(:hover):not(:focus-visible) {
        opacity: 0;
      }
      .yt-chat-btn:active {
        transform: scale(0.94);
      }
      .yt-chat-btn.is-hidden {
        display: none !important;
      }
      .yt-chat-btn svg {
        width: 15px;
        height: 15px;
        fill: currentColor;
        pointer-events: none;
      }

      /* ===== THEATER MODE FULL-WIDTH EXPANSION ===== */
      /* Keep the right-hand theater slot available whenever an engagement panel (e.g. Ask Gemini, Transcript, Chapters) is expanded */
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater]:not(:has(#panels-full-bleed-container ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"])) {
        --ytd-watch-flexy-chat-width: 0px !important;
      }

      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #panels-full-bleed-container:not(:has(ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"])),
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #chat-container {
        width: 0 !important;
        min-width: 0 !important;
        max-width: 0 !important;
        flex: 0 0 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        overflow: visible !important;
      }

      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #full-bleed-container,
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #player-full-bleed-container,
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #player-container-outer,
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #player-container-inner,
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #player-container,
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #ytd-player,
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #container.ytd-player,
      ytd-watch-flexy.yt-chat-bubble-overlay-on[theater] #movie_player {
        width: 100% !important;
        max-width: 100% !important;
        left: 0 !important;
        right: 0 !important;
      }

      /* Tiny status toast on toggle */
      #yt-chat-bubble-toast {
        position: fixed;
        top: 72px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483002;
        padding: 7px 14px;
        border-radius: 999px;
        background: rgba(15, 15, 15, 0.88);
        color: #fff;
        font-family: Roboto, Arial, sans-serif;
        font-size: 13px;
        font-weight: 500;
        pointer-events: none;
        opacity: 0;
        transition: opacity 180ms ease;
      }
      #yt-chat-bubble-toast.show {
        opacity: 1;
      }
    `;
    document.head.appendChild(style);
  }

  // Trusted-Types safe icon-only button creation (no innerHTML)
  function ensureBarsButton() {
    let btn = document.getElementById(BARS_BTN_ID);
    if (!btn) {
      btn = document.createElement('button');
      btn.id = BARS_BTN_ID;
      btn.className = 'yt-chat-btn';
      btn.type = 'button';

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(SVG_NS, 'path');
      svg.appendChild(path);
      btn.appendChild(svg);

      btn._iconPath = path;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isChatClosed()) openChat();
        else if (overlayEnabled) toggleBothBars();
        else handleHotkey('KeyC');
      });

      btn.addEventListener('dblclick', (e) => e.stopPropagation());
      document.body.appendChild(btn);
    }
    return btn;
  }

  // Same effect as YouTube's own X: the chat is collapsed, not just hidden
  function closeChat(alreadyClicked = false) {
    const chat = observedChat;
    if (!chat) return;
    userClosed = true;
    closedAt = Date.now();
    if (!alreadyClicked) {
      const frame = chat.querySelector('iframe#chatframe');
      frame?.contentDocument?.querySelector('#close-button button')?.click();
    }
    // Fallback if the header button was missing or did nothing
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (userClosed && !chat.hasAttribute('collapsed')) {
        chat.querySelector('#show-hide-button button')?.click();
      }
      scheduleSync();
    }, 400);
    scheduleSync();
  }

  function openChat() {
    userClosed = false;
    overlayEnabled = true;
    savePrefs();
    if (observedChat?.hasAttribute('collapsed')) {
      observedChat.querySelector('#show-hide-button button')?.click();
    }
    scheduleSync();
    setTimeout(postStateToChat, 500);
  }

  function isChatClosed() {
    return userClosed || Boolean(observedChat?.hasAttribute('collapsed') && !wasShown);
  }

  function ensureCloseButton() {
    let btn = document.getElementById(CLOSE_BTN_ID);
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = CLOSE_BTN_ID;
    btn.className = 'yt-chat-btn';
    btn.type = 'button';
    btn.title = 'Close live chat';
    btn.setAttribute('aria-label', btn.title);
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', CLOSE_PATH);
    svg.appendChild(path);
    btn.appendChild(svg);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeChat();
    });
    btn.addEventListener('dblclick', (e) => e.stopPropagation());
    document.body.appendChild(btn);
    return btn;
  }

  function updateBarsButtonVisual(btn) {
    if (!btn || !btn._iconPath) return;
    const anyBarShown = showHeader || showInput;
    let label = 'Show chat over video (Alt+C)';
    let icon = CHAT_PATH;
    if (isChatClosed()) {
      label = 'Show live chat (Alt+C)';
    } else if (overlayEnabled) {
      label = anyBarShown ? 'Hide chat bars (Alt+B)' : 'Show chat bars (Alt+B)';
      icon = anyBarShown ? BARS_ON_PATH : BARS_OFF_PATH;
    }
    if (btn.title === label) return;
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn._iconPath.setAttribute('d', icon);
  }

  function toggleBothBars() {
    const anyBarShown = showHeader || showInput;
    const nextState = !anyBarShown;
    showHeader = nextState;
    showInput = nextState;
    savePrefs();
    updateBarsButtonVisual(document.getElementById(BARS_BTN_ID));
    postStateToChat();
    showToast(nextState ? 'Chat Bars: SHOWN' : 'Chat Only Mode');
  }

  function showToast(text) {
    let toast = document.getElementById('yt-chat-bubble-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'yt-chat-bubble-toast';
      toast.setAttribute('role', 'status');
    }
    const host = document.fullscreenElement || document.body;
    if (toast.parentNode !== host) host.appendChild(toast);
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('show'), 1400);
  }

  function triggerPlayerResize() {
    window.dispatchEvent(new Event('resize'));
    setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
  }

  function postStateToChat() {
    const iframe = document.querySelector('ytd-live-chat-frame#chat iframe#chatframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage(
        {
          source: 'yt-chat-bubble-overlay',
          enabled: overlayEnabled,
          showInput,
          showHeader,
        },
        'https://www.youtube.com'
      );
    }
  }

  // moveBefore() keeps the chat iframe alive; appendChild() would reload it
  function debugLog(...args) {
    if (CONFIG.debug) console.log('[YT overlay]', ...args);
  }

  const describe = (n) => (n ? `${n.tagName.toLowerCase()}#${n.id}` : 'none');

  function moveNode(parent, el, before) {
    debugLog('moving', describe(el), 'from', describe(el.parentElement), 'to', describe(parent),
      'moveBefore:', Boolean(parent.moveBefore));
    if (parent.moveBefore) {
      try {
        parent.moveBefore(el, before);
        return;
      } catch (err) {
        debugLog('moveBefore failed:', err.name, err.message);
        // fall through to a normal move
      }
    }
    parent.insertBefore(el, before);
  }

  function moveIntoFullscreen(el, fsEl) {
    if (!el) return;
    if (fsEl) {
      // Direct child, so a hidden or clipped YouTube wrapper can't hide it
      const host = fsEl === document.documentElement ? document.body : fsEl;
      if (el.parentNode === host) return;
      if (!el._origParent) {
        el._origParent = el.parentNode;
        el._origNext = el.nextSibling;
      }
      moveNode(host, el, null);
    } else if (el._origParent) {
      const parent = el._origParent;
      if (parent.isConnected) {
        moveNode(parent, el, el._origNext?.parentNode === parent ? el._origNext : null);
      }
      delete el._origParent;
      delete el._origNext;
    }
  }

  function releaseOverlay(chat) {
    observedFlexy?.classList.remove('yt-chat-bubble-overlay-on');
    if (!chat) return;
    if (chat.classList.contains('yt-chat-bubble-active')) {
      chatHovered = false;
      chat.classList.remove('yt-chat-bubble-active', 'yt-chat-passthrough', 'yt-chat-offscreen', 'yt-chat-yield', 'yt-chat-scrolls', 'yt-chat-ended');
      for (const prop of ['top', 'left', 'right', 'width', 'height']) chat.style[prop] = '';
    }
    moveIntoFullscreen(chat, null);
  }

  // Absolute positioning is only safe if no wrapper would clip or pin the chat
  function canScrollWithPage(el) {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      const cs = getComputedStyle(node);
      if (cs.position === 'fixed' || cs.position === 'sticky') return false;
      if ([cs.overflowX, cs.overflowY].some((v) => v && v !== 'visible')) return false;
      if (/paint|strict|content/.test(cs.contain || '')) return false;
    }
    return true;
  }

  function cardsUnder(left, top, width, height) {
    const cards = document.querySelectorAll('.ytp-ce-element, .ytp-cards-teaser, .iv-drawer');
    return Array.from(cards).some((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      return r.right > left && r.left < left + width && r.bottom > top && r.top < top + height;
    });
  }

  function syncOverlayPosition() {
    const flexy = observedFlexy;
    const chat = observedChat;
    const player = observedPlayer;
    const fsEl = document.fullscreenElement;
    const collapsed = Boolean(chat?.hasAttribute('collapsed'));
    // Reopened through YouTube's own "Show chat"
    if (userClosed && !fsEl && !collapsed && Date.now() - closedAt > 1000) userClosed = false;
    const shownNormally = isChatUsable(chat) && !collapsed;
    const keepInFullscreen = Boolean(fsEl && wasShown && chat?.querySelector('iframe#chatframe'));
    const usable = Boolean(isWatchPage() && player && !userClosed && (shownNormally || keepInFullscreen));
    if (!fsEl) wasShown = shownNormally;
    // Closed chat: keep only the reopen button
    const closed = Boolean(isWatchPage() && player && (userClosed || (!usable && collapsed)) &&
      (fsEl || !chat?.hasAttribute('hidden')) &&
      chat?.querySelector('#show-hide-button'));
    const active = Boolean(usable && overlayEnabled);
    const layoutKey = `${active}-${Boolean(flexy?.hasAttribute('theater'))}`;

    flexy?.classList.toggle('yt-chat-bubble-overlay-on', active);
    if (layoutKey !== lastLayoutKey) {
      lastLayoutKey = layoutKey;
      triggerPlayerResize();
    }

    if (!active) {
      releaseOverlay(chat);
      lastPosKey = '';
    } else {
      moveIntoFullscreen(chat, fsEl);
    }

    if (!usable && !closed) {
      for (const id of [BARS_BTN_ID, CLOSE_BTN_ID]) {
        const old = document.getElementById(id);
        if (old) {
          moveIntoFullscreen(old, null);
          old.classList.add('is-hidden');
        }
      }
      return;
    }

    const btn = ensureBarsButton();
    const closeBtn = ensureCloseButton();
    moveIntoFullscreen(btn, fsEl);
    moveIntoFullscreen(closeBtn, fsEl);
    updateBarsButtonVisual(btn);
    const open = active;

    const rect = player.getBoundingClientRect();
    const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const isOffscreen = !fsEl && (rect.width < 100 || rect.height < 100 || rect.bottom < 70 || rect.top > viewportHeight);
    const yielding = player.classList.contains('ytp-settings-shown');
    const video = player.querySelector('video');
    const ended = player.classList.contains('ended-mode') ||
      Boolean(video?.ended && !player.classList.contains('ad-showing'));

    chat.classList.toggle('yt-chat-offscreen', active && isOffscreen);
    btn.classList.toggle('yt-chat-offscreen', isOffscreen);
    btn.classList.toggle('is-idle', player.classList.contains('ytp-autohide') && !chatHovered);
    btn.classList.remove('is-hidden');
    closeBtn.classList.toggle('yt-chat-offscreen', isOffscreen);
    closeBtn.classList.toggle('is-idle', btn.classList.contains('is-idle'));
    closeBtn.classList.toggle('is-hidden', !open);
    chat.classList.toggle('yt-chat-ended', active && ended);
    btn.classList.toggle('yt-chat-ended', ended);
    closeBtn.classList.toggle('yt-chat-ended', ended);
    if (isOffscreen) return;

    const preferred = Math.min(
      CONFIG.maxOverlayWidth,
      Math.max(CONFIG.overlayWidth, Math.round(rect.width * 0.24))
    );
    const width = Math.min(preferred, Math.floor(rect.width * 0.45));
    const top = Math.round(rect.top + CONFIG.topMargin);
    const onRight = CONFIG.overlaySide === 'right';
    const gutter = onRight && pointerOnVideo && useFirefoxPipGutter ? CONFIG.firefoxPipGutter : 0;
    const left = Math.round(onRight
      ? rect.right - width - CONFIG.sideMargin - gutter
      : rect.left + CONFIG.sideMargin);

    // Stop above the controls and the fullscreen action buttons
    let limit = rect.bottom - (fsEl ? CONFIG.fullscreenBottomMargin : CONFIG.bottomMargin);
    const obstacles = document.querySelectorAll(
      '.ytp-chrome-bottom, .ytp-fullscreen-quick-actions, yt-player-quick-action-buttons'
    );
    for (const el of obstacles) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.right > left && r.left < left + width && r.top > rect.top + rect.height / 2) {
        limit = Math.min(limit, r.top - 8);
      }
    }
    const availableHeight = Math.floor(limit - top);
    if (availableHeight < 160) {
      chat.classList.add('yt-chat-bubble-active', 'yt-chat-offscreen');
      lastOverlayBox = null;
      return;
    }
    const height = availableHeight;

    // Button: beside the chat when it is overlaid, otherwise in the player's corner
    const btnPos = !fsEl && CONFIG.scrollWithPage ? 'absolute' : 'fixed';
    const rawBtnLeft = open
      ? (onRight ? left - 34 : left + width + 6)
      : Math.round(onRight ? rect.right - 40 : rect.left + 12);
    const baseBtnLeft = Math.max(0, Math.min(rawBtnLeft, viewportWidth - 30));
    const baseBtnTop = top + (open ? 6 : 44); // lower when closed, clear of the info-card icon
    const baseCloseTop = top + 40;
    const scrollOffY = btnPos === 'absolute' ? window.scrollY : 0;
    const scrollOffX = btnPos === 'absolute' ? window.scrollX : 0;
    const btnLeftPx = Math.round(baseBtnLeft + scrollOffX);
    const btnTopPx = Math.round(baseBtnTop + scrollOffY);
    const closeTopPx = Math.round(baseCloseTop + scrollOffY);
    const btnPosKey = `${btnPos}-${btnLeftPx}-${btnTopPx}-${closeTopPx}`;
    if (btnPosKey !== lastBtnPosKey) {
      lastBtnPosKey = btnPosKey;
      btn.style.position = btnPos;
      btn.style.left = `${btnLeftPx}px`;
      btn.style.top = `${btnTopPx}px`;
      closeBtn.style.position = btnPos;
      closeBtn.style.left = `${btnLeftPx}px`;
      closeBtn.style.top = `${closeTopPx}px`;
    }

    if (!active) {
      lastOverlayBox = null;
      return;
    }
    lastOverlayBox = { left, top, width, height };
    chat.classList.add('yt-chat-bubble-active');
    chat.classList.toggle('yt-chat-passthrough', clickThrough);
    chat.classList.toggle(
      'yt-chat-yield',
      yielding || (CONFIG.yieldToCards && cardsUnder(left, top, width, height))
    );

    const canScrollKey = `${Boolean(flexy?.hasAttribute('theater'))}-${Boolean(fsEl)}-${Boolean(chat._origParent)}`;
    if (!fsEl && CONFIG.scrollWithPage && canScrollKey !== cachedCanScrollKey) {
      cachedCanScrollKey = canScrollKey;
      cachedCanScroll = canScrollWithPage(chat);
    }
    const scrolls = !fsEl && CONFIG.scrollWithPage && cachedCanScroll;
    chat.classList.toggle('yt-chat-scrolls', scrolls);
    let cssTop = top;
    let cssLeft = left;
    if (scrolls) {
      const parent = chat.offsetParent;
      const isRoot = !parent || ((parent === document.body || parent === document.documentElement) &&
        getComputedStyle(parent).position === 'static');
      if (isRoot) {
        cssTop = Math.round(top + window.scrollY);
        cssLeft = Math.round(left + window.scrollX);
      } else {
        const origin = parent.getBoundingClientRect();
        cssTop = Math.round(top - origin.top - parent.clientTop + parent.scrollTop);
        cssLeft = Math.round(left - origin.left - parent.clientLeft + parent.scrollLeft);
      }
    }

    const posKey = `${cssTop}-${cssLeft}-${width}-${height}-${scrolls}`;
    if (posKey === lastPosKey && chat.style.width) return;
    lastPosKey = posKey;
    chat.style.top = `${cssTop}px`;
    chat.style.left = `${cssLeft}px`;
    chat.style.right = 'auto';
    chat.style.width = `${width}px`;
    chat.style.height = `${height}px`;
  }

  function handleHotkey(code) {
    if (code === 'KeyC') {
      if (isChatClosed()) {
        openChat();
        return;
      }
      overlayEnabled = !overlayEnabled;
      lastPosKey = '';
      savePrefs();
      scheduleSync();
      postStateToChat();
      showToast(overlayEnabled ? 'Chat Overlay: ON' : 'Chat Overlay: OFF');
    } else if (code === 'KeyB') {
      toggleBothBars();
    } else if (code === 'KeyI') {
      showInput = !showInput;
      savePrefs();
      updateBarsButtonVisual(document.getElementById(BARS_BTN_ID));
      postStateToChat();
      showToast(showInput ? 'Chat Input: SHOWN' : 'Chat Input: HIDDEN');
    } else if (code === 'KeyH') {
      showHeader = !showHeader;
      savePrefs();
      updateBarsButtonVisual(document.getElementById(BARS_BTN_ID));
      postStateToChat();
      showToast(showHeader ? 'Chat Header: SHOWN' : 'Chat Header: HIDDEN');
    } else if (code === 'KeyP') {
      clickThrough = !clickThrough;
      lastPosKey = '';
      savePrefs();
      scheduleSync();
      showToast(clickThrough ? 'Click-Through: ON' : 'Click-Through: OFF (Interactive)');
    }
  }

  window.addEventListener('message', (event) => {
    if (event.origin !== 'https://www.youtube.com') return;
    const chatFrame = document.querySelector('ytd-live-chat-frame#chat iframe#chatframe');
    if (!chatFrame || event.source !== chatFrame.contentWindow) return;
    const data = event.data;
    if (!data || data.source !== 'yt-chat-bubble-overlay') return;
    if (data.requestState) postStateToChat();
    if (data.nativeClose) closeChat(true);
    if (data.hotkey) handleHotkey(data.hotkey);
  });

  window.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat || !isWatchPage()) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.target && e.target.isContentEditable) return;
    if (['KeyC', 'KeyB', 'KeyI', 'KeyH', 'KeyP'].includes(e.code)) {
      const hasChat = observedChat && (document.fullscreenElement || !observedChat.hasAttribute('hidden'));
      if (!hasChat) return; // leave Alt shortcuts to the browser on ordinary videos
      e.preventDefault();
      handleHotkey(e.code);
    }
  });

  window.addEventListener('scroll', scheduleSync, { passive: true });
  window.addEventListener('resize', scheduleSync, { passive: true });

  function refreshPage() {
    lastPosKey = '';
    lastBtnPosKey = '';
    cachedCanScrollKey = '';
    lastOverlayBox = null;
    wasShown = false;
    userClosed = false;
    domObserver.disconnect();
    if (isWatchPage()) {
      ensureParentStyle();
      domObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
    bindObservers();
    scheduleSync();
    setTimeout(postStateToChat, 500);
  }

  document.addEventListener('yt-navigate-finish', refreshPage);
  // Come back as soon as the video is replayed or rewound
  for (const type of ['ended', 'playing', 'seeked']) {
    document.addEventListener(type, scheduleSync, true);
  }
  // Lightweight card-overlap check during playback without running a full layout sync
  document.addEventListener('timeupdate', () => {
    if (!CONFIG.yieldToCards || !overlayEnabled || !isWatchPage() || document.hidden) return;
    const chat = observedChat;
    const player = observedPlayer;
    if (!chat || !player || !lastOverlayBox || !chat.classList.contains('yt-chat-bubble-active')) return;
    const { left, top, width, height } = lastOverlayBox;
    const shouldYield =
      player.classList.contains('ytp-settings-shown') || cardsUnder(left, top, width, height);
    chat.classList.toggle('yt-chat-yield', shouldYield);
  }, true);

  // iframe load events don't bubble, so listen in the capture phase
  document.addEventListener('load', (e) => {
    if (e.target.id === 'chatframe') debugLog('chat iframe (re)loaded, fullscreen:', describe(document.fullscreenElement));
  }, true);

  document.addEventListener('fullscreenchange', () => {
    debugLog('fullscreen:', describe(document.fullscreenElement), 'chat in', describe(observedChat?.parentElement),
      'collapsed:', observedChat?.hasAttribute('collapsed'), 'hidden:', observedChat?.hasAttribute('hidden'));
    lastPosKey = '';
    lastBtnPosKey = '';
    cachedCanScrollKey = '';
    scheduleSync();
    triggerPlayerResize();
  });

  refreshPage();
})();
