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
