// ==UserScript==
// @name         Gemini-chan Elements & Agent /theme Studio (Carbon / Neon / Helium / Christmas + AI Auto-Theme)
// @namespace    https://antigravity.google.com/
// @version      2.1.1-beta.10
// @description  复刻 @OrangeOrcaDraws 的 Gemini-chan Elements（Carbon 06 C / Neon 10 Ne / Helium 02 He）并新增 Christmas（25 Xm）圣诞主题、时区日出日落自动昼夜切换、聊天阅读遮罩与高对比代码/链接、全站跨深浅色自适应、中英双语紧凑菜单与 Agent /theme 自动投用。
// @author       Antigravity (Ported from OrangeOrcaDraws/gemini-chan-theme)
// @match        https://antigravity.google.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const INSTANCE_KEY = '__AGY_GEMINI_ELEMENTS_V1__';
  if (window[INSTANCE_KEY] || window.__AGY_REMOTE_SNOW_FX_V1__) return;
  const BUILD_VERSION = '2.1.1-beta.10';

  const resizePerfState = {
    dragging: false,
    pulseUntil: 0,
    settleTimer: null,
    safetyTimer: null,
    installed: false,
    onSettleCbs: new Set(),
  };

  function isLayoutResizing() {
    return resizePerfState.dragging || Date.now() < resizePerfState.pulseUntil;
  }

  function applyResizingRootAttr(active) {
    try {
      const root = document.documentElement;
      if (!root) return;
      if (active) {
        if (root.getAttribute('data-agy-resizing') !== '1') {
          root.setAttribute('data-agy-resizing', '1');
        }
      } else if (root.hasAttribute('data-agy-resizing')) {
        root.removeAttribute('data-agy-resizing');
      }
    } catch (_) {}
  }

  function scheduleResizeSettle(delayMs) {
    if (resizePerfState.settleTimer !== null) {
      window.clearTimeout(resizePerfState.settleTimer);
    }
    resizePerfState.settleTimer = window.setTimeout(() => {
      resizePerfState.settleTimer = null;
      if (isLayoutResizing()) {
        scheduleResizeSettle(140);
        return;
      }
      applyResizingRootAttr(false);
      resizePerfState.onSettleCbs.forEach((cb) => {
        try {
          cb();
        } catch (_) {}
      });
    }, Math.max(80, delayMs || 160));
  }

  function pulseLayoutResizing(durationMs) {
    const dur = Math.max(120, durationMs || 220);
    resizePerfState.pulseUntil = Math.max(resizePerfState.pulseUntil, Date.now() + dur);
    applyResizingRootAttr(true);
    scheduleResizeSettle(dur + 30);
  }

  function isResizeHandleNode(target) {
    let cur = target;
    for (let depth = 0; depth < 4 && cur && cur.nodeType === 1 && cur !== document.body; depth++) {
      try {
        const role = (cur.getAttribute && cur.getAttribute('role')) || '';
        if (role === 'separator') return true;
        if (
          cur.hasAttribute &&
          (cur.hasAttribute('data-panel-resize-handle-id') || cur.hasAttribute('data-resize-handle'))
        ) {
          return true;
        }
        const tid = ((cur.getAttribute && cur.getAttribute('data-testid')) || '').toLowerCase();
        const cls = typeof cur.className === 'string' ? cur.className.toLowerCase() : '';
        if (/resiz|sash|gutter|splitter|drag-handle|split-handle/.test(tid + ' ' + cls)) return true;
        const cs = window.getComputedStyle ? window.getComputedStyle(cur) : null;
        if (cs && /^(?:col|ew|row|ns)-resize$/i.test(cs.cursor || '')) return true;
      } catch (_) {}
      cur = cur.parentElement;
    }
    return false;
  }

  function installResizePerfListeners() {
    if (resizePerfState.installed) return;
    resizePerfState.installed = true;
    const startDrag = (ev) => {
      if (!ev || !isResizeHandleNode(ev.target)) return;
      resizePerfState.dragging = true;
      applyResizingRootAttr(true);
      if (resizePerfState.safetyTimer !== null) window.clearTimeout(resizePerfState.safetyTimer);
      resizePerfState.safetyTimer = window.setTimeout(() => {
        resizePerfState.safetyTimer = null;
        if (resizePerfState.dragging) {
          resizePerfState.dragging = false;
          scheduleResizeSettle(120);
        }
      }, 6000);
    };
    const endDrag = () => {
      if (!resizePerfState.dragging) return;
      resizePerfState.dragging = false;
      if (resizePerfState.safetyTimer !== null) {
        window.clearTimeout(resizePerfState.safetyTimer);
        resizePerfState.safetyTimer = null;
      }
      resizePerfState.pulseUntil = Math.max(resizePerfState.pulseUntil, Date.now() + 140);
      scheduleResizeSettle(160);
    };
    window.addEventListener('pointerdown', startDrag, { passive: true, capture: true });
    window.addEventListener('mousedown', startDrag, { passive: true, capture: true });
    window.addEventListener('pointerup', endDrag, { passive: true, capture: true });
    window.addEventListener('pointercancel', endDrag, { passive: true, capture: true });
    window.addEventListener('mouseup', endDrag, { passive: true, capture: true });
    window.addEventListener('blur', endDrag, { passive: true });
  }

  // ============================================================================
  // 1. Official Gemini-chan Elements + Christmas Theme Definitions
  //    Artwork & SVG animations credit: @OrangeOrcaDraws (CC BY-NC-SA 4.0 / MIT)
  // ============================================================================
  const UPSTREAM_THEME_SHA = 'fad15d41dc73d6e315b0587d6baaf5e14ee1464c';
  const FALLBACK_ASSET_BASE =
    'https://raw.githubusercontent.com/OrangeOrcaDraws/gemini-chan-theme/' + UPSTREAM_THEME_SHA + '/assets';
  const FALLBACK_CATGIRL_SHEET_URL =
    'https://raw.githubusercontent.com/12202106/antigravity-elements/main/assets/catgirl-sheet.webp';

  const STORAGE_KEY = 'agy_gemini_elements_settings_v1';
  const CUSTOM_THEMES_STORAGE_KEY = 'agy_custom_agent_themes_v1';

  const DEFAULT_SETTINGS = {
    lang: 'auto', // 'auto' | 'zh' | 'en'
    theme: 'carbon', // 'carbon' | 'neon' | 'helium' | 'christmas' | 'custom:<id>' | 'off'
    solarAuto: true, // Auto day/night switching by local timezone + astronomical sunrise/sunset
    solarDayTheme: 'helium',
    solarNightTheme: 'carbon',
    wallpaperMode: 'auto', // 'auto' (Home art -> Chat orbital) | 'home' | 'chat' | 'off'
    wallpaperOpacity: 1.0, // multiplier 0.4 .. 1.0
    showChatColumnEmblem: true,
    syncUiPalette: true,
    antiFoldHistory: true,
    syncContextAccent: true,
    agentAutoApply: true,
    showMiniPet: false,
    showFloatingTrigger: true,
    respectReducedMotion: true,
  };

  const TZ_COORDS_MAP = Object.freeze({
    'Asia/Tokyo': [35.68, 139.69],
    'Asia/Osaka': [34.69, 135.5],
    'Asia/Seoul': [37.57, 126.98],
    'Asia/Shanghai': [31.23, 121.47],
    'Asia/Chongqing': [29.56, 106.55],
    'Asia/Hong_Kong': [22.32, 114.17],
    'Asia/Taipei': [25.03, 121.56],
    'Asia/Singapore': [1.35, 103.82],
    'Asia/Bangkok': [13.76, 100.5],
    'Asia/Ho_Chi_Minh': [10.82, 106.63],
    'Asia/Jakarta': [-6.21, 106.85],
    'Asia/Manila': [14.6, 120.98],
    'Asia/Kuala_Lumpur': [3.14, 101.69],
    'Asia/Kolkata': [22.57, 88.36],
    'Asia/Dubai': [25.2, 55.27],
    'Asia/Riyadh': [24.71, 46.68],
    'Europe/London': [51.51, -0.13],
    'Europe/Dublin': [53.35, -6.26],
    'Europe/Paris': [48.86, 2.35],
    'Europe/Berlin': [52.52, 13.4],
    'Europe/Amsterdam': [52.37, 4.9],
    'Europe/Zurich': [47.37, 8.54],
    'Europe/Madrid': [40.42, -3.7],
    'Europe/Rome': [41.9, 12.5],
    'Europe/Stockholm': [59.33, 18.07],
    'Europe/Warsaw': [52.23, 21.01],
    'Europe/Moscow': [55.76, 37.62],
    'Europe/Istanbul': [41.01, 28.98],
    'America/New_York': [40.71, -74.01],
    'America/Toronto': [43.65, -79.38],
    'America/Chicago': [41.88, -87.63],
    'America/Denver': [39.74, -104.99],
    'America/Los_Angeles': [34.05, -118.24],
    'America/Vancouver': [49.28, -123.12],
    'America/Phoenix': [33.45, -112.07],
    'America/Mexico_City': [19.43, -99.13],
    'America/Sao_Paulo': [-23.55, -46.63],
    'America/Argentina/Buenos_Aires': [-34.6, -58.38],
    'Pacific/Honolulu': [21.31, -157.86],
    'Australia/Sydney': [-33.87, 151.21],
    'Australia/Melbourne': [-37.81, 144.96],
    'Australia/Brisbane': [-27.47, 153.03],
    'Australia/Perth': [-31.95, 115.86],
    'Pacific/Auckland': [-36.85, 174.76],
  });

  function resolveSolarCoords(tz, tzOffsetFromUtcMin) {
    if (tz && TZ_COORDS_MAP[tz]) return TZ_COORDS_MAP[tz];
    const eastMin = -tzOffsetFromUtcMin;
    const estLon = Math.max(-180, Math.min(180, eastMin / 4));
    const isSouth = /^(Australia\/|Pacific\/Auckland|America\/Sao_Paulo|America\/Argentina|Africa\/Johannesburg|America\/Santiago)/i.test(
      tz || ''
    );
    return [isSouth ? -30 : 35, estLon];
  }

  function computeSolarSchedule(nowDate, tzOverride, utcOffsetMinOverride) {
    const d = nowDate && typeof nowDate.getHours === 'function' ? nowDate : new Date();
    let tz = tzOverride || '';
    if (!tz) {
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      } catch (_) {}
    }
    const rawOffsetMin =
      typeof utcOffsetMinOverride === 'number' && Number.isFinite(utcOffsetMinOverride)
        ? -utcOffsetMinOverride
        : d.getTimezoneOffset();
    const coords = resolveSolarCoords(tz, rawOffsetMin);
    const lat = coords[0];
    const lon = coords[1];
    const startOfYear = new Date(d.getFullYear(), 0, 0);
    const doy = Math.max(1, Math.min(366, Math.floor((d - startOfYear) / 86400000)));
    const gamma = ((2 * Math.PI) / 365) * (doy - 1 + (d.getHours() - 12) / 24);
    const eqTime =
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(gamma) -
        0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) -
        0.040849 * Math.sin(2 * gamma));
    const decl =
      0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma);
    const latRad = (lat * Math.PI) / 180;
    const zenithRad = (90.833 * Math.PI) / 180;
    const cosH = Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(decl)) - Math.tan(latRad) * Math.tan(decl);
    const eastOffsetMin = -rawOffsetMin;
    const nowMin = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    let sunriseMin = 360;
    let sunsetMin = 1080;
    let isDay = true;
    if (cosH > 1) {
      isDay = false;
      sunriseMin = 720;
      sunsetMin = 720;
    } else if (cosH < -1) {
      isDay = true;
      sunriseMin = 0;
      sunsetMin = 1440;
    } else {
      const haDeg = (Math.acos(cosH) * 180) / Math.PI;
      const solarNoonMin = 720 - 4 * lon - eqTime + eastOffsetMin;
      sunriseMin = Math.max(0, Math.min(1439, Math.round(solarNoonMin - 4 * haDeg)));
      sunsetMin = Math.max(0, Math.min(1439, Math.round(solarNoonMin + 4 * haDeg)));
      isDay = nowMin >= sunriseMin && nowMin < sunsetMin;
    }
    const fmt = (m) =>
      String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
    return {
      tz: tz || 'UTC' + (eastOffsetMin >= 0 ? '+' : '') + (eastOffsetMin / 60),
      lat,
      lon,
      sunriseMin,
      sunsetMin,
      sunriseText: fmt(sunriseMin),
      sunsetText: fmt(sunsetMin),
      isDay,
      phase: isDay ? 'day' : 'night',
    };
  }

  const I18N = Object.freeze({
    zh: {
      title: '✦ Elements & /theme v4.1',
      tabTheme: '🎨 主题',
      tabOptions: '⚙ 选项',
      langSwitch: 'EN',
      solarToggle: '☀️/🌙 时区日出日落自动昼夜',
      solarNightPick: '日落后切换',
      solarDayNow: '当前白天',
      solarNightNow: '当前夜晚',
      solarSwitchedDay: '🌅 日出 · 已自动切至白天主题',
      solarSwitchedNight: '🌆 日落 · 已自动切至夜间主题',
      customLib: '自定义主题库',
      delTheme: '删除此自定义主题',
      genTheme: '✨ AI 生成主题',
      tweakTheme: '🎨 微调主题',
      wpPolicy: '壁纸显示策略',
      wpAuto: '自动退让',
      wpHome: '常驻立绘',
      wpChat: '仅轨道',
      wpOff: '关壁纸',
      wpOpacity: '壁纸透明度',
      autoApply: 'Agent 生成主题自动投用',
      chatEmblem: '对话原子轨道徽标',
      syncUi: '全站跨深浅色自适应',
      antiFold: '防长对话自动折叠与跳屏',
      syncCtx: '同步上下文进度光环',
      miniPet: '迷你同色猫娘状态卡',
      resetOn: '恢复原生默认',
      resetOff: '已恢复默认',
      sceneHome: '主页 · 动态壁纸激活',
      sceneChat: '对话 / 子页 · 退让模式',
      sceneOff: '壁纸已关闭',
      statusPrefix: '状态: ',
      ctxSpectrum: '上下文光谱 · ',
      applyBtn: '✦ 一键投用',
      savedBtn: '★ 已收藏',
      saveBtn: '☆ 收藏',
      copyBtn: '复制 JSON',
      copiedToast: '📋 已复制主题 JSON',
      savedToast: '★ 已收藏到自定义主题库：',
      undo: '撤销',
      autoApplied: '✦ 已自动投用 Agent 主题「',
      applied: '✦ 已应用主题「',
      promptInserted: '✨ 已填入 /theme 提示词，补充风格直接发送即可自动投用！',
      promptCopied: '📋 已复制 /theme 提示词，粘贴到对话框发送即可！',
      tweakInserted: '🎨 已附带当前主题 JSON，写明修改需求发送即可！',
      tweakCopied: '📋 已复制微调提示词与当前主题 JSON！',
      modeLight: '浅',
      modeDark: '深',
      petTapTitle: '轻点切换 Gemini 酱动作',
      fabTitle: 'Gemini-chan Elements & Agent /theme 设置',
    },
    en: {
      title: '✦ Elements & /theme v4.1',
      tabTheme: '🎨 Theme',
      tabOptions: '⚙ Options',
      langSwitch: '中',
      solarToggle: '☀️/🌙 Solar Sunrise/Sunset Auto Day/Night',
      solarNightPick: 'Night theme',
      solarDayNow: 'Daytime',
      solarNightNow: 'Nighttime',
      solarSwitchedDay: '🌅 Sunrise · Switched to Day Theme',
      solarSwitchedNight: '🌆 Sunset · Switched to Night Theme',
      customLib: 'Custom Library',
      delTheme: 'Delete custom theme',
      genTheme: '✨ AI Theme',
      tweakTheme: '🎨 Tweak Theme',
      wpPolicy: 'Wallpaper Mode',
      wpAuto: 'Auto',
      wpHome: 'Full Art',
      wpChat: 'Subtle',
      wpOff: 'No BG',
      wpOpacity: 'Wallpaper Opacity',
      autoApply: 'Auto-Apply Agent /theme',
      chatEmblem: 'Chat Orbital Emblem',
      syncUi: 'Full-App Cross-Mode Sync',
      antiFold: 'Prevent History Auto-Fold & Jump',
      syncCtx: 'Sync Context Ring Accent',
      miniPet: 'Synced Mini Pet Card',
      resetOn: 'Reset to Native',
      resetOff: 'Native Active',
      sceneHome: 'Home · Live Backdrop',
      sceneChat: 'Chat / Subpage · Subtle',
      sceneOff: 'Wallpaper Off',
      statusPrefix: 'Scene: ',
      ctxSpectrum: 'Context · ',
      applyBtn: '✦ Apply',
      savedBtn: '★ Saved',
      saveBtn: '☆ Save',
      copyBtn: 'Copy JSON',
      copiedToast: '📋 Theme JSON copied',
      savedToast: '★ Saved to custom library: ',
      undo: 'Undo',
      autoApplied: '✦ Auto-applied Agent theme "',
      applied: '✦ Applied theme "',
      promptInserted: '✨ /theme prompt inserted — describe your style and send!',
      promptCopied: '📋 /theme prompt copied — paste into chat and send!',
      tweakInserted: '🎨 Current theme JSON attached — describe tweaks and send!',
      tweakCopied: '📋 Tweak prompt & theme JSON copied!',
      modeLight: 'Light',
      modeDark: 'Dark',
      petTapTitle: 'Tap to switch Gemini-chan pose',
      fabTitle: 'Gemini-chan Elements & Agent /theme Settings',
    },
  });

  function resolveLang(settings) {
    if (settings && (settings.lang === 'zh' || settings.lang === 'en')) return settings.lang;
    const docLang = (document.documentElement && document.documentElement.lang) || '';
    const navLang = (navigator && (navigator.language || (navigator.languages && navigator.languages[0]))) || '';
    const probe = (docLang || navLang || 'en').toLowerCase();
    return probe.startsWith('zh') ? 'zh' : 'en';
  }

  function tr(settings, key) {
    const lang = resolveLang(settings);
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  const ELEMENTS = Object.freeze({
    carbon: Object.freeze({
      key: 'carbon',
      id: 'gemini-carbon',
      label: 'Gemini · Carbon',
      shortLabel: 'Carbon',
      cnLabel: '碳 · Carbon',
      num: '06',
      symbol: 'C',
      name: 'CARBON',
      mass: '12.011',
      config: '1s² 2s² 2p² · sp² / sp³',
      spectrumLabel: 'ATOMIC SPECTRUM · 426–658 nm',
      mode: 'dark',
      seeds: Object.freeze({
        background: '#1B1C20',
        foreground: '#EEF0F6',
        primary: '#3D6CD4',
        primaryForeground: '#FFFFFF',
        sidebar: '#1C1D22',
        card: '#212329',
        homeGlow: '#E2C07D16',
        border: '#C8D0E01A',
        cardBorder: '#E2C07D26',
        success: '#53B986',
        warning: '#DFB864',
        error: '#DE6E6A',
        sidebarStrong: '#191A1F',
        cardStrong: '#262830',
        borderStrong: '#C8D0E02E',
        cardBorderStrong: '#E2C07D44',
      }),
      palette: Object.freeze({
        brand: '#E2B767',
        accent: '#5A8DEE',
        secondary: '#9FB4E8',
        system: '#7BC4A8',
        spectrum: 'linear-gradient(105deg, #5a8dee, #8ea8e8 36%, #e2b767 74%, #f2d599)',
        rim: 'conic-gradient(from -45deg, #e2b767 0 24%, #5a8dee 34% 58%, #9fb4e8 68% 82%, #e2b767)',
        cardGlass: 'rgba(33, 35, 41, 0.84)',
        cardStrongGlass: 'rgba(38, 40, 48, 0.90)',
        sidebarGlass: 'rgba(28, 29, 34, 0.90)',
        codeGlass: 'rgba(22, 23, 28, 0.86)',
        popoverBg: 'rgba(25, 26, 31, 0.94)',
        mutedInk: '#8F95A6',
        spectrumStops: ['#5A8DEE', '#8EA8E8', '#E2B767', '#F2D599'],
      }),
      wallpapers: Object.freeze({
        home: 'home-carbon.svg',
        chat: 'chat-carbon.svg',
        chatColumn: 'chatcol-carbon.svg',
        homeOpacity: 0.92,
        chatOpacity: 0.95,
        chatColumnOpacity: 0.92,
      }),
    }),
    neon: Object.freeze({
      key: 'neon',
      id: 'gemini-neon',
      label: 'Gemini · Neon',
      shortLabel: 'Neon',
      cnLabel: '氖 · Neon',
      num: '10',
      symbol: 'Ne',
      name: 'NEON',
      mass: '20.180',
      config: '1s² 2s² 2p⁶ · CLOSED SHELL',
      spectrumLabel: 'EMISSION LINES · 585–693 nm (640.2)',
      mode: 'dark',
      seeds: Object.freeze({
        background: '#1A1C25',
        foreground: '#F1F0FA',
        primary: '#B84967',
        primaryForeground: '#FFFFFF',
        sidebar: '#1B1D27',
        card: '#202330',
        homeGlow: '#EB7C8E18',
        border: '#B89CF51C',
        cardBorder: '#EB7C8E2A',
        success: '#56BD8E',
        warning: '#E6B966',
        error: '#E86F7D',
        sidebarStrong: '#181A23',
        cardStrong: '#262938',
        borderStrong: '#B89CF533',
        cardBorderStrong: '#EB7C8E4C',
      }),
      palette: Object.freeze({
        brand: '#FF626E',
        accent: '#EB7C8E',
        secondary: '#9B8AFF',
        system: '#E47EB8',
        spectrum: 'linear-gradient(105deg, #9b8aff, #e47eb8 38%, #ff626e 72%, #ffa86b)',
        rim: 'conic-gradient(from -45deg, #ff626e 0 26%, #ffa86b 34% 50%, #9b8aff 62% 84%, #ff626e)',
        cardGlass: 'rgba(32, 35, 48, 0.84)',
        cardStrongGlass: 'rgba(38, 41, 56, 0.90)',
        sidebarGlass: 'rgba(27, 29, 39, 0.90)',
        codeGlass: 'rgba(22, 24, 34, 0.88)',
        popoverBg: 'rgba(24, 26, 35, 0.94)',
        mutedInk: '#9799AE',
        spectrumStops: ['#9B8AFF', '#E47EB8', '#FF626E', '#FFA86B'],
      }),
      wallpapers: Object.freeze({
        home: 'home-neon.svg',
        chat: 'chat-neon.svg',
        chatColumn: 'chatcol-neon.svg',
        homeOpacity: 0.92,
        chatOpacity: 0.95,
        chatColumnOpacity: 0.92,
      }),
    }),
    helium: Object.freeze({
      key: 'helium',
      id: 'gemini-helium',
      label: 'Gemini · Helium',
      shortLabel: 'Helium',
      cnLabel: '氦 · Helium',
      num: '02',
      symbol: 'He',
      name: 'HELIUM',
      mass: '4.0026',
      config: '1s² · ZERO-GRAVITY NOBLE',
      spectrumLabel: 'HELIUM D3 SPECTRUM · 447–668 nm',
      mode: 'light',
      seeds: Object.freeze({
        background: '#C4CDDB',
        foreground: '#171E30',
        primary: '#3B71DC',
        primaryForeground: '#FFFFFF',
        sidebar: '#C6CFDD',
        card: '#D8DFE9',
        homeGlow: '#7A8CA848',
        border: '#355FA83A',
        cardBorder: '#355FA850',
        success: '#1F8A62',
        warning: '#B87D14',
        error: '#C94A5A',
        sidebarStrong: '#BCC6D6',
        cardStrong: '#DEE4EE',
        borderStrong: '#355FA856',
        cardBorderStrong: '#355FA86C',
      }),
      palette: Object.freeze({
        brand: '#3B71DC',
        accent: '#3B71DC',
        secondary: '#D89B32',
        system: '#7E8CE0',
        spectrum: 'linear-gradient(105deg, #42b4e6, #3b71dc 42%, #8e9bf0 70%, #e4b457)',
        rim: 'conic-gradient(from -45deg, #3b71dc 0 28%, #42b4e6 38% 58%, #e4b457 68% 86%, #3b71dc)',
        cardGlass: 'rgba(216, 223, 233, 0.84)',
        cardStrongGlass: 'rgba(222, 228, 238, 0.92)',
        sidebarGlass: 'rgba(198, 207, 221, 0.90)',
        codeGlass: 'rgba(228, 234, 243, 0.90)',
        popoverBg: 'rgba(224, 231, 240, 0.95)',
        mutedInk: '#53607B',
        spectrumStops: ['#42B4E6', '#3B71DC', '#8E9BF0', '#E4B457'],
      }),
      wallpapers: Object.freeze({
        home: 'home-helium.svg',
        chat: 'chat-helium.svg',
        chatColumn: 'chatcol-helium.svg',
        homeOpacity: 1.0,
        chatOpacity: 0.95,
        chatColumnOpacity: 0.92,
      }),
    }),
    christmas: Object.freeze({
      key: 'christmas',
      id: 'gemini-christmas',
      label: 'Holiday · Christmas',
      shortLabel: 'Christmas',
      cnLabel: '圣诞 · Xmas',
      num: '25',
      symbol: 'Xm',
      name: 'NOEL',
      mass: '12.25',
      config: 'PINE · HOLLY · WARM GOLD',
      spectrumLabel: 'FESTIVE LIGHTS · DEC 25',
      mode: 'dark',
      seeds: Object.freeze({
        background: '#111D18',
        foreground: '#EAE4D7',
        primary: '#C9383E',
        primaryForeground: '#FFFFFF',
        sidebar: '#13221C',
        card: '#192B24',
        homeGlow: '#F4C44E20',
        border: '#F4C44E22',
        cardBorder: '#F4C44E30',
        success: '#3EB87B',
        warning: '#F4C44E',
        error: '#E05258',
        sidebarStrong: '#0F1B16',
        cardStrong: '#1F342B',
        borderStrong: '#F4C44E3A',
        cardBorderStrong: '#F4C44E52',
      }),
      palette: Object.freeze({
        brand: '#F4C44E',
        accent: '#D94348',
        secondary: '#3EB87B',
        system: '#F4C44E',
        spectrum: 'linear-gradient(105deg, #2d8a5e, #f4c44e 46%, #d94348 80%, #ffdf8e)',
        rim: 'conic-gradient(from -45deg, #f4c44e 0 28%, #d94348 36% 62%, #2d8a5e 72% 88%, #f4c44e)',
        cardGlass: 'rgba(25, 43, 36, 0.86)',
        cardStrongGlass: 'rgba(31, 52, 43, 0.92)',
        sidebarGlass: 'rgba(18, 33, 27, 0.92)',
        codeGlass: 'rgba(15, 28, 23, 0.88)',
        popoverBg: 'rgba(17, 30, 24, 0.95)',
        mutedInk: '#A8B7AE',
        spectrumStops: ['#2D8A5E', '#F4C44E', '#D94348', '#FFDF8E'],
      }),
      wallpapers: Object.freeze({
        preset: 'none',
        bgEffect: 'christmas',
        chatEffect: 'christmas',
        home: '',
        chat: '',
        chatColumn: '',
        homeOpacity: 0.96,
        chatOpacity: 0.9,
        chatColumnOpacity: 0.85,
      }),
    }),
  });

  const ELEMENT_ORDER = ['carbon', 'neon', 'helium', 'christmas'];

  // ============================================================================
  // 2. Trusted-Types Safe DOM & Settings Helpers
  // ============================================================================
  function createEl(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const key of Object.keys(attrs)) {
        const val = attrs[key];
        if (val === null || val === undefined) continue;
        if (key === 'className') {
          node.className = String(val);
        } else if (key === 'textContent') {
          node.textContent = String(val);
        } else if (key === 'style' && typeof val === 'object') {
          for (const sk of Object.keys(val)) {
            node.style[sk] = val[sk];
          }
        } else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else {
          node.setAttribute(key, String(val));
        }
      }
    }
    if (Array.isArray(children)) {
      for (let i = 0; i < children.length; i++) {
        const ch = children[i];
        if (ch === null || ch === undefined) continue;
        node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
      }
    }
    return node;
  }

  function clamp(v, lo, hi) {
    return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
  }

  function applySolarToSettings(settings, nowDate, tzOverride, utcOffsetMinOverride) {
    if (!settings || !settings.solarAuto) return null;
    const solar = computeSolarSchedule(nowDate, tzOverride, utcOffsetMinOverride);
    const dayKey = settings.solarDayTheme && settings.solarDayTheme !== 'off' ? settings.solarDayTheme : 'helium';
    const nightKey =
      settings.solarNightTheme && settings.solarNightTheme !== 'off' ? settings.solarNightTheme : 'carbon';
    const desired = solar.isDay ? dayKey : nightKey;
    const changed = settings.theme !== desired;
    settings.theme = desired;
    return { solar, desired, changed };
  }

  function loadSettings() {
    const edgeDefaults =
      typeof window.__AGY_ELEMENTS_EDGE_DEFAULTS__ === 'object' && window.__AGY_ELEMENTS_EDGE_DEFAULTS__
        ? window.__AGY_ELEMENTS_EDGE_DEFAULTS__
        : null;
    const base = Object.assign({}, DEFAULT_SETTINGS, edgeDefaults || {});
    if (edgeDefaults && edgeDefaults.theme && edgeDefaults.solarAuto === undefined) {
      base.solarAuto = false;
    }
    let hadSaved = false;
    let parsed = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        hadSaved = true;
        parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.assign(base, parsed);
        }
      }
    } catch (_) {}
    if (hadSaved && parsed && parsed.solarAuto === undefined) {
      if (base.theme === 'off') {
        base.solarAuto = false;
      } else {
        if (base.theme === 'neon' || base.theme === 'christmas') base.solarNightTheme = base.theme;
        base.solarAuto = true;
      }
    }
    if (base.solarAuto) applySolarToSettings(base);
    if (base.theme !== 'off' && !ELEMENTS[base.theme] && !String(base.theme || '').startsWith('custom:')) {
      base.theme = 'carbon';
    }
    if (!['auto', 'home', 'chat', 'off'].includes(base.wallpaperMode)) base.wallpaperMode = 'auto';
    base.wallpaperOpacity = clamp(Number(base.wallpaperOpacity), 0.35, 1.0);
    return base;
  }

  function saveSettings(settings) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  function getAssetBase() {
    if (typeof window.__AGY_THEME_ASSET_BASE__ === 'string' && window.__AGY_THEME_ASSET_BASE__) {
      return window.__AGY_THEME_ASSET_BASE__.replace(/\/+$/, '');
    }
    return FALLBACK_ASSET_BASE;
  }

  function getCatgirlSheetUrl() {
    if (typeof window.__AGY_CATGIRL_SHEET_URL__ === 'string' && window.__AGY_CATGIRL_SHEET_URL__) {
      return window.__AGY_CATGIRL_SHEET_URL__;
    }
    return FALLBACK_CATGIRL_SHEET_URL;
  }

  function isReducedMotionPreferred(settings) {
    if (!settings.respectReducedMotion) return false;
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  // ============================================================================
  // 3. CSP-Safe SVG Blob Cache (CORS fetch + immutable memory cache + fallback)
  // ============================================================================
  const svgBlobUrlCache = new Map();
  const svgPendingMap = new Map();

  function loadSvgAssetUrl(filename, bypassCache) {
    if (!filename) return Promise.resolve('');
    if (!bypassCache && svgBlobUrlCache.has(filename)) {
      return Promise.resolve(svgBlobUrlCache.get(filename));
    }
    if (!bypassCache && svgPendingMap.has(filename)) {
      return svgPendingMap.get(filename);
    }

    const primaryUrl = getAssetBase() + '/' + filename;
    const fallbackUrl = FALLBACK_ASSET_BASE + '/' + filename;

    const fetchAsBlobUrl = (url, noStore) => {
      let ctrl = null;
      let timer = null;
      const opts = { mode: 'cors', credentials: 'omit' };
      if (noStore) opts.cache = 'no-store';
      if (typeof AbortController === 'function') {
        try {
          ctrl = new AbortController();
          opts.signal = ctrl.signal;
          timer = window.setTimeout(() => {
            try {
              ctrl.abort();
            } catch (_) {}
          }, 8000);
        } catch (_) {}
      }
      return window
        .fetch(url, opts)
        .then((res) => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.text();
        })
        .then((svgText) => {
          if (!svgText || svgText.indexOf('<svg') === -1) throw new Error('Invalid SVG');
          const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
          return URL.createObjectURL(blob);
        })
        .finally(() => {
          if (timer !== null) window.clearTimeout(timer);
        });
    };

    const p = fetchAsBlobUrl(primaryUrl, Boolean(bypassCache))
      .catch(
        () =>
          new Promise((resolve, reject) => {
            window.setTimeout(() => {
              fetchAsBlobUrl(primaryUrl, true).then(resolve, reject);
            }, 450);
          })
      )
      .catch(() => (primaryUrl !== fallbackUrl ? fetchAsBlobUrl(fallbackUrl, true) : Promise.reject(new Error('No fallback'))))
      .catch(() => primaryUrl)
      .then((resolved) => {
        if (typeof resolved === 'string' && resolved.startsWith('blob:')) {
          svgBlobUrlCache.set(filename, resolved);
        }
        svgPendingMap.delete(filename);
        return resolved;
      });

    svgPendingMap.set(filename, p);
    return p;
  }

  // ============================================================================
  // 4. Scene Detection (Home / New Chat vs Active Coding Conversation)
  //    + Live Context Usage Reader (read-only)
  // ============================================================================
  const CHAT_MESSAGE_SELECTOR = [
    '[data-testid="user-message"]',
    '[data-testid="user-message-bubble"]',
    '[data-testid="user-message-content"]',
    '[data-testid="agent-response"]',
    '[data-testid="planner-response-text"]',
    '[data-testid="live-user-turn"]',
    '[data-testid="live-agent-turn"]',
    '[data-testid="teammate-message-bubble"]',
    '[data-testid="tool-group-collapsible"]',
    '[data-testid="thinking-collapsible-trigger"]',
    '[data-testid="worked-for-collapsible"]',
  ].join(', ');

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 4 && rect.height > 4;
  }

  function isSettingsOpen() {
    const p = ((window.location && window.location.pathname) || '').toLowerCase();
    if (/\/settings?\b/.test(p)) return true;
    const vpW = (window.visualViewport && window.visualViewport.width) || window.innerWidth || 1280;
    const vpH = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 800;
    const dialogs = document.querySelectorAll('[role="dialog"], [data-testid*="settings"]');
    for (let i = 0; i < dialogs.length; i++) {
      const el = dialogs[i];
      if (!el || (el.id && el.id.startsWith('agy-'))) continue;
      const cls = typeof el.className === 'string' ? el.className : '';
      if (cls.indexOf('agy-el-') !== -1) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= vpW * 0.45 && r.height >= vpH * 0.45) return true;
    }
    return false;
  }

  function isNonHomeSubpage() {
    const p = ((window.location && window.location.pathname) || '').toLowerCase();
    if (/\/(automation|plugin|remote|project|schedule|trigger|mcp)/.test(p)) return true;
    return false;
  }

  function isNavListOccupyingViewport() {
    if (isSettingsOpen()) return false;
    if (isNonHomeSubpage()) return true;
    const vpW = (window.visualViewport && window.visualViewport.width) || window.innerWidth || 1280;
    const vpH = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 800;
    if (vpW > 768) return false;
    const navs = document.querySelectorAll('aside, nav, [data-testid*="sidebar"], [data-testid*="project"]');
    for (let i = 0; i < navs.length; i++) {
      const r = navs[i].getBoundingClientRect();
      if (r.width >= vpW * 0.55 && r.height >= vpH * 0.35 && r.left < vpW * 0.45 && r.right > vpW * 0.45) {
        return true;
      }
    }
    const links = document.querySelectorAll('a[href*="/c/"], a[href*="/r/"], a[href*="/p/"]');
    let visibleCount = 0;
    for (let i = 0; i < links.length; i++) {
      const r = links[i].getBoundingClientRect();
      if (r.width > 80 && r.height > 18 && r.top >= 0 && r.top < vpH) {
        visibleCount++;
        if (visibleCount >= 3) return true;
      }
    }
    return false;
  }

  function detectScene() {
    if (isSettingsOpen()) return 'home';
    if (isNonHomeSubpage()) return 'chat';
    const msgs = document.querySelectorAll(CHAT_MESSAGE_SELECTOR);
    for (let i = 0; i < msgs.length; i++) {
      if (isElementVisible(msgs[i])) return 'chat';
    }
    const turnContainer = document.querySelector(
      '[data-testid="turn-cards-container"], [data-testid="session-chat-messages"]'
    );
    if (turnContainer && turnContainer.children && turnContainer.children.length > 0) {
      const textLen = (turnContainer.textContent || '').trim().length;
      if (textLen > 24 && isElementVisible(turnContainer)) return 'chat';
    }
    if (isNavListOccupyingViewport()) return 'chat';
    return 'home';
  }

  function detectAgentBusy() {
    return Boolean(
      document.querySelector(
        '[data-testid="input-cancel-button"], [data-testid="stop-button"], [data-testid="status-loading-spinner"], [data-testid="status-task-running"]'
      )
    );
  }

  function readContextPercent() {
    const btn = document.querySelector('[data-testid="context-usage-indicator"]');
    if (btn) {
      const label = btn.getAttribute('aria-label') || btn.getAttribute('title') || '';
      const pctMatch = label.match(/(\d+(?:\.\d+)?)\s*%/);
      if (pctMatch) {
        return {
          percent: Math.round(clamp(Number.parseFloat(pctMatch[1]), 0, 100)),
          detail: label.slice(0, 48),
        };
      }
      const circles = btn.querySelectorAll('svg circle');
      for (let i = circles.length - 1; i >= 0; i--) {
        const c = circles[i];
        const da = Number.parseFloat(c.getAttribute('stroke-dasharray') || '');
        const doff = Number.parseFloat(c.getAttribute('stroke-dashoffset') || '');
        if (Number.isFinite(da) && da > 0 && Number.isFinite(doff)) {
          const frac = clamp(1 - doff / da, 0, 1);
          return { percent: Math.round(frac * 100), detail: 'Live SVG Ring' };
        }
      }
    }
    // Lightweight DOM fallback
    const msgs = document.querySelectorAll(CHAT_MESSAGE_SELECTOR);
    if (msgs.length === 0) return { percent: 0, detail: 'New Session' };
    let chars = 0;
    for (let i = 0; i < msgs.length; i++) chars += (msgs[i].textContent || '').length;
    const estTokens = Math.round(chars / 3.4) + msgs.length * 140;
    const pct = Math.round(clamp(estTokens / 128000, 0.02, 1) * 100);
    return { percent: pct, detail: '~' + (estTokens >= 1000 ? (estTokens / 1000).toFixed(1) + 'k' : estTokens) + ' tok' };
  }

  // ============================================================================
  // 4B. v4.1 Agent /theme Protocol, Custom Theme Library & Procedural Wallpapers
  //     Strictly whitelisted colors/numbers only — zero raw CSS/JS/HTML injection
  // ============================================================================
  const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  const RGB_COLOR_RE = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
  const VALID_BG_EFFECTS = new Set(['none', 'orbitals', 'aurora', 'starfield', 'rain', 'sakura', 'bubbles', 'christmas']);
  const VALID_PRESETS = new Set(['none', 'carbon', 'neon', 'helium', 'christmas']);
  const VALID_PARTICLES = new Set(['auto', 'snow', 'carbon', 'neon', 'helium', 'sakura', 'christmas']);

  function safeColor(v, fallback) {
    if (typeof v !== 'string') return fallback;
    const t = v.trim();
    return HEX_COLOR_RE.test(t) || RGB_COLOR_RE.test(t) ? t : fallback;
  }

  function colorToRgba(color, alpha) {
    const a = clamp(Number(alpha), 0, 1).toFixed(3);
    if (typeof color !== 'string') return 'rgba(30,32,40,' + a + ')';
    const t = color.trim();
    if (t.startsWith('#')) {
      const hex = t.slice(1);
      let r = 30;
      let g = 32;
      let b = 40;
      if (hex.length === 3 || hex.length === 4) {
        r = Number.parseInt(hex[0] + hex[0], 16);
        g = Number.parseInt(hex[1] + hex[1], 16);
        b = Number.parseInt(hex[2] + hex[2], 16);
      } else if (hex.length === 6 || hex.length === 8) {
        r = Number.parseInt(hex.slice(0, 2), 16);
        g = Number.parseInt(hex.slice(2, 4), 16);
        b = Number.parseInt(hex.slice(4, 6), 16);
      }
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
      }
    }
    const m = t.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/);
    if (m) return 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + a + ')';
    return 'rgba(30,32,40,' + a + ')';
  }

  function safeShortText(v, maxLen, fallback) {
    if (typeof v !== 'string') return fallback;
    const cleaned = v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
    return cleaned || fallback;
  }

  function slugifyThemeId(v) {
    const base = String(v || 'agent-theme')
      .toLowerCase()
      .replace(/^custom:/, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    return base || 'agent-theme';
  }

  function parseAndNormalizeAgentTheme(rawText) {
    if (typeof rawText !== 'string' || rawText.length < 24 || rawText.length > 24000) return null;
    if (rawText.indexOf('{') === -1) return null;
    if (rawText.indexOf('$agyTheme') === -1 && rawText.indexOf('"seeds"') === -1) return null;

    let cleaned = rawText.trim();
    const fence = cleaned.match(/^```[a-zA-Z0-9_-]*\s*([\s\S]*?)```$/);
    if (fence && fence[1]) cleaned = fence[1].trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace <= firstBrace) return null;

    let obj = null;
    try {
      obj = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    } catch (_) {
      return null;
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;

    const hasMarker = obj.$agyTheme === 1 || obj.$agyTheme === '1' || obj.$agyTheme === true;
    const hasCoreSeeds = obj.seeds && typeof obj.seeds === 'object' && (obj.mode === 'dark' || obj.mode === 'light');
    if (!hasMarker && !hasCoreSeeds) return null;

    const mode = obj.mode === 'light' ? 'light' : 'dark';
    const basePreset = mode === 'light' ? ELEMENTS.helium : ELEMENTS.carbon;
    const rawSeeds = obj.seeds && typeof obj.seeds === 'object' ? obj.seeds : {};
    const rawPal = obj.palette && typeof obj.palette === 'object' ? obj.palette : {};
    const rawWp = obj.wallpaper && typeof obj.wallpaper === 'object' ? obj.wallpaper : {};
    const rawCard = obj.elementCard && typeof obj.elementCard === 'object' ? obj.elementCard : {};

    const bg = safeColor(rawSeeds.background, basePreset.seeds.background);
    const fg = safeColor(rawSeeds.foreground, basePreset.seeds.foreground);
    const primary = safeColor(rawSeeds.primary, basePreset.seeds.primary);
    const primaryFg = safeColor(rawSeeds.primaryForeground, '#FFFFFF');
    const sidebar = safeColor(rawSeeds.sidebar, bg);
    const card = safeColor(rawSeeds.card, basePreset.seeds.card);
    const brand = safeColor(rawPal.brand, primary);
    const accent = safeColor(rawPal.accent, primary);
    const secondary = safeColor(rawPal.secondary, accent);

    let stops = Array.isArray(rawPal.spectrum)
      ? rawPal.spectrum.map((c) => safeColor(c, '')).filter(Boolean).slice(0, 5)
      : [];
    if (stops.length < 2) stops = [accent, brand, secondary !== accent ? secondary : primary];
    const spectrumCss = 'linear-gradient(105deg, ' + stops.join(', ') + ')';

    const preset = VALID_PRESETS.has(rawWp.preset) ? rawWp.preset : 'none';
    const bgEffect = VALID_BG_EFFECTS.has(rawWp.bgEffect)
      ? rawWp.bgEffect
      : preset === 'none'
        ? 'aurora'
        : 'none';
    const chatEffect = VALID_BG_EFFECTS.has(rawWp.chatEffect)
      ? rawWp.chatEffect
      : bgEffect === 'none'
        ? 'none'
        : 'orbitals';
    const wpOpacity = clamp(Number.isFinite(Number(rawWp.opacity)) ? Number(rawWp.opacity) : 0.92, 0.35, 1.0);
    const particles = VALID_PARTICLES.has(obj.particles) ? obj.particles : 'auto';

    const slug = slugifyThemeId(obj.id || obj.label);
    const key = 'custom:' + slug;
    const label = safeShortText(obj.label || obj.name, 28, slug);
    const sym = safeShortText(rawCard.symbol, 4, label.slice(0, 2).toUpperCase());
    const num = safeShortText(rawCard.num, 4, 'AI');
    const name = safeShortText(rawCard.name, 16, label.toUpperCase());
    const mass = safeShortText(rawCard.mass, 10, 'v4.0');
    const config = safeShortText(rawCard.config, 32, 'AGENT · ' + bgEffect.toUpperCase());
    const spectrumLabel = safeShortText(rawCard.spectrumLabel, 34, 'CUSTOM THEME · ' + mode.toUpperCase());

    const presetWp = preset !== 'none' && ELEMENTS[preset] ? ELEMENTS[preset].wallpapers : null;

    const normalized = {
      key,
      id: 'agy-custom-' + slug,
      isCustom: true,
      label,
      shortLabel: label,
      num,
      symbol: sym,
      name,
      mass,
      config,
      spectrumLabel,
      mode,
      particles,
      seeds: {
        background: bg,
        foreground: fg,
        primary,
        primaryForeground: primaryFg,
        sidebar,
        card,
        homeGlow: safeColor(rawSeeds.homeGlow, colorToRgba(brand, 0.16)),
        border: safeColor(rawSeeds.border, colorToRgba(fg, mode === 'light' ? 0.22 : 0.14)),
        cardBorder: safeColor(rawSeeds.cardBorder, colorToRgba(brand, 0.26)),
        success: safeColor(rawSeeds.success, basePreset.seeds.success),
        warning: safeColor(rawSeeds.warning, basePreset.seeds.warning),
        error: safeColor(rawSeeds.error, basePreset.seeds.error),
        sidebarStrong: safeColor(rawSeeds.sidebarStrong, sidebar),
        cardStrong: safeColor(rawSeeds.cardStrong, card),
        borderStrong: safeColor(rawSeeds.borderStrong, colorToRgba(fg, mode === 'light' ? 0.34 : 0.24)),
        cardBorderStrong: safeColor(rawSeeds.cardBorderStrong, colorToRgba(brand, 0.44)),
      },
      palette: {
        brand,
        accent,
        secondary,
        system: safeColor(rawPal.system, basePreset.palette.system),
        spectrum: spectrumCss,
        rim: 'conic-gradient(from -45deg, ' + stops.join(', ') + ', ' + stops[0] + ')',
        cardGlass: colorToRgba(card, mode === 'light' ? 0.85 : 0.84),
        cardStrongGlass: colorToRgba(safeColor(rawSeeds.cardStrong, card), mode === 'light' ? 0.92 : 0.90),
        sidebarGlass: colorToRgba(sidebar, 0.90),
        codeGlass: colorToRgba(bg, mode === 'light' ? 0.90 : 0.88),
        popoverBg: colorToRgba(sidebar, 0.95),
        mutedInk: colorToRgba(fg, 0.68),
        spectrumStops: stops,
        sparkleColors: stops.slice(0, 4),
        bubbleBg: colorToRgba(card, 0.94),
        bubbleBorder: colorToRgba(brand, 0.56),
        bubbleInk: fg,
      },
      wallpapers: {
        preset,
        bgEffect,
        chatEffect,
        home: presetWp ? presetWp.home : '',
        chat: presetWp ? presetWp.chat : '',
        chatColumn: presetWp ? presetWp.chatColumn : '',
        homeOpacity: wpOpacity,
        chatOpacity: Math.min(0.95, wpOpacity),
        chatColumnOpacity: 0.9,
      },
      rawJson: JSON.stringify(
        {
          $agyTheme: 1,
          id: slug,
          label,
          mode,
          elementCard: { num, symbol: sym, name, mass, config, spectrumLabel },
          seeds: {
            background: bg,
            foreground: fg,
            primary,
            primaryForeground: primaryFg,
            sidebar,
            card,
            homeGlow: safeColor(rawSeeds.homeGlow, colorToRgba(brand, 0.16)),
            border: safeColor(rawSeeds.border, colorToRgba(fg, mode === 'light' ? 0.22 : 0.14)),
            cardBorder: safeColor(rawSeeds.cardBorder, colorToRgba(brand, 0.26)),
            cardBorderStrong: safeColor(rawSeeds.cardBorderStrong, colorToRgba(brand, 0.44)),
          },
          palette: { brand, accent, spectrum: stops },
          wallpaper: { preset, bgEffect, chatEffect, opacity: wpOpacity },
          particles,
        },
        null,
        2
      ),
    };
    return normalized;
  }

  function loadCustomThemeMap() {
    const out = {};
    try {
      const raw = window.localStorage.getItem(CUSTOM_THEMES_STORAGE_KEY);
      if (!raw) return out;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return out;
      for (let i = 0; i < arr.length; i++) {
        const t = parseAndNormalizeAgentTheme(typeof arr[i] === 'string' ? arr[i] : JSON.stringify(arr[i]));
        if (t) out[t.key] = t;
      }
    } catch (_) {}
    return out;
  }

  function persistCustomThemeMap(map) {
    try {
      const list = Object.keys(map)
        .slice(-16)
        .map((k) => JSON.parse(map[k].rawJson));
      window.localStorage.setItem(CUSTOM_THEMES_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function buildAgentThemePrompt(activeThemeObj, isEdit, lang) {
    const isEn = lang === 'en';
    if (isEdit && activeThemeObj) {
      const baseJson = activeThemeObj.rawJson || JSON.stringify(
        {
          $agyTheme: 1,
          id: activeThemeObj.key + '-remix',
          label: activeThemeObj.label + ' Remix',
          mode: activeThemeObj.mode,
          elementCard: {
            num: activeThemeObj.num,
            symbol: activeThemeObj.symbol,
            name: activeThemeObj.name,
            mass: activeThemeObj.mass,
            config: activeThemeObj.config,
            spectrumLabel: activeThemeObj.spectrumLabel,
          },
          seeds: activeThemeObj.seeds,
          palette: {
            brand: activeThemeObj.palette.brand,
            accent: activeThemeObj.palette.accent,
            spectrum: activeThemeObj.palette.spectrumStops || [activeThemeObj.palette.accent, activeThemeObj.palette.brand],
          },
          wallpaper: {
            preset: ELEMENTS[activeThemeObj.key] && ELEMENTS[activeThemeObj.key].wallpapers.home ? activeThemeObj.key : 'none',
            bgEffect: activeThemeObj.wallpapers.bgEffect || 'aurora',
            chatEffect: activeThemeObj.wallpapers.chatEffect || 'orbitals',
            opacity: 0.92,
          },
          particles: activeThemeObj.key === 'christmas' ? 'christmas' : 'auto',
        },
        null,
        2
      );
      if (isEn) {
        return (
          'Please tweak my current Antigravity theme (keep "$agyTheme": 1 inside a ```json block so my client auto-applies it).\n' +
          'Changes I want: [describe your tweaks here, e.g., deeper emerald night, warmer gold lights]\n\n' +
          'Current theme JSON:\n```json\n' +
          baseJson +
          '\n```'
        );
      }
      return (
        '请帮我微调当前 Antigravity 主题（保持 JSON 代码块里 "$agyTheme": 1 格式，修改后我的客户端会自动投用）。\n' +
        '我想要调整的方向：【在这里输入你的想法，例如：背景再偏深紫一点，极光改青金色】\n\n' +
        '当前主题 JSON：\n```json\n' +
        baseJson +
        '\n```'
      );
    }
    if (isEn) {
      return (
        'Please design an Antigravity live theme in this style: [describe your style, e.g. Cyber Rain / Matcha Light / Nordic Christmas].\n' +
        'Output a ```json code block containing "$agyTheme": 1 and my extension will auto-apply it:\n' +
        '```json\n' +
        '{\n' +
        '  "$agyTheme": 1,\n' +
        '  "id": "deep-aurora",\n' +
        '  "label": "Deep Aurora",\n' +
        '  "mode": "dark",\n' +
        '  "elementCard": { "num": "79", "symbol": "Au", "name": "AURORA", "config": "POLAR · 557.7 nm", "spectrumLabel": "EMISSION · 428–630 nm" },\n' +
        '  "seeds": { "background": "#0E1525", "foreground": "#D6E2F5", "primary": "#2DD4BF", "sidebar": "#10182B", "card": "#162238", "cardBorder": "#2DD4BF33", "cardBorderStrong": "#2DD4BF55" },\n' +
        '  "palette": { "brand": "#2DD4BF", "accent": "#38BDF8", "spectrum": ["#2DD4BF", "#38BDF8", "#818CF8", "#C084FC"] },\n' +
        '  "wallpaper": { "preset": "none", "bgEffect": "aurora", "chatEffect": "orbitals", "opacity": 0.92 },\n' +
        '  "particles": "auto"\n' +
        '}\n' +
        '```\n' +
        'Supported bgEffect / chatEffect: none | orbitals | aurora | starfield | rain | sakura | bubbles | christmas.'
      );
    }
    return (
      '请为我设计一套 Antigravity 动态主题，风格是：【在这里输入风格，例如：赛博雨夜 / 京都抹茶浅色 / 北欧圣诞】。\n' +
      '请直接输出一个 ```json 代码块（包含 "$agyTheme": 1），我的插件检测到后会自动渲染并投用：\n' +
      '```json\n' +
      '{\n' +
      '  "$agyTheme": 1,\n' +
      '  "id": "deep-aurora",\n' +
      '  "label": "深海极光",\n' +
      '  "mode": "dark",\n' +
      '  "elementCard": { "num": "79", "symbol": "Au", "name": "AURORA", "config": "POLAR · 557.7 nm", "spectrumLabel": "EMISSION · 428–630 nm" },\n' +
      '  "seeds": { "background": "#0E1525", "foreground": "#D6E2F5", "primary": "#2DD4BF", "sidebar": "#10182B", "card": "#162238", "cardBorder": "#2DD4BF33", "cardBorderStrong": "#2DD4BF55" },\n' +
      '  "palette": { "brand": "#2DD4BF", "accent": "#38BDF8", "spectrum": ["#2DD4BF", "#38BDF8", "#818CF8", "#C084FC"] },\n' +
      '  "wallpaper": { "preset": "none", "bgEffect": "aurora", "chatEffect": "orbitals", "opacity": 0.92 },\n' +
      '  "particles": "auto"\n' +
      '}\n' +
      '```\n' +
      '说明：bgEffect / chatEffect 支持 none | orbitals | aurora | starfield | rain | sakura | bubbles | christmas；preset 可选 none | carbon | neon | helium | christmas。'
    );
  }

  function insertPromptIntoComposer(text) {
    const editor =
      document.querySelector('[data-testid="agent-input-box"]') ||
      document.querySelector('[data-testid="composer-editor"] [contenteditable="true"]') ||
      document.querySelector('[contenteditable="true"][role="textbox"]') ||
      document.querySelector('textarea');
    if (editor) {
      try {
        editor.focus();
        if (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT') {
          editor.value = text;
          editor.dispatchEvent(new Event('input', { bubbles: true }));
          return 'inserted';
        }
        if (document.execCommand && document.execCommand('insertText', false, text)) {
          return 'inserted';
        }
      } catch (_) {}
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
        return 'copied';
      }
    } catch (_) {}
    return 'failed';
  }

  function createProceduralBackdropRenderer(canvasEl) {
    let rafId = 0;
    let timerId = null;
    let running = false;
    let activeEffect = 'none';
    let activeTheme = null;
    let isChatScene = false;
    let opacityMul = 1;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let ctx = null;

    const seeds = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 41.77) % 100) / 100,
      r: 1.2 + ((i * 19) % 10) * 0.35,
      sp: 0.15 + ((i * 31) % 10) * 0.045,
      ph: i * 1.13,
    }));

    function syncSize() {
      if (!canvasEl || !canvasEl.parentElement) return;
      const rect = canvasEl.parentElement.getBoundingClientRect();
      const nw = Math.max(1, Math.round(rect.width || window.innerWidth));
      const nh = Math.max(1, Math.round(rect.height || window.innerHeight));
      const ndpr = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
      if (nw !== w || nh !== h || ndpr !== dpr || !ctx) {
        w = nw;
        h = nh;
        dpr = ndpr;
        canvasEl.width = Math.round(w * dpr);
        canvasEl.height = Math.round(h * dpr);
        ctx = canvasEl.getContext('2d');
      }
    }

    function drawFrame(ts) {
      if (!ctx || !activeTheme || activeEffect === 'none') return;
      syncSize();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const t = ts / 1000;
      const stops = (activeTheme.palette && activeTheme.palette.spectrumStops) || ['#5A8DEE', '#E2B767'];
      const intensity = (isChatScene ? 0.36 : 0.92) * opacityMul;
      ctx.save();
      ctx.globalAlpha = clamp(intensity, 0.08, 1);

      if (activeEffect === 'aurora') {
        for (let band = 0; band < 3; band++) {
          const col = stops[band % stops.length];
          const baseY = h * (0.18 + band * 0.16);
          const grad = ctx.createLinearGradient(0, baseY - 120, 0, baseY + 180);
          grad.addColorStop(0, colorToRgba(col, 0));
          grad.addColorStop(0.45, colorToRgba(col, isChatScene ? 0.16 : 0.28));
          grad.addColorStop(1, colorToRgba(col, 0));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, baseY + 180);
          for (let x = 0; x <= w; x += Math.max(24, Math.round(w / 24))) {
            const wave =
              Math.sin(x * 0.0032 + t * (0.42 + band * 0.14) + band * 1.9) * 44 +
              Math.cos(x * 0.006 - t * 0.25 + band) * 20;
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w, baseY + 180);
          ctx.closePath();
          ctx.fill();
        }
      } else if (activeEffect === 'orbitals') {
        const cx = w * 0.68;
        const cy = h * 0.38;
        const baseR = Math.min(w, h) * 0.34;
        const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, baseR * 0.9);
        rg.addColorStop(0, colorToRgba(stops[0], 0.24));
        rg.addColorStop(0.5, colorToRgba(stops[1 % stops.length], 0.08));
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);

        for (let k = 0; k < 3; k++) {
          const rx = baseR * (0.58 + k * 0.28);
          const ry = rx * (0.34 + k * 0.04);
          const rot = -0.35 + k * 0.45 + Math.sin(t * 0.18 + k) * 0.04;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.strokeStyle = colorToRgba(stops[k % stops.length], 0.36);
          ctx.lineWidth = k === 1 ? 1.4 : 1.0;
          if (k === 1) ctx.setLineDash([6, 10]);
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          const ang = t * (0.48 - k * 0.1) * (k % 2 === 0 ? 1 : -1) + k * 2.1;
          const ex = Math.cos(ang) * rx;
          const ey = Math.sin(ang) * ry;
          ctx.fillStyle = stops[k % stops.length];
          ctx.beginPath();
          ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (activeEffect === 'starfield') {
        for (let i = 0; i < seeds.length; i++) {
          const s = seeds[i];
          const py = ((s.y - t * s.sp * 0.04) % 1 + 1) % 1 * h;
          const px = s.x * w + Math.sin(t * 0.5 + s.ph) * 10;
          const blink = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.4 + s.ph), 3);
          const sz = s.r * (1.2 + blink * 1.4);
          ctx.globalAlpha = clamp(intensity * blink, 0.05, 1);
          ctx.fillStyle = stops[i % stops.length];
          ctx.beginPath();
          ctx.moveTo(px, py - sz);
          ctx.lineTo(px + sz * 0.28, py - sz * 0.28);
          ctx.lineTo(px + sz, py);
          ctx.lineTo(px + sz * 0.28, py + sz * 0.28);
          ctx.lineTo(px, py + sz);
          ctx.lineTo(px - sz * 0.28, py + sz * 0.28);
          ctx.lineTo(px - sz, py);
          ctx.lineTo(px - sz * 0.28, py - sz * 0.28);
          ctx.closePath();
          ctx.fill();
        }
      } else if (activeEffect === 'rain') {
        ctx.lineCap = 'round';
        for (let i = 0; i < seeds.length; i++) {
          const s = seeds[i];
          const py = ((s.y + t * s.sp * 0.55) % 1.15 - 0.1) * h;
          const px = ((s.x + t * s.sp * 0.08) % 1.1 - 0.05) * w;
          const len = 18 + s.r * 10;
          ctx.strokeStyle = colorToRgba(stops[i % stops.length], 0.42);
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + len * 0.16, py + len);
          ctx.stroke();
        }
      } else if (activeEffect === 'sakura') {
        for (let i = 0; i < 34; i++) {
          const s = seeds[i];
          const py = ((s.y + t * s.sp * 0.11) % 1.1 - 0.05) * h;
          const px = ((s.x + t * s.sp * 0.07) % 1.1 - 0.05) * w + Math.sin(t * 1.2 + s.ph) * 16;
          const pr = 3.2 + s.r * 1.4;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 0.9 + s.ph);
          ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 1.5 + s.ph)));
          ctx.fillStyle = colorToRgba(stops[i % stops.length], 0.65);
          ctx.beginPath();
          ctx.moveTo(0, -pr);
          ctx.bezierCurveTo(pr, -pr * 0.5, pr * 0.85, pr * 0.75, 0, pr);
          ctx.bezierCurveTo(-pr * 0.85, pr * 0.75, -pr, -pr * 0.5, 0, -pr);
          ctx.fill();
          ctx.restore();
        }
      } else if (activeEffect === 'bubbles') {
        for (let i = 0; i < 30; i++) {
          const s = seeds[i];
          const py = ((s.y - t * s.sp * 0.08) % 1.1 + 1.1) % 1.1 * h - 20;
          const px = s.x * w + Math.sin(t * 0.9 + s.ph) * 14;
          const br = 5 + s.r * 4.5;
          const col = stops[i % stops.length];
          ctx.fillStyle = colorToRgba(col, 0.14);
          ctx.strokeStyle = colorToRgba(col, 0.44);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(px, py, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(px - br * 0.32, py - br * 0.32, Math.max(1.2, br * 0.2), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (activeEffect === 'christmas') {
        const aurora = ctx.createRadialGradient(w * 0.55, h * 0.16, 10, w * 0.55, h * 0.26, Math.max(w, h) * 0.55);
        aurora.addColorStop(0, 'rgba(244,196,78,0.16)');
        aurora.addColorStop(0.42, 'rgba(45,138,94,0.14)');
        aurora.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aurora;
        ctx.fillRect(0, 0, w, h);

        // Top swaying festive fairy-light garland
        const lightColors = ['#F4C44E', '#E05258', '#3EB87B', '#FFF0B8'];
        const count = Math.max(8, Math.min(20, Math.round(w / 62)));
        ctx.strokeStyle = 'rgba(244,196,78,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= count; i++) {
          const lx = (i / count) * w;
          const sag = Math.sin((i / count) * Math.PI) * 18 + Math.sin(t * 0.8 + i * 0.7) * 2.2;
          const ly = 8 + sag;
          if (i === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
        ctx.stroke();

        for (let i = 1; i < count; i++) {
          const lx = (i / count) * w;
          const sag = Math.sin((i / count) * Math.PI) * 18 + Math.sin(t * 0.8 + i * 0.7) * 2.2;
          const ly = 11 + sag;
          const twinkle = 0.52 + 0.48 * Math.sin(t * 2.1 + i * 1.4);
          const col = lightColors[i % lightColors.length];
          const lg = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, 12);
          lg.addColorStop(0, colorToRgba(col, 0.75 * twinkle));
          lg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lx, ly, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Gentle falling snow & 4-point warm gold Bethlehem stars
        for (let i = 0; i < 40; i++) {
          const s = seeds[i];
          const py = ((s.y + t * s.sp * 0.085) % 1.08 - 0.04) * h;
          const px = s.x * w + Math.sin(t * 0.9 + s.ph) * 14;
          if (i % 7 === 0) {
            const blink = 0.45 + 0.55 * Math.sin(t * 2.2 + s.ph);
            const sz = 3.2 + s.r * 1.2;
            ctx.fillStyle = colorToRgba('#F4C44E', 0.78 * blink);
            ctx.beginPath();
            ctx.moveTo(px, py - sz);
            ctx.lineTo(px + sz * 0.28, py - sz * 0.28);
            ctx.lineTo(px + sz, py);
            ctx.lineTo(px + sz * 0.28, py + sz * 0.28);
            ctx.lineTo(px, py + sz);
            ctx.lineTo(px - sz * 0.28, py + sz * 0.28);
            ctx.lineTo(px - sz, py);
            ctx.lineTo(px - sz * 0.28, py - sz * 0.28);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255,250,240,0.68)';
            ctx.beginPath();
            ctx.arc(px, py, 1.0 + s.r * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    function schedule() {
      if (!running || document.hidden) return;
      if (timerId !== null || rafId !== 0) return;
      timerId = window.setTimeout(() => {
        timerId = null;
        if (!running || document.hidden) return;
        rafId = window.requestAnimationFrame((ts) => {
          rafId = 0;
          if (!isLayoutResizing()) drawFrame(ts);
          schedule();
        });
      }, 42);
    }

    function stop() {
      running = false;
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    const onVis = () => {
      if (document.hidden) {
        if (timerId !== null) {
          window.clearTimeout(timerId);
          timerId = null;
        }
      } else if (running) {
        schedule();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return {
      configure(themeObj, effectName, chatMode, opMul, reducedMotion) {
        activeTheme = themeObj;
        activeEffect = effectName || 'none';
        isChatScene = Boolean(chatMode);
        opacityMul = clamp(Number(opMul) || 1, 0.35, 1.0);
        if (!activeTheme || activeEffect === 'none') {
          stop();
          canvasEl.style.display = 'none';
          if (ctx) ctx.clearRect(0, 0, w, h);
          return;
        }
        canvasEl.style.display = 'block';
        syncSize();
        drawFrame(performance.now());
        if (reducedMotion) {
          stop();
        } else {
          running = true;
          schedule();
        }
      },
      resize() {
        syncSize();
        if (activeTheme && activeEffect !== 'none') drawFrame(performance.now());
      },
      destroy() {
        stop();
        document.removeEventListener('visibilitychange', onVis);
      },
    };
  }

  // ============================================================================
  // 5. Global Styles (Theme Tokens + Wallpaper Stage + HUD + Popover)
  // ============================================================================
  function injectStyles() {
    if (document.getElementById('agy-el-styles')) return;
    const css = [
      '/* === Gemini-chan Elements Backdrop Stage === */',
      '#agy-el-backdrop {',
      '  position: fixed;',
      '  inset: 0;',
      '  z-index: -1;',
      '  pointer-events: none;',
      '  overflow: hidden;',
      '  background-color: var(--agy-el-bg, #1B1C20);',
      '  transition: background-color 320ms ease;',
      '}',
      '#agy-el-backdrop[data-hidden="true"] {',
      '  display: none !important;',
      '}',
      '.agy-el-glow {',
      '  position: absolute;',
      '  inset: 0;',
      '  pointer-events: none;',
      '  background: radial-gradient(ellipse 72% 52% at 62% 18%, var(--agy-el-home-glow, transparent), transparent 74%);',
      '  transition: opacity 420ms ease;',
      '}',
      '.agy-el-layer {',
      '  position: absolute;',
      '  inset: 0;',
      '  pointer-events: none;',
      '  opacity: 0;',
      '  transition: opacity 460ms cubic-bezier(0.22, 1, 0.36, 1);',
      '  will-change: opacity;',
      '}',
      '.agy-el-layer img {',
      '  position: absolute;',
      '  top: 0;',
      '  left: 0;',
      '  width: 100%;',
      '  height: 100%;',
      '  max-width: none !important;',
      '  max-height: none !important;',
      '  object-fit: cover;',
      '  object-position: center top;',
      '  display: block;',
      '  user-select: none;',
      '  -webkit-user-drag: none;',
      '}',
      '/* Narrow portrait framing: keep Gemini-chan & catalyst centered on iPhone screens with zero right-edge gap */',
      '#agy-el-backdrop[data-portrait="true"] .agy-el-layer-home img {',
      '  width: max(100%, calc(100dvh * 1.3334));',
      '  min-width: 100%;',
      '  max-width: none !important;',
      '  max-height: none !important;',
      '  height: 100%;',
      '  left: 50%;',
      '  transform: translateX(-65%);',
      '}',
      '.agy-el-layer-chatcol {',
      '  position: absolute;',
      '  top: 0;',
      '  bottom: 0;',
      '  left: 50%;',
      '  transform: translateX(-50%);',
      '  width: min(920px, 100%);',
      '  pointer-events: none;',
      '  opacity: 0;',
      '  transition: opacity 460ms cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '.agy-el-layer-chatcol img {',
      '  width: 100%;',
      '  height: 100%;',
      '  max-width: none !important;',
      '  max-height: none !important;',
      '  object-fit: cover;',
      '  object-position: center top;',
      '  display: block;',
      '}',
      '.agy-el-scrim {',
      '  position: absolute;',
      '  inset: 0;',
      '  pointer-events: none;',
      '  opacity: 0;',
      '  background: var(--agy-el-read-scrim, transparent);',
      '  transition: opacity 360ms ease;',
      '}',
      '#agy-el-backdrop[data-reading="true"] .agy-el-scrim {',
      '  opacity: 1;',
      '}',
      '.agy-el-solar-card {',
      '  margin: 4px 0 8px;',
      '  padding: 9px 10px;',
      '  border-radius: 12px;',
      '  border: 1px solid var(--agy-pop-hairline, rgba(148, 163, 184, 0.2));',
      '  background: var(--agy-pop-surface, rgba(148, 163, 184, 0.08));',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 7px;',
      '}',
      '.agy-el-solar-top {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 6px;',
      '}',
      '.agy-el-solar-meta {',
      '  font-size: 11px;',
      '  color: var(--agy-pop-muted, inherit);',
      '  font-variant-numeric: tabular-nums;',
      '  line-height: 1.35;',
      '}',

      '/* === Mobile Portrait Periodic Table Micro-HUD (placed safely below top app navbar) === */',
      '#agy-el-mobile-hud {',
      '  position: fixed;',
      '  top: calc(64px + env(safe-area-inset-top, 0px));',
      '  left: 14px;',
      '  z-index: 2;',
      '  pointer-events: none;',
      '  display: none;',
      '  align-items: center;',
      '  gap: 10px;',
      '  padding: 6px 9px;',
      '  border-radius: 10px;',
      '  background: var(--agy-el-card-glass);',
      '  border: 1px solid var(--agy-el-card-border-strong);',
      '  backdrop-filter: blur(12px);',
      '  -webkit-backdrop-filter: blur(12px);',
      '  color: var(--agy-el-fg);',
      '  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;',
      '  opacity: 0;',
      '  transition: opacity 360ms ease;',
      '}',
      '#agy-el-mobile-hud[data-show="true"] {',
      '  display: flex;',
      '  opacity: 0.9;',
      '}',
      '.agy-el-hud-tile {',
      '  width: 38px;',
      '  height: 42px;',
      '  border-radius: 6px;',
      '  border: 1px solid var(--agy-el-card-border-strong);',
      '  display: flex;',
      '  flex-direction: column;',
      '  align-items: center;',
      '  justify-content: center;',
      '  line-height: 1.05;',
      '  position: relative;',
      '  background: rgba(0, 0, 0, 0.14);',
      '}',
      ':root[data-agy-element-mode="light"] .agy-el-hud-tile {',
      '  background: rgba(255, 255, 255, 0.36);',
      '}',
      '.agy-el-hud-num {',
      '  position: absolute;',
      '  top: 2px;',
      '  left: 4px;',
      '  font-size: 8px;',
      '  opacity: 0.72;',
      '}',
      '.agy-el-hud-sym {',
      '  font-size: 16px;',
      '  font-weight: 700;',
      '  margin-top: 4px;',
      '}',
      '.agy-el-hud-mass {',
      '  font-size: 7.5px;',
      '  opacity: 0.65;',
      '}',
      '.agy-el-hud-meta {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 3px;',
      '  min-width: 112px;',
      '}',
      '.agy-el-hud-cfg {',
      '  font-size: 9px;',
      '  letter-spacing: 0.4px;',
      '  opacity: 0.85;',
      '}',
      '.agy-el-hud-spec {',
      '  height: 4px;',
      '  border-radius: 999px;',
      '  background: var(--agy-el-spectrum);',
      '  opacity: 0.9;',
      '}',
      '.agy-el-hud-sub {',
      '  font-size: 7.5px;',
      '  letter-spacing: 0.6px;',
      '  opacity: 0.62;',
      '}',

      '/* === Host UI Surface Harmonization (safe non-destructive scoping; never overrides host CSS vars or body child positioning) === */',
      ':root[data-agy-element-ui="1"] {',
      '  background-color: var(--agy-el-bg) !important;',
      '}',
      ':root[data-agy-element-ui="1"] body {',
      '  background-color: transparent !important;',
      '  color: var(--agy-el-fg);',
      '  isolation: isolate;',
      '}',
      ':root[data-agy-element-ui="1"][data-agy-element-mode="dark"] [data-testid="turn-cards-container"],',
      ':root[data-agy-element-ui="1"][data-agy-element-mode="dark"] [data-testid="agent-response"] {',
      '  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.48);',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-transparent="1"],',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="canvas"],',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="page-header"],',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="modal-backdrop"],',
      ':root[data-agy-element-ui="1"] main,',
      ':root[data-agy-element-ui="1"] [data-testid="conversation-view"],',
      ':root[data-agy-element-ui="1"] [data-testid="session-chat-view"],',
      ':root[data-agy-element-ui="1"] [data-testid="turn-cards-container"],',
      ':root[data-agy-element-ui="1"] [data-testid="autoscroll-viewport"],',
      ':root[data-agy-element-ui="1"] [data-ag-autoscroll="true"] {',
      '  background-color: transparent !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="page-header"],',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="modal-backdrop"] {',
      '  background-image: none !important;',
      '  border-color: transparent !important;',
      '  box-shadow: none !important;',
      '  backdrop-filter: none !important;',
      '  -webkit-backdrop-filter: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="fade"] {',
      '  background-image: none !important;',
      '  background-color: transparent !important;',
      '  box-shadow: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="toolbar"] {',
      '  background-color: var(--agy-el-toolbar-glass, var(--agy-el-sidebar-glass)) !important;',
      '  border-color: var(--agy-el-border) !important;',
      '  color: var(--agy-el-fg) !important;',
      '  backdrop-filter: blur(16px);',
      '  -webkit-backdrop-filter: blur(16px);',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="toolbar-item"] {',
      '  background-color: transparent !important;',
      '  border-color: transparent !important;',
      '  box-shadow: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="sidebar"] {',
      '  background-color: var(--agy-el-sidebar-glass) !important;',
      '  background-image: none !important;',
      '  border-color: var(--agy-el-border) !important;',
      '  color: var(--agy-el-fg);',
      '  backdrop-filter: blur(6px) saturate(1.16);',
      '  -webkit-backdrop-filter: blur(6px) saturate(1.16);',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="sidebar"] [data-agy-el-surface="sidebar"],',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="sidebar-inner"] {',
      '  background-color: transparent !important;',
      '  background-image: none !important;',
      '  backdrop-filter: none !important;',
      '  -webkit-backdrop-filter: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="active-pill"] {',
      '  background-color: color-mix(in srgb, var(--agy-el-brand) 20%, var(--agy-el-row-glass)) !important;',
      '  border-color: var(--agy-el-card-border-strong) !important;',
      '  color: var(--agy-el-fg) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="row-glass"] {',
      '  background-color: var(--agy-el-row-glass) !important;',
      '  border-color: var(--agy-el-border) !important;',
      '}',
      ':root[data-agy-resizing="1"] [data-agy-el-surface],',
      ':root[data-agy-resizing="1"] [data-agy-el-composer="1"],',
      ':root[data-agy-resizing="1"] [data-agy-el-media] {',
      '  backdrop-filter: none !important;',
      '  -webkit-backdrop-filter: none !important;',
      '  transition: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-media="embed-adapted"],',
      ':root[data-agy-element-ui="1"] [data-agy-el-media="embed-glass"] {',
      '  background-color: var(--agy-el-card-glass) !important;',
      '  border: 1px solid var(--agy-el-card-border-strong) !important;',
      '  border-radius: 14px !important;',
      '  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22) !important;',
      '  overflow: hidden;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-media="embed-light-plate"] {',
      '  background-color: rgba(244, 247, 253, 0.92) !important;',
      '  border: 1px solid var(--agy-el-card-border-strong) !important;',
      '  border-radius: 14px !important;',
      '  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.28) !important;',
      '  color-scheme: light;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-media="embed-dark-plate"] {',
      '  background-color: rgba(18, 22, 34, 0.90) !important;',
      '  border: 1px solid var(--agy-el-card-border-strong) !important;',
      '  border-radius: 14px !important;',
      '  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24) !important;',
      '  color-scheme: dark;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-media="light-plate"] {',
      '  background-color: rgba(246, 248, 253, 0.94) !important;',
      '  border: 1px solid var(--agy-el-card-border-strong) !important;',
      '  border-radius: 12px !important;',
      '  padding: 8px !important;',
      '  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-media="transparent-safe-plate"] {',
      '  background-color: rgba(246, 248, 253, 0.94) !important;',
      '  border-radius: 10px !important;',
      '  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-media="dark-plate"] {',
      '  background-color: rgba(18, 22, 34, 0.90) !important;',
      '  border: 1px solid var(--agy-el-card-border-strong) !important;',
      '  border-radius: 12px !important;',
      '  padding: 8px !important;',
      '}',
      ':root[data-agy-element-ui="1"][data-agy-element-mode="dark"] audio,',
      ':root[data-agy-element-ui="1"][data-agy-element-mode="dark"] video {',
      '  color-scheme: dark;',
      '  border-radius: 12px;',
      '}',
      ':root[data-agy-element-ui="1"][data-agy-element-mode="light"] audio,',
      ':root[data-agy-element-ui="1"][data-agy-element-mode="light"] video {',
      '  color-scheme: light;',
      '  border-radius: 12px;',
      '}',
      ':root[data-agy-element-ui="1"] [data-testid="agent-response"] table,',
      ':root[data-agy-element-ui="1"] [data-testid="turn-cards-container"] table {',
      '  border-color: var(--agy-el-border-strong) !important;',
      '  background-color: var(--agy-el-row-glass) !important;',
      '  border-radius: 10px;',
      '  overflow: hidden;',
      '}',
      ':root[data-agy-element-ui="1"] [data-testid="agent-response"] th,',
      ':root[data-agy-element-ui="1"] [data-testid="agent-response"] td,',
      ':root[data-agy-element-ui="1"] [data-testid="turn-cards-container"] th,',
      ':root[data-agy-element-ui="1"] [data-testid="turn-cards-container"] td {',
      '  border-color: var(--agy-el-border) !important;',
      '  color: var(--agy-el-fg) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-testid="agent-response"] blockquote,',
      ':root[data-agy-element-ui="1"] [data-testid="turn-cards-container"] blockquote {',
      '  border-left-color: var(--agy-el-brand) !important;',
      '  background-color: var(--agy-el-row-glass) !important;',
      '  color: var(--agy-el-fg) !important;',
      '  border-radius: 0 8px 8px 0;',
      '}',
      ':root[data-agy-antifold="1"] [data-testid="turn-cards-container"] > *,',
      ':root[data-agy-antifold="1"] [data-testid="autoscroll-viewport"] [data-testid*="turn"],',
      ':root[data-agy-antifold="1"] [data-testid="autoscroll-viewport"] [data-testid="agent-response"],',
      ':root[data-agy-antifold="1"] [data-testid="autoscroll-viewport"] [data-testid="user-message"] {',
      '  content-visibility: visible !important;',
      '}',
      ':root[data-agy-antifold="1"] [data-testid="autoscroll-viewport"],',
      ':root[data-agy-antifold="1"] [data-ag-autoscroll="true"] {',
      '  overflow-anchor: auto !important;',
      '}',
      ':root[data-agy-antifold="1"] [data-testid="load-older-messages-button"],',
      ':root[data-agy-antifold="1"] [data-testid="session-chat-load-older"] {',
      '  overflow-anchor: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="card"] {',
      '  background-color: var(--agy-el-card-strong-glass) !important;',
      '  border-color: var(--agy-el-card-border) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="dialog-card"] {',
      '  background-color: var(--agy-el-dialog-glass, var(--agy-el-card-glass)) !important;',
      '  border-color: var(--agy-el-card-border-strong) !important;',
      '  color: var(--agy-el-fg);',
      '  backdrop-filter: blur(18px) saturate(1.12);',
      '  -webkit-backdrop-filter: blur(18px) saturate(1.12);',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-surface="popover"],',
      ':root[data-agy-element-ui="1"] [role="menu"]:not(.agy-el-popover),',
      ':root[data-agy-element-ui="1"] [role="listbox"]:not(.agy-el-popover),',
      ':root[data-agy-element-ui="1"] [data-radix-menu-content],',
      ':root[data-agy-element-ui="1"] [data-radix-dialog-content],',
      ':root[data-agy-element-ui="1"] [data-radix-popper-content-wrapper] > [role],',
      ':root[data-agy-element-ui="1"] [data-radix-popper-content-wrapper] > div,',
      ':root[data-agy-element-ui="1"] [data-vaul-drawer],',
      ':root[data-agy-element-ui="1"] [vaul-drawer],',
      ':root[data-agy-element-ui="1"] [data-slot="popover-content"],',
      ':root[data-agy-element-ui="1"] [data-slot="dropdown-menu-content"],',
      ':root[data-agy-element-ui="1"] [data-slot="select-content"],',
      ':root[data-agy-element-ui="1"] [data-slot="drawer-content"],',
      ':root[data-agy-element-ui="1"] [data-slot="sheet-content"],',
      ':root[data-agy-element-ui="1"] .cdk-overlay-pane > * {',
      '  background-color: var(--agy-el-popover-bg) !important;',
      '  border-color: var(--agy-el-card-border-strong) !important;',
      '  color: var(--agy-el-fg) !important;',
      '  backdrop-filter: blur(18px) saturate(1.15);',
      '  -webkit-backdrop-filter: blur(18px) saturate(1.15);',
      '}',
      '#agy-beta-badge {',
      '  position: fixed;',
      '  top: calc(env(safe-area-inset-top, 0px) + 12px);',
      '  right: calc(env(safe-area-inset-right, 0px) + 114px);',
      '  z-index: 2147482950;',
      '  pointer-events: none;',
      '  user-select: none;',
      '  -webkit-user-select: none;',
      '  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, monospace;',
      '  font-size: 9.5px;',
      '  font-weight: 600;',
      '  letter-spacing: 0.25px;',
      '  line-height: 1.25;',
      '  padding: 2px 6px;',
      '  border-radius: 999px;',
      '  color: var(--agy-el-fg, #e2e8f0);',
      '  background: var(--agy-el-card-glass, rgba(20, 24, 34, 0.72));',
      '  border: 1px solid var(--agy-el-card-border-strong, rgba(148, 163, 184, 0.35));',
      '  backdrop-filter: blur(8px);',
      '  -webkit-backdrop-filter: blur(8px);',
      '  opacity: 0.78;',
      '}',
      '@media (max-width: 600px) {',
      '  #agy-beta-badge {',
      '    top: calc(env(safe-area-inset-top, 0px) + 2px);',
      '    right: 6px;',
      '    font-size: 8.5px;',
      '    padding: 1px 5px;',
      '  }',
      '}',
      ':root[data-agy-element-ui="1"] [role="menuitem"],',
      ':root[data-agy-element-ui="1"] [role="option"] {',
      '  color: var(--agy-el-fg) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [role="menuitem"]:hover,',
      ':root[data-agy-element-ui="1"] [role="menuitem"][data-highlighted],',
      ':root[data-agy-element-ui="1"] [role="option"]:hover,',
      ':root[data-agy-element-ui="1"] [role="option"][data-highlighted],',
      ':root[data-agy-element-ui="1"] [role="option"][aria-selected="true"] {',
      '  background-color: color-mix(in srgb, var(--agy-el-brand) 20%, transparent) !important;',
      '  color: var(--agy-el-fg) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-accent="spinner-svg"],',
      ':root[data-agy-element-ui="1"] [data-testid*="spinner"],',
      ':root[data-agy-element-ui="1"] [data-testid*="loading"],',
      ':root[data-agy-element-ui="1"] [data-testid*="status-task-running"],',
      ':root[data-agy-element-ui="1"] [class*="animate-spin"] {',
      '  color: var(--agy-el-brand) !important;',
      '  filter: drop-shadow(0 0 2px color-mix(in srgb, var(--agy-el-brand) 42%, transparent));',
      '}',
      ':root[data-agy-element-ui="1"] svg[data-agy-el-accent="spinner-svg"] circle:not([fill="none"]),',
      ':root[data-agy-element-ui="1"] svg[data-agy-el-accent="spinner-svg"] rect:not([fill="none"]),',
      ':root[data-agy-element-ui="1"] svg[data-agy-el-accent="spinner-svg"] path:not([fill="none"]) {',
      '  fill: var(--agy-el-brand) !important;',
      '}',
      ':root[data-agy-element-ui="1"] svg[data-agy-el-accent="spinner-svg"] [stroke]:not([stroke="none"]) {',
      '  stroke: var(--agy-el-brand) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-accent="spinner-dot"] {',
      '  background-color: var(--agy-el-brand) !important;',
      '  box-shadow: 0 0 4px color-mix(in srgb, var(--agy-el-brand) 55%, transparent);',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-ink="primary"] {',
      '  color: var(--agy-el-fg) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-ink="muted"] {',
      '  color: var(--agy-el-muted, var(--agy-el-fg)) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-ink="link"] {',
      '  color: var(--agy-el-link) !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-agy-el-border="1"] {',
      '  border-color: var(--agy-el-border) !important;',
      '}',
      ':root[data-agy-element-ui="1"] input::placeholder,',
      ':root[data-agy-element-ui="1"] textarea::placeholder {',
      '  color: var(--agy-el-muted, var(--agy-el-fg)) !important;',
      '  opacity: 0.78;',
      '}',
      ':root[data-agy-element-ui="1"] .surface-composer,',
      ':root[data-agy-element-ui="1"] #antigravity\\.agentSidePanelInputBox {',
      '  background-color: var(--agy-el-card-strong-glass) !important;',
      '  border-color: var(--agy-el-card-border-strong) !important;',
      '  color: var(--agy-el-fg) !important;',
      '  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14), inset 0 1px 0 var(--agy-el-border) !important;',
      '  outline: none !important;',
      '  backdrop-filter: blur(16px);',
      '  -webkit-backdrop-filter: blur(16px);',
      '}',
      ':root[data-agy-element-ui="1"] .surface-composer-card {',
      '  background-color: var(--agy-el-card-strong-glass) !important;',
      '  border-color: var(--agy-el-card-border) !important;',
      '  box-shadow: none !important;',
      '  color: var(--agy-el-fg) !important;',
      '}',
      ':root[data-agy-element-ui="1"] .surface-composer .surface-composer-card,',
      ':root[data-agy-element-ui="1"] #antigravity\\.agentSidePanelInputBox .surface-composer-card {',
      '  background-color: transparent !important;',
      '  border-color: transparent !important;',
      '  box-shadow: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-testid="user-message-bubble"] {',
      '  background-color: var(--agy-el-card-strong-glass) !important;',
      '  border: 1px solid var(--agy-el-card-border) !important;',
      '  color: var(--agy-el-fg) !important;',
      '  backdrop-filter: blur(12px);',
      '  -webkit-backdrop-filter: blur(12px);',
      '}',
      ':root[data-agy-element-ui="1"] pre {',
      '  background-color: var(--agy-el-code-glass) !important;',
      '  border: 1px solid var(--agy-el-border-strong) !important;',
      '  color: var(--agy-el-fg);',
      '  border-radius: 12px !important;',
      '  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.16), inset 0 1px 0 var(--agy-el-border) !important;',
      '  backdrop-filter: blur(12px);',
      '  -webkit-backdrop-filter: blur(12px);',
      '  overflow-x: auto;',
      '  -webkit-overflow-scrolling: touch;',
      '  overscroll-behavior-x: contain;',
      '  touch-action: pan-x pan-y;',
      '}',
      ':root[data-agy-element-ui="1"] :not(pre) > code {',
      '  background-color: var(--agy-el-code-pill-bg, var(--agy-el-code-glass)) !important;',
      '  color: var(--agy-el-code-ink, var(--agy-el-fg)) !important;',
      '  border: 1px solid var(--agy-el-border-strong) !important;',
      '  border-radius: 5px;',
      '  padding: 0.1em 0.35em;',
      '  text-shadow: none !important;',
      '}',
      ':root[data-agy-element-ui="1"] :not(pre) > code a,',
      ':root[data-agy-element-ui="1"] :not(pre) > code span {',
      '  color: inherit !important;',
      '}',
      ':root[data-agy-element-ui="1"] [data-testid="turn-cards-container"] a:not([role="button"]),',
      ':root[data-agy-element-ui="1"] [data-testid="agent-response"] a:not([role="button"]) {',
      '  color: var(--agy-el-link) !important;',
      '}',
      ':root[data-agy-element-ui="1"] * {',
      '  scrollbar-width: thin;',
      '  scrollbar-color: var(--agy-el-card-border-strong) transparent;',
      '}',
      ':root[data-agy-element-ui="1"] ::-webkit-scrollbar {',
      '  width: 6px;',
      '  height: 6px;',
      '}',
      ':root[data-agy-element-ui="1"] ::-webkit-scrollbar-track {',
      '  background: transparent;',
      '}',
      ':root[data-agy-element-ui="1"] ::-webkit-scrollbar-thumb {',
      '  background: var(--agy-el-card-border-strong);',
      '  border-radius: 999px;',
      '}',
      ':root[data-agy-element-ui="1"] ::-webkit-scrollbar-thumb:hover {',
      '  background: var(--agy-el-brand);',
      '}',
      ':root[data-agy-element-ui="1"] ::selection {',
      '  background: color-mix(in srgb, var(--agy-el-brand) 34%, transparent);',
      '}',
      ':root[data-agy-element-ui="1"] main,',
      ':root[data-agy-element-ui="1"] .surface-composer,',
      ':root[data-agy-element-ui="1"] .surface-composer-card,',
      ':root[data-agy-element-ui="1"] [data-testid="user-message-bubble"],',
      ':root[data-agy-element-ui="1"] [data-testid="agent-response"],',
      ':root[data-agy-element-ui="1"] [data-testid="planner-response-text"] {',
      '  color: var(--agy-el-fg);',
      '}',
      '/* Synced Context Usage Ring Accent */',
      ':root[data-agy-element-ctx="1"] [data-testid="context-usage-indicator"] svg circle:last-of-type {',
      '  stroke: var(--agy-el-brand) !important;',
      '  transition: stroke 260ms ease;',
      '}',

      '/* === Floating Element Trigger Pill === */',
      '#agy-el-fab {',
      '  position: fixed;',
      '  right: calc(14px + env(safe-area-inset-right, 0px));',
      '  bottom: calc(14px + env(safe-area-inset-bottom, 0px));',
      '  z-index: 2147482900;',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  padding: 5px 10px 5px 8px;',
      '  border-radius: 999px;',
      '  border: 1px solid var(--agy-el-card-border-strong, rgba(148, 163, 184, 0.35));',
      '  background: var(--agy-el-popover-bg, rgba(24, 26, 34, 0.88));',
      '  color: var(--agy-el-fg, #e5e7eb);',
      '  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  letter-spacing: 0.4px;',
      '  cursor: pointer;',
      '  opacity: 0.72;',
      '  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28);',
      '  backdrop-filter: blur(14px);',
      '  -webkit-backdrop-filter: blur(14px);',
      '  transition: opacity 160ms ease, transform 160ms ease, border-color 220ms ease;',
      '  -webkit-tap-highlight-color: transparent;',
      '}',
      '#agy-el-fab:hover, #agy-el-fab[data-open="true"] {',
      '  opacity: 1;',
      '  transform: translateY(-1px);',
      '}',
      '.agy-el-fab-dot {',
      '  width: 9px;',
      '  height: 9px;',
      '  border-radius: 50%;',
      '  background: var(--agy-el-spectrum, linear-gradient(135deg, #5a8dee, #e2b767));',
      '  box-shadow: 0 0 8px var(--agy-el-brand, #e2b767);',
      '  flex-shrink: 0;',
      '}',

      '/* === Optional Synced Mini Pet Floating Card === */',
      '#agy-el-minipet {',
      '  position: fixed;',
      '  right: calc(14px + env(safe-area-inset-right, 0px));',
      '  bottom: calc(52px + env(safe-area-inset-bottom, 0px));',
      '  z-index: 2147482890;',
      '  width: 158px;',
      '  border-radius: 14px;',
      '  padding: 9px 10px;',
      '  background: var(--agy-el-popover-bg, rgba(24, 26, 35, 0.92));',
      '  border: 1px solid var(--agy-el-card-border-strong, rgba(226, 192, 125, 0.35));',
      '  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.32);',
      '  backdrop-filter: blur(16px);',
      '  -webkit-backdrop-filter: blur(16px);',
      '  color: var(--agy-el-fg, #e5e7eb);',
      '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;',
      '  display: none;',
      '  flex-direction: column;',
      '  gap: 6px;',
      '  user-select: none;',
      '  -webkit-user-select: none;',
      '}',
      '#agy-el-minipet[data-show="true"] { display: flex; }',
      '.agy-el-pet-stage {',
      '  height: 82px;',
      '  border-radius: 10px;',
      '  border: 1px solid var(--agy-el-card-border, rgba(255,255,255,0.1));',
      '  background: radial-gradient(circle at 50% 62%, var(--agy-el-home-glow, rgba(226,192,125,0.14)), transparent 75%);',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  position: relative;',
      '  overflow: hidden;',
      '  cursor: pointer;',
      '}',
      '.agy-el-pet-sprite {',
      '  width: 68px;',
      '  height: 68px;',
      '  background-repeat: no-repeat;',
      '  background-size: 408px 68px;',
      '  background-position: 0 0;',
      '  animation: agy-el-pet-float 3.2s ease-in-out infinite;',
      '  filter: drop-shadow(0 4px 10px rgba(0,0,0,0.28));',
      '}',
      '@keyframes agy-el-pet-float {',
      '  0%, 100% { transform: translateY(0px); }',
      '  50% { transform: translateY(-4px); }',
      '}',
      '.agy-el-pet-status {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  font-size: 10.5px;',
      '  color: var(--agy-el-muted, #9aa0b4);',
      '}',
      '.agy-el-pet-bar {',
      '  height: 4px;',
      '  border-radius: 999px;',
      '  background: rgba(148, 163, 184, 0.22);',
      '  overflow: hidden;',
      '}',
      '.agy-el-pet-bar-fill {',
      '  height: 100%;',
      '  border-radius: 999px;',
      '  background: var(--agy-el-spectrum);',
      '  transition: width 260ms ease;',
      '}',

      '/* === Theme Switcher Popover (Unslopped Craft UI) === */',
      '.agy-el-popover {',
      '  --agy-pop-surface: rgba(255, 255, 255, 0.045);',
      '  --agy-pop-track: rgba(0, 0, 0, 0.24);',
      '  --agy-pop-elevated: rgba(255, 255, 255, 0.11);',
      '  --agy-pop-elevated-border: rgba(255, 255, 255, 0.16);',
      '  --agy-pop-elevated-shadow: 0 2px 6px rgba(0, 0, 0, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.08);',
      '  --agy-pop-hairline: rgba(148, 163, 184, 0.16);',
      '  --agy-pop-muted: rgba(226, 232, 240, 0.62);',
      '  --agy-pop-dot-off: rgba(148, 163, 184, 0.22);',
      '  --agy-pop-accent: var(--agy-el-brand, #e2b767);',
      '  position: fixed;',
      '  right: calc(14px + env(safe-area-inset-right, 0px));',
      '  bottom: calc(52px + env(safe-area-inset-bottom, 0px));',
      '  z-index: 2147483050;',
      '  width: 306px;',
      '  max-width: calc(100vw - 24px);',
      '  max-height: 78vh;',
      '  overflow-y: auto;',
      '  -webkit-overflow-scrolling: touch;',
      '  border-radius: 16px;',
      '  padding: 13px 14px 14px;',
      '  background: var(--agy-el-popover-bg, rgba(20, 22, 28, 0.94));',
      '  border: 1px solid var(--agy-el-card-border-strong, rgba(148, 163, 184, 0.24));',
      '  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08);',
      '  backdrop-filter: blur(22px);',
      '  -webkit-backdrop-filter: blur(22px);',
      '  color: var(--agy-el-fg, #e5e7eb);',
      '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Google Sans Text", system-ui, sans-serif;',
      '  font-size: 12.5px;',
      '  line-height: 1.4;',
      '  letter-spacing: -0.005em;',
      '  user-select: none;',
      '  -webkit-user-select: none;',
      '}',
      ':root[data-agy-element-mode="light"] .agy-el-popover {',
      '  --agy-pop-surface: rgba(15, 23, 42, 0.028);',
      '  --agy-pop-track: rgba(15, 23, 42, 0.055);',
      '  --agy-pop-elevated: #ffffff;',
      '  --agy-pop-elevated-border: rgba(15, 23, 42, 0.11);',
      '  --agy-pop-elevated-shadow: 0 1px 3px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04);',
      '  --agy-pop-hairline: rgba(15, 23, 42, 0.09);',
      '  --agy-pop-muted: rgba(51, 65, 85, 0.68);',
      '  --agy-pop-dot-off: rgba(15, 23, 42, 0.12);',
      '  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.9);',
      '}',
      '.agy-el-popover[data-sheet="true"] {',
      '  left: 10px;',
      '  right: 10px;',
      '  bottom: calc(12px + env(safe-area-inset-bottom, 0px));',
      '  width: auto;',
      '  max-width: none;',
      '  border-radius: 20px;',
      '  padding: 15px 16px;',
      '}',
      '.agy-el-pop-hd {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  margin-bottom: 10px;',
      '}',
      '.agy-el-brand {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 7px;',
      '  min-width: 0;',
      '}',
      '.agy-el-brand-mark {',
      '  width: 22px;',
      '  height: 22px;',
      '  border-radius: 7px;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  background: var(--agy-pop-elevated);',
      '  border: 1px solid var(--agy-pop-elevated-border);',
      '  box-shadow: var(--agy-pop-elevated-shadow);',
      '  color: var(--agy-pop-accent);',
      '  flex-shrink: 0;',
      '}',
      '.agy-el-brand-title {',
      '  font-weight: 650;',
      '  font-size: 13px;',
      '  letter-spacing: -0.015em;',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '}',
      '.agy-el-icon-btn {',
      '  height: 26px;',
      '  min-width: 26px;',
      '  padding: 0 7px;',
      '  border-radius: 8px;',
      '  border: 1px solid var(--agy-pop-hairline);',
      '  background: var(--agy-pop-surface);',
      '  color: inherit;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  cursor: pointer;',
      '  transition: background-color 140ms ease, border-color 140ms ease, transform 120ms ease;',
      '}',
      '.agy-el-icon-btn:hover {',
      '  background: var(--agy-pop-elevated);',
      '  border-color: var(--agy-pop-elevated-border);',
      '}',
      '.agy-el-icon-btn:active { transform: scale(0.95); }',
      '.agy-el-tabs {',
      '  display: grid;',
      '  grid-template-columns: repeat(2, 1fr);',
      '  gap: 3px;',
      '  margin: 0 0 10px;',
      '  padding: 3px;',
      '  border-radius: 11px;',
      '  background: var(--agy-pop-track);',
      '  border: 1px solid var(--agy-pop-hairline);',
      '}',
      '.agy-el-tab {',
      '  padding: 5.5px 6px;',
      '  border-radius: 8px;',
      '  border: 1px solid transparent;',
      '  background: transparent;',
      '  color: var(--agy-pop-muted);',
      '  font-size: 11.5px;',
      '  font-weight: 550;',
      '  cursor: pointer;',
      '  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;',
      '}',
      '.agy-el-tab[data-active="true"] {',
      '  color: inherit;',
      '  font-weight: 650;',
      '  border-color: var(--agy-pop-elevated-border);',
      '  background: var(--agy-pop-elevated);',
      '  box-shadow: var(--agy-pop-elevated-shadow);',
      '}',
      '.agy-el-sec-hd {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  margin: 10px 2px 5px;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  color: var(--agy-pop-muted);',
      '}',
      '.agy-el-sec-count {',
      '  font-variant-numeric: tabular-nums;',
      '  font-size: 10.5px;',
      '  font-weight: 600;',
      '  padding: 1px 6px;',
      '  border-radius: 6px;',
      '  background: var(--agy-pop-surface);',
      '  border: 1px solid var(--agy-pop-hairline);',
      '  color: var(--agy-pop-muted);',
      '}',
      '.agy-el-card-group {',
      '  border-radius: 12px;',
      '  border: 1px solid var(--agy-pop-hairline);',
      '  background: var(--agy-pop-surface);',
      '  padding: 2px 10px;',
      '  margin: 6px 0 8px;',
      '}',
      '.agy-el-card-group .agy-el-row + .agy-el-row {',
      '  border-top: 1px solid var(--agy-pop-hairline);',
      '}',
      '.agy-el-grid {',
      '  display: grid;',
      '  grid-template-columns: repeat(2, 1fr);',
      '  gap: 6px;',
      '  margin-bottom: 8px;',
      '}',
      '.agy-el-tile-btn {',
      '  display: flex;',
      '  flex-direction: column;',
      '  align-items: flex-start;',
      '  padding: 8px 9px 7px;',
      '  border-radius: 11px;',
      '  border: 1px solid var(--agy-pop-hairline);',
      '  background: var(--agy-pop-surface);',
      '  color: inherit;',
      '  cursor: pointer;',
      '  text-align: left;',
      '  transition: transform 120ms ease, border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease;',
      '  position: relative;',
      '  overflow: hidden;',
      '}',
      '.agy-el-tile-btn[data-active="true"] {',
      '  border-color: var(--tile-accent, #e2b767);',
      '  background: var(--agy-pop-elevated);',
      '  box-shadow: 0 0 0 1px color-mix(in srgb, var(--tile-accent, #e2b767) 45%, transparent), var(--agy-pop-elevated-shadow);',
      '}',
      '.agy-el-tile-btn:active { transform: scale(0.97); }',
      '.agy-el-tile-num { font-family: ui-monospace, monospace; font-size: 9.5px; color: var(--agy-pop-muted); font-variant-numeric: tabular-nums; }',
      '.agy-el-tile-sym { font-family: ui-monospace, monospace; font-size: 18px; font-weight: 700; line-height: 1.1; margin: 2px 0; }',
      '.agy-el-tile-name { font-size: 10.5px; font-weight: 550; opacity: 0.9; }',
      '.agy-el-tile-bar { width: 100%; height: 3px; border-radius: 99px; margin-top: 6px; }',
      '.agy-el-hero-card {',
      '  padding: 11px 12px 10px;',
      '  border-radius: 13px;',
      '  background: var(--agy-pop-surface);',
      '  border: 1px solid var(--agy-pop-hairline);',
      '  margin: 2px 0 10px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 8px;',
      '}',
      '.agy-el-hero-top {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '}',
      '.agy-el-hero-title {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  font-size: 11.5px;',
      '  font-weight: 600;',
      '  color: var(--agy-pop-muted);',
      '}',
      '.agy-el-soft-pill {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 3px;',
      '  padding: 2px 7px;',
      '  border-radius: 999px;',
      '  font-size: 10.5px;',
      '  font-weight: 650;',
      '  font-variant-numeric: tabular-nums;',
      '  background: color-mix(in srgb, var(--agy-pop-accent) 16%, transparent);',
      '  color: var(--agy-pop-accent);',
      '}',
      '.agy-el-hero-num {',
      '  font-size: 26px;',
      '  font-weight: 700;',
      '  line-height: 1.08;',
      '  letter-spacing: -0.03em;',
      '  font-variant-numeric: tabular-nums;',
      '}',
      '.agy-el-hero-sub {',
      '  font-size: 11px;',
      '  color: var(--agy-pop-muted);',
      '  font-variant-numeric: tabular-nums;',
      '  margin-top: 2px;',
      '}',
      '.agy-el-dot-eq {',
      '  display: grid;',
      '  grid-template-columns: repeat(16, 1fr);',
      '  gap: 3px;',
      '  padding: 4px 0 2px;',
      '  align-items: end;',
      '}',
      '.agy-el-dot-col {',
      '  display: flex;',
      '  flex-direction: column-reverse;',
      '  align-items: center;',
      '  gap: 3px;',
      '}',
      '.agy-el-dot {',
      '  width: 3.5px;',
      '  height: 3.5px;',
      '  border-radius: 50%;',
      '  background: var(--agy-pop-dot-off);',
      '}',
      '.agy-el-dot[data-on="1"] {',
      '  background: var(--agy-pop-accent);',
      '}',
      '.agy-el-dot[data-peak="1"] {',
      '  background: var(--agy-pop-accent);',
      '  box-shadow: 0 0 6px color-mix(in srgb, var(--agy-pop-accent) 70%, transparent);',
      '}',
      '.agy-el-hero-foot {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  padding-top: 7px;',
      '  border-top: 1px solid var(--agy-pop-hairline);',
      '  font-size: 10.5px;',
      '  color: var(--agy-pop-muted);',
      '  font-variant-numeric: tabular-nums;',
      '}',
      '.agy-el-pills {',
      '  display: flex;',
      '  gap: 3px;',
      '  padding: 3px;',
      '  margin: 4px 0 8px;',
      '  border-radius: 10px;',
      '  background: var(--agy-pop-track);',
      '  border: 1px solid var(--agy-pop-hairline);',
      '}',
      '.agy-el-pill {',
      '  flex: 1;',
      '  padding: 4.5px 6px;',
      '  font-size: 11px;',
      '  font-weight: 500;',
      '  border-radius: 7px;',
      '  border: 1px solid transparent;',
      '  background: transparent;',
      '  color: var(--agy-pop-muted);',
      '  cursor: pointer;',
      '  text-align: center;',
      '  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;',
      '}',
      '.agy-el-pill[data-active="true"] {',
      '  border-color: var(--agy-pop-elevated-border);',
      '  background: var(--agy-pop-elevated);',
      '  box-shadow: var(--agy-pop-elevated-shadow);',
      '  color: inherit;',
      '  font-weight: 650;',
      '}',
      '.agy-el-row {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  padding: 7px 0;',
      '  cursor: pointer;',
      '}',
      '.agy-el-row-lbl {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 7px;',
      '  min-width: 0;',
      '  font-size: 12px;',
      '  font-weight: 500;',
      '}',
      '.agy-el-badge {',
      '  width: 19px;',
      '  height: 19px;',
      '  border-radius: 5.5px;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  font-size: 10.5px;',
      '  line-height: 1;',
      '  color: #fff;',
      '  flex-shrink: 0;',
      '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);',
      '}',
      '.agy-el-switch {',
      '  appearance: none;',
      '  -webkit-appearance: none;',
      '  width: 34px;',
      '  height: 20px;',
      '  border-radius: 999px;',
      '  background: rgba(148, 163, 184, 0.34);',
      '  position: relative;',
      '  cursor: pointer;',
      '  border: none;',
      '  flex-shrink: 0;',
      '  transition: background-color 150ms ease;',
      '}',
      '.agy-el-switch::after {',
      '  content: "";',
      '  position: absolute;',
      '  top: 2px;',
      '  left: 2px;',
      '  width: 16px;',
      '  height: 16px;',
      '  border-radius: 50%;',
      '  background: #fff;',
      '  transition: transform 150ms ease;',
      '  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.26);',
      '}',
      '.agy-el-switch:checked { background: var(--agy-pop-accent); }',
      '.agy-el-switch:checked::after { transform: translateX(14px); }',
      '.agy-el-range {',
      '  width: 104px;',
      '  accent-color: var(--agy-pop-accent);',
      '}',
      '.agy-el-foot {',
      '  margin-top: 9px;',
      '  padding-top: 8px;',
      '  border-top: 1px solid var(--agy-pop-hairline);',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  font-size: 10.5px;',
      '  color: var(--agy-pop-muted);',
      '}',
      '.agy-el-reset-btn {',
      '  padding: 4.5px 9px;',
      '  border-radius: 8px;',
      '  border: 1px solid var(--agy-pop-elevated-border);',
      '  background: var(--agy-pop-elevated);',
      '  box-shadow: var(--agy-pop-elevated-shadow);',
      '  color: inherit;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  cursor: pointer;',
      '}',
      '.agy-el-proc-canvas {',
      '  position: absolute;',
      '  inset: 0;',
      '  width: 100%;',
      '  height: 100%;',
      '  pointer-events: none;',
      '  display: none;',
      '}',
      '.agy-el-agent-bar {',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  padding: 7px 11px;',
      '  margin: 0 0 6px;',
      '  border-radius: 10px;',
      '  background: var(--agy-el-popover-bg, rgba(24, 26, 35, 0.92));',
      '  border: 1px solid var(--agy-el-card-border-strong, rgba(226, 192, 125, 0.4));',
      '  color: var(--agy-el-fg, #e5e7eb);',
      '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;',
      '  font-size: 12px;',
      '  backdrop-filter: blur(12px);',
      '  -webkit-backdrop-filter: blur(12px);',
      '}',
      '.agy-el-agent-meta {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  font-weight: 600;',
      '}',
      '.agy-el-swatches {',
      '  display: inline-flex;',
      '  gap: 3px;',
      '}',
      '.agy-el-swatch {',
      '  width: 11px;',
      '  height: 11px;',
      '  border-radius: 50%;',
      '  border: 1px solid rgba(255,255,255,0.28);',
      '}',
      '.agy-el-agent-btns {',
      '  display: flex;',
      '  gap: 5px;',
      '  flex-wrap: wrap;',
      '}',
      '.agy-el-abtn {',
      '  padding: 4px 9px;',
      '  border-radius: 7px;',
      '  border: 1px solid var(--agy-el-border-strong, rgba(148,163,184,0.32));',
      '  background: rgba(148,163,184,0.14);',
      '  color: inherit;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  cursor: pointer;',
      '}',
      '.agy-el-abtn.primary {',
      '  background: var(--agy-el-primary, #3d6cd4);',
      '  border-color: transparent;',
      '  color: var(--agy-el-primary-fg, #fff);',
      '}',
      '.agy-el-toast {',
      '  position: fixed;',
      '  top: calc(14px + env(safe-area-inset-top, 0px));',
      '  left: 50%;',
      '  transform: translateX(-50%);',
      '  z-index: 2147483100;',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 9px;',
      '  max-width: calc(100vw - 24px);',
      '  padding: 8px 13px;',
      '  border-radius: 999px;',
      '  background: var(--agy-el-popover-bg, rgba(24, 26, 35, 0.96));',
      '  border: 1px solid var(--agy-el-card-border-strong, rgba(226, 192, 125, 0.5));',
      '  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);',
      '  color: var(--agy-el-fg, #e5e7eb);',
      '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;',
      '  font-size: 12px;',
      '  backdrop-filter: blur(16px);',
      '  -webkit-backdrop-filter: blur(16px);',
      '}',
      '.agy-el-custom-list {',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  gap: 5px;',
      '  margin: 4px 0 8px;',
      '}',
      '.agy-el-custom-chip {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 5px;',
      '  padding: 4px 8px;',
      '  border-radius: 9px;',
      '  border: 1px solid var(--agy-pop-hairline);',
      '  background: var(--agy-pop-surface);',
      '  color: inherit;',
      '  font-size: 11px;',
      '  cursor: pointer;',
      '}',
      '.agy-el-custom-chip[data-active="true"] {',
      '  border-color: var(--agy-pop-accent);',
      '  background: var(--agy-pop-elevated);',
      '  box-shadow: var(--agy-pop-elevated-shadow);',
      '  font-weight: 650;',
      '}',
      '.agy-el-chip-del {',
      '  border: none;',
      '  background: transparent;',
      '  color: inherit;',
      '  opacity: 0.6;',
      '  cursor: pointer;',
      '  padding: 0 2px;',
      '  font-size: 11px;',
      '}',
      '.agy-el-prompt-row {',
      '  display: flex;',
      '  gap: 6px;',
      '  margin: 6px 0 8px;',
      '}',
      '.agy-el-prompt-btn {',
      '  flex: 1;',
      '  padding: 6.5px 8px;',
      '  border-radius: 10px;',
      '  border: 1px solid var(--agy-pop-elevated-border);',
      '  background: var(--agy-pop-elevated);',
      '  box-shadow: var(--agy-pop-elevated-shadow);',
      '  color: inherit;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  cursor: pointer;',
      '  text-align: center;',
      '  transition: transform 120ms ease, border-color 140ms ease;',
      '}',
      '.agy-el-prompt-btn:hover { border-color: var(--agy-pop-accent); }',
      '.agy-el-prompt-btn:active { transform: scale(0.97); }',
      '@media (prefers-reduced-motion: reduce) {',
      '  .agy-el-pet-sprite { animation: none !important; }',
      '}',
    ].join('\n');

    const styleEl = document.createElement('style');
    styleEl.id = 'agy-el-styles';
    styleEl.textContent = css;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  // ============================================================================
  // 6. Core Gemini-chan Elements & Agent /theme Controller
  // ============================================================================
  function createElementsController(settings) {
    let destroyed = false;
    let currentScene = detectScene();
    let activeLoadSeq = 0;
    let markedTransparentNodes = [];
    let harmonizedNodes = [];
    const harmonizedNodeSet = new Set();
    let lastHarmonizeThemeSig = '';
    let lastHarmonizeAt = 0;
    let origThemeColorMeta = null;
    let petPoseIndex = 0;
    let petLastTapAt = 0;
    let customThemes = loadCustomThemeMap();
    let previousThemeKey = settings.theme;
    let toastEl = null;
    let toastTimer = null;
    const seenAutoApplySigs = new Set();
    const pendingAutoApplyTimers = new Map();
    let initialAgentScanDone = false;

    function resolveTheme(key) {
      if (!key || key === 'off') return null;
      if (ELEMENTS[key]) return ELEMENTS[key];
      if (customThemes[key]) return customThemes[key];
      return null;
    }

    function showToast(message, undoHandler) {
      if (toastEl) {
        toastEl.remove();
        toastEl = null;
      }
      if (toastTimer) {
        window.clearTimeout(toastTimer);
        toastTimer = null;
      }
      const items = [createEl('span', { textContent: message })];
      if (typeof undoHandler === 'function') {
        items.push(
          createEl('button', {
            type: 'button',
            className: 'agy-el-abtn primary',
            textContent: tr(settings, 'undo'),
            onClick: () => {
              undoHandler();
              if (toastEl) {
                toastEl.remove();
                toastEl = null;
              }
            },
          })
        );
      }
      items.push(
        createEl('button', {
          type: 'button',
          className: 'agy-el-abtn',
          textContent: '✕',
          onClick: () => {
            if (toastEl) {
              toastEl.remove();
              toastEl = null;
            }
          },
        })
      );
      toastEl = createEl('div', { className: 'agy-el-toast' }, items);
      if (document.body) document.body.appendChild(toastEl);
      toastTimer = window.setTimeout(() => {
        if (toastEl) {
          toastEl.remove();
          toastEl = null;
        }
        toastTimer = null;
      }, 6500);
    }

    function applyCustomAgentTheme(themeObj, isAuto) {
      if (!themeObj || !themeObj.key) return;
      const prevKey = settings.theme;
      customThemes[themeObj.key] = themeObj;
      persistCustomThemeMap(customThemes);
      previousThemeKey = prevKey;
      settings.theme = themeObj.key;
      saveSettings(settings);
      applyAll();
      showToast(
        (isAuto ? tr(settings, 'autoApplied') : tr(settings, 'applied')) +
          themeObj.label +
          (resolveLang(settings) === 'en' ? '"' : '」'),
        prevKey !== themeObj.key
          ? () => {
              settings.theme = prevKey;
              saveSettings(settings);
              applyAll();
            }
          : null
      );
    }

    // 6.1 Backdrop layers (SVG wallpapers + procedural Canvas 2D)
    const homeImg = createEl('img', { alt: '', decoding: 'async', 'aria-hidden': 'true' });
    const chatImg = createEl('img', { alt: '', decoding: 'async', 'aria-hidden': 'true' });
    const chatColImg = createEl('img', { alt: '', decoding: 'async', 'aria-hidden': 'true' });
    const procCanvas = createEl('canvas', { className: 'agy-el-proc-canvas', 'aria-hidden': 'true' });
    const procRenderer = createProceduralBackdropRenderer(procCanvas);

    const glowEl = createEl('div', { className: 'agy-el-glow' });
    const homeLayer = createEl('div', { className: 'agy-el-layer agy-el-layer-home' }, [homeImg]);
    const chatLayer = createEl('div', { className: 'agy-el-layer agy-el-layer-chat' }, [chatImg]);
    const chatColLayer = createEl('div', { className: 'agy-el-layer-chatcol' }, [chatColImg]);
    const scrimEl = createEl('div', { className: 'agy-el-scrim' });

    const backdropEl = createEl('div', { id: 'agy-el-backdrop', 'aria-hidden': 'true' }, [
      glowEl,
      homeLayer,
      chatLayer,
      procCanvas,
      chatColLayer,
      scrimEl,
    ]);

    // 6.2 Periodic Table micro-HUD (mobile portrait for 2K art, or Home for custom procedural themes)
    const hudNum = createEl('span', { className: 'agy-el-hud-num' });
    const hudSym = createEl('span', { className: 'agy-el-hud-sym' });
    const hudMass = createEl('span', { className: 'agy-el-hud-mass' });
    const hudCfg = createEl('div', { className: 'agy-el-hud-cfg' });
    const hudSpec = createEl('div', { className: 'agy-el-hud-spec' });
    const hudSub = createEl('div', { className: 'agy-el-hud-sub' });
    const mobileHudEl = createEl('div', { id: 'agy-el-mobile-hud', 'aria-hidden': 'true' }, [
      createEl('div', { className: 'agy-el-hud-tile' }, [hudNum, hudSym, hudMass]),
      createEl('div', { className: 'agy-el-hud-meta' }, [hudCfg, hudSpec, hudSub]),
    ]);

    // 6.3 Optional Synced Mini Pet Card
    const petSpriteEl = createEl('div', { className: 'agy-el-pet-sprite' });
    const petModeText = createEl('span', { textContent: 'Auto · Idle' });
    const petCtxText = createEl('span', { textContent: '0%' });
    const petBarFill = createEl('div', { className: 'agy-el-pet-bar-fill', style: { width: '4%' } });
    const miniPetEl = createEl('div', { id: 'agy-el-minipet' }, [
      createEl(
        'div',
        {
          className: 'agy-el-pet-stage',
          title: tr(settings, 'petTapTitle'),
          onClick: () => {
            petPoseIndex = (petPoseIndex + 1) % 6;
            petLastTapAt = Date.now();
            updateMiniPetVisuals();
          },
        },
        [petSpriteEl]
      ),
      createEl('div', { className: 'agy-el-pet-status' }, [petModeText, petCtxText]),
      createEl('div', { className: 'agy-el-pet-bar' }, [petBarFill]),
    ]);

    // 6.4 Floating Element Pill Trigger
    const fabDot = createEl('span', { className: 'agy-el-fab-dot' });
    const fabLabel = createEl('span', { textContent: '06 C' });
    const fabBtn = createEl(
      'button',
      {
        id: 'agy-el-fab',
        type: 'button',
        title: tr(settings, 'fabTitle'),
        'aria-label': tr(settings, 'fabTitle'),
      },
      [fabDot, fabLabel]
    );

    function mountRoots() {
      if (!document.body) return;
      if (!backdropEl.isConnected) document.body.prepend(backdropEl);
      if (!mobileHudEl.isConnected) document.body.appendChild(mobileHudEl);
      if (!miniPetEl.isConnected) document.body.appendChild(miniPetEl);
      if (!fabBtn.isConnected) document.body.appendChild(fabBtn);
    }

    const colorParseCache = new Map();
    let colorProbeCtx = null;

    function buildColorInfo(r, g, b, a) {
      const cr = Math.max(0, Math.min(255, r));
      const cg = Math.max(0, Math.min(255, g));
      const cb = Math.max(0, Math.min(255, b));
      const ca = Math.max(0, Math.min(1, Number.isFinite(a) ? a : 1));
      const maxC = Math.max(cr, cg, cb) / 255;
      const minC = Math.min(cr, cg, cb) / 255;
      const sat = maxC - minC; // perceptual chroma in [0, 1] so dark slate/zinc (#0f172a) stays neutral
      const lum = (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255;
      return { r: cr, g: cg, b: cb, a: ca, lum, sat };
    }

    function parseAlphaToken(tok) {
      if (tok === undefined || tok === null || tok === '') return 1;
      const s = String(tok).trim();
      if (s.endsWith('%')) return Number.parseFloat(s) / 100;
      return Number.parseFloat(s);
    }

    function oklabToSrgb(L, a, b) {
      const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
      const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
      const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
      const l = l_ * l_ * l_;
      const m = m_ * m_ * m_;
      const s = s_ * s_ * s_;
      const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
      const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
      const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
      const enc = (x) => {
        const c = Math.max(0, Math.min(1, x));
        return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
      };
      return [enc(lr), enc(lg), enc(lb)];
    }

    function parseCssColorInfo(str) {
      if (!str || typeof str !== 'string') return null;
      const key = str.trim();
      if (!key || key === 'transparent' || key === 'none') return null;
      if (colorParseCache.has(key)) return colorParseCache.get(key);
      let res = null;

      let m = key.match(
        /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
      );
      if (m) {
        const ch = (v) => (v.endsWith('%') ? (Number.parseFloat(v) / 100) * 255 : Number.parseFloat(v));
        res = buildColorInfo(ch(m[1]), ch(m[2]), ch(m[3]), parseAlphaToken(m[4]));
      }

      if (!res) {
        m = key.match(
          /^color\(\s*srgb\s+([-+]?[\d.]+%?)\s+([-+]?[\d.]+%?)\s+([-+]?[\d.]+%?)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
        );
        if (m) {
          const ch = (v) => (v.endsWith('%') ? (Number.parseFloat(v) / 100) * 255 : Number.parseFloat(v) * 255);
          res = buildColorInfo(ch(m[1]), ch(m[2]), ch(m[3]), parseAlphaToken(m[4]));
        }
      }

      if (!res) {
        m = key.match(
          /^oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([-+]?[\d.]+|none)(?:deg|rad|turn|grad)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
        );
        if (m) {
          const L = m[1].endsWith('%') ? Number.parseFloat(m[1]) / 100 : Number.parseFloat(m[1]);
          const C = m[2].endsWith('%') ? (Number.parseFloat(m[2]) / 100) * 0.4 : Number.parseFloat(m[2]);
          const H = m[3].toLowerCase() === 'none' ? 0 : Number.parseFloat(m[3]);
          const rad = (H * Math.PI) / 180;
          const rgb = oklabToSrgb(L, C * Math.cos(rad), C * Math.sin(rad));
          res = buildColorInfo(rgb[0], rgb[1], rgb[2], parseAlphaToken(m[4]));
        }
      }

      if (!res) {
        m = key.match(
          /^oklab\(\s*([\d.]+%?)\s+([-+]?[\d.]+%?)\s+([-+]?[\d.]+%?)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
        );
        if (m) {
          const L = m[1].endsWith('%') ? Number.parseFloat(m[1]) / 100 : Number.parseFloat(m[1]);
          const oa = m[2].endsWith('%') ? (Number.parseFloat(m[2]) / 100) * 0.4 : Number.parseFloat(m[2]);
          const ob = m[3].endsWith('%') ? (Number.parseFloat(m[3]) / 100) * 0.4 : Number.parseFloat(m[3]);
          const rgb = oklabToSrgb(L, oa, ob);
          res = buildColorInfo(rgb[0], rgb[1], rgb[2], parseAlphaToken(m[4]));
        }
      }

      if (!res) {
        try {
          if (!colorProbeCtx && typeof document !== 'undefined' && document.createElement) {
            const c = document.createElement('canvas');
            c.width = 1;
            c.height = 1;
            colorProbeCtx = c.getContext && c.getContext('2d', { willReadFrequently: true });
          }
          if (colorProbeCtx && typeof colorProbeCtx.getImageData === 'function') {
            colorProbeCtx.clearRect(0, 0, 1, 1);
            colorProbeCtx.fillStyle = '#000000';
            colorProbeCtx.fillStyle = key;
            colorProbeCtx.fillRect(0, 0, 1, 1);
            const px = colorProbeCtx.getImageData(0, 0, 1, 1).data;
            if (px && px.length >= 4) {
              res = buildColorInfo(px[0], px[1], px[2], px[3] / 255);
            }
          }
        } catch (_) {}
      }

      if (colorParseCache.size > 512) colorParseCache.clear();
      colorParseCache.set(key, res);
      return res;
    }

    function syncThemeColorMeta(colorStr) {
      try {
        const metas = document.querySelectorAll('meta[name="theme-color"]');
        if (!colorStr) {
          for (let i = 0; i < metas.length; i++) {
            const m = metas[i];
            if (m.hasAttribute('data-agy-created-tc')) {
              m.remove();
            } else if (m.hasAttribute('data-agy-orig-tc')) {
              m.setAttribute('content', m.getAttribute('data-agy-orig-tc') || '');
              m.removeAttribute('data-agy-orig-tc');
            }
          }
          return;
        }
        if (!metas.length) {
          const meta = createEl('meta', { name: 'theme-color', content: colorStr, 'data-agy-created-tc': '1' });
          if (document.head) document.head.appendChild(meta);
        } else {
          for (let i = 0; i < metas.length; i++) {
            const m = metas[i];
            if (!m.hasAttribute('data-agy-orig-tc')) {
              m.setAttribute('data-agy-orig-tc', m.getAttribute('content') || '');
            }
            m.setAttribute('content', colorStr);
          }
        }
      } catch (_) {}
    }

    const adaptedMediaNodes = new Set();
    const adaptedEmbedStyles = new Set();

    function clearTransparentTags() {
      for (let i = 0; i < markedTransparentNodes.length; i++) {
        try {
          markedTransparentNodes[i].removeAttribute('data-agy-el-transparent');
        } catch (_) {}
      }
      markedTransparentNodes = [];
      harmonizedNodeSet.forEach((n) => {
        try {
          n.removeAttribute('data-agy-el-surface');
          n.removeAttribute('data-agy-el-ink');
          n.removeAttribute('data-agy-el-border');
          n.removeAttribute('data-agy-el-accent');
          n.removeAttribute('data-agy-el-page-hdr');
        } catch (_) {}
      });
      harmonizedNodeSet.clear();
      harmonizedNodes = [];
      adaptedMediaNodes.forEach((n) => {
        try {
          n.removeAttribute('data-agy-el-media');
          n.removeAttribute('data-agy-el-media-sig');
        } catch (_) {}
      });
      adaptedMediaNodes.clear();
      adaptedEmbedStyles.forEach((st) => {
        try {
          if (st && st.remove) st.remove();
        } catch (_) {}
      });
      adaptedEmbedStyles.clear();
      lastHarmonizeThemeSig = '';
    }

    function recordHarmonizedNode(el) {
      if (!harmonizedNodeSet.has(el)) {
        harmonizedNodeSet.add(el);
        harmonizedNodes.push(el);
      }
    }

    function isOwnExtensionNode(el) {
      if (!el || el.nodeType !== 1) return true;
      const id = el.id || '';
      if (id.startsWith('agy-')) return true;
      const cls = typeof el.className === 'string' ? el.className : '';
      if (cls.indexOf('agy-el-') !== -1) return true;
      if (el.closest && el.closest('#agy-el-backdrop, #agy-el-mobile-hud, #agy-el-minipet, #agy-el-fab, .agy-el-popover, .agy-el-agent-bar, .agy-el-toast')) {
        return true;
      }
      return false;
    }

    const HARMONIZE_NODE_SELECTOR =
      'header, nav, aside, main, section, article, footer, form, input, textarea, select, summary, details, ul, ol, dt, dd, table, thead, tbody, tr, th, td, blockquote, figure, figcaption, [role="banner"], [role="navigation"], [role="complementary"], [role="main"], [role="dialog"], [role="menu"], [role="listbox"], [role="menuitem"], [role="option"], [role="tabpanel"], [role="toolbar"], [data-testid], [data-radix-popper-content-wrapper], [data-radix-menu-content], [data-radix-dialog-content], [data-vaul-drawer], [vaul-drawer], [data-slot], div, a, button, p, span, h1, h2, h3, h4, li, label, code, pre, strong, em, small, svg';

    function isAncestorScrolled(el) {
      if ((window.scrollY || 0) > 12) return true;
      let cur = el ? el.parentElement : null;
      let depth = 0;
      while (cur && cur !== document.body && cur !== document.documentElement && depth < 5) {
        if ((cur.scrollTop || 0) > 12) return true;
        cur = cur.parentElement;
        depth++;
      }
      return false;
    }

    function detectHostIsDark() {
      try {
        const root = document.documentElement;
        const body = document.body;
        if (root && root.classList && root.classList.contains('dark')) return true;
        if (body && body.classList && body.classList.contains('dark')) return true;
        const dt =
          (root && root.getAttribute && (root.getAttribute('data-theme') || root.getAttribute('data-color-scheme'))) ||
          (body && body.getAttribute && (body.getAttribute('data-theme') || body.getAttribute('data-color-scheme'))) ||
          '';
        if (/dark/i.test(dt)) return true;
        if (/light/i.test(dt)) return false;
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return true;
      } catch (_) {}
      return false;
    }

    function isCircularPrimaryActionBtn(el, r, cs, bgInfo, wantDark) {
      if (!el || !bgInfo || bgInfo.a < 0.65) return false;
      const tag = (el.tagName || '').toLowerCase();
      const role = (el.getAttribute && el.getAttribute('role')) || '';
      if (tag !== 'button' && role !== 'button') return false;
      if (!el.closest || !el.closest('.surface-composer, #antigravity\\.agentSidePanelInputBox')) return false;
      if (r.width < 24 || r.width > 54 || r.height < 24 || r.height > 54) return false;
      const cls = typeof el.className === 'string' ? el.className : '';
      const rad = Number.parseFloat((cs && cs.borderTopLeftRadius) || '0') || 0;
      if (rad < 12 && cls.indexOf('rounded-full') === -1) return false;
      return (!wantDark && bgInfo.lum < 0.28) || (wantDark && bgInfo.lum > 0.78);
    }

    function harmonizeSingleElement(el, vpW, vpH, wantDark, allowOffscreen) {
      if (!el || el.nodeType !== 1 || isOwnExtensionNode(el)) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 1.5 || r.height < 1.5) return false;
      if (!allowOffscreen && (r.bottom < -40 || r.top > vpH + 120)) return false;

      // Idempotent fast-path: never strip/re-evaluate already harmonized nodes under the same theme (eliminates CSS transition oscillation!)
      if (harmonizedNodeSet.has(el)) {
        const curSurf = el.getAttribute && el.getAttribute('data-agy-el-surface');
        if (curSurf === 'page-header' || curSurf === 'row-glass') {
          const wantSurf = isAncestorScrolled(el) ? 'row-glass' : 'page-header';
          if (curSurf !== wantSurf && el.hasAttribute && el.hasAttribute('data-agy-el-page-hdr')) {
            el.setAttribute('data-agy-el-surface', wantSurf);
          }
        }
        return true;
      }

      const tag = (el.tagName || '').toLowerCase();
      const role = (el.getAttribute && el.getAttribute('role')) || '';
      const testId = (el.getAttribute && el.getAttribute('data-testid')) || '';
      const slot = (el.getAttribute && el.getAttribute('data-slot')) || '';
      const cls = typeof el.className === 'string' ? el.className : '';
      if (testId === 'user-message' || testId === 'user-message-bubble') return true;
      if (el.closest && el.closest('[data-testid="user-message"]')) return true;
      if (cls.indexOf('surface-composer') !== -1) return true;

      const cs = window.getComputedStyle(el);
      let touched = false;

      // 0a. High-contrast theme accent rescue for running spinners & tiny pulsing dot-matrix indicators
      if (r.width <= 32 && r.height <= 32) {
        const animName = cs.animationName || '';
        const isAnimated = Boolean(animName && animName !== 'none');
        const isSpinnerClass = /animate-spin|animate-pulse|animate-bounce|spinner|loading|running|dot-loader/i.test(
          cls + ' ' + testId
        );
        if (tag === 'svg') {
          let svgAnim = isAnimated || isSpinnerClass;
          if (!svgAnim && el.querySelectorAll) {
            const shapes = el.querySelectorAll('circle, rect, path');
            for (let si = 0; si < shapes.length && si < 12; si++) {
              const scs = window.getComputedStyle(shapes[si]);
              if (scs && scs.animationName && scs.animationName !== 'none') {
                svgAnim = true;
                break;
              }
            }
          }
          if (svgAnim) {
            el.setAttribute('data-agy-el-accent', 'spinner-svg');
            recordHarmonizedNode(el);
            return true;
          }
        } else if ((isAnimated || isSpinnerClass) && r.width <= 12 && r.height <= 12 && (tag === 'span' || tag === 'div')) {
          const dotBg = parseCssColorInfo(cs.backgroundColor);
          if (dotBg && dotBg.a >= 0.05) {
            el.setAttribute('data-agy-el-accent', 'spinner-dot');
            recordHarmonizedNode(el);
            return true;
          }
        }
      }
      if (r.width <= 2 || r.height <= 2) return false;

      // 0. Clear opaque white/dark scroll-edge gradient fade masks
      const bgImg = cs.backgroundImage || '';
      if (bgImg.indexOf('gradient(') !== -1 && tag !== 'button' && tag !== 'a' && tag !== 'img') {
        const isFadeOverlay =
          cs.pointerEvents === 'none' ||
          (r.width >= vpW * 0.32 && r.height <= 140 && (r.top <= 110 || r.bottom >= vpH - 220));
        if (isFadeOverlay) {
          el.setAttribute('data-agy-el-surface', 'fade');
          recordHarmonizedNode(el);
          return true;
        }
      }

      const bgInfo = parseCssColorInfo(cs.backgroundColor);
      if (isCircularPrimaryActionBtn(el, r, cs, bgInfo, wantDark)) {
        return true;
      }
      if (bgInfo && bgInfo.a >= 0.08 && bgInfo.sat <= 0.22 && tag !== 'code' && tag !== 'svg') {
        const metaStr = cls + ' ' + testId + ' ' + slot;
        const topRadius = Number.parseFloat(cs.borderTopLeftRadius || '0') || 0;
        const isFullViewportBackdrop = r.width >= vpW * 0.85 && r.height >= vpH * 0.85;
        const isBottomSheet =
          !isFullViewportBackdrop &&
          (Boolean(el.hasAttribute && (el.hasAttribute('data-vaul-drawer') || el.hasAttribute('vaul-drawer'))) ||
            /sheet|bottom-sheet|vaul-drawer|drawer-content/i.test(metaStr) ||
            (r.width >= vpW * 0.72 && r.height >= 140 && r.height < vpH * 0.90 && r.top >= vpH * 0.10 && r.bottom >= vpH - 36 && topRadius >= 10));
        const isModalLike =
          isBottomSheet ||
          role === 'dialog' ||
          role === 'menu' ||
          role === 'listbox' ||
          /dialog|modal|popover|dropdown|menu|cdk-overlay-pane|radix-popper|select-content/i.test(metaStr);
        const isLargeDialog =
          !isFullViewportBackdrop &&
          !isBottomSheet &&
          (isModalLike || /settings/i.test(metaStr)) &&
          r.width >= vpW * 0.40 &&
          r.height >= vpH * 0.42 &&
          r.width < vpW * 0.86;
        const isModal = !isFullViewportBackdrop && !isLargeDialog && isModalLike;
        const isToolbar =
          !isFullViewportBackdrop &&
          !isBottomSheet &&
          (role === 'banner' ||
            role === 'toolbar' ||
            (tag === 'header' && r.top <= 34) ||
            (r.top <= 24 && r.height >= 34 && r.height <= 88 && r.width >= vpW * 0.55));
        const isInsideTopBar =
          !isFullViewportBackdrop &&
          !isModal &&
          !isLargeDialog &&
          !isToolbar &&
          r.top <= 56 &&
          r.height <= 56 &&
          r.width < vpW * 0.55 &&
          Boolean(el.closest && el.closest('header, [role="banner"], [role="toolbar"], [data-agy-el-surface="toolbar"]'));
        const isSidePanel =
          !isFullViewportBackdrop &&
          !isLargeDialog &&
          !isModal &&
          r.width <= vpW * 0.55 &&
          (tag === 'aside' ||
            tag === 'nav' ||
            role === 'navigation' ||
            role === 'complementary' ||
            (r.height >= vpH * 0.45 &&
              /sidebar|drawer|panel|artifact|file|explorer|inspector|right-pane|outline/i.test(metaStr)) ||
            (r.height >= vpH * 0.5 && r.width >= 150 && r.width <= vpW * 0.48 && (r.left <= 24 || r.right >= vpW - 24)));
        const sidebarAnc =
          el.parentElement && el.parentElement.closest
            ? el.parentElement.closest('[data-agy-el-surface="sidebar"]')
            : null;
        const isFullCanvas =
          !isFullViewportBackdrop &&
          !isModal &&
          !isLargeDialog &&
          !isToolbar &&
          !isSidePanel &&
          r.width >= vpW * 0.52 &&
          r.height >= vpH * 0.46;
        const isOpposingBg = wantDark ? bgInfo.lum > 0.46 : bgInfo.lum < 0.52 || bgInfo.lum > 0.94;
        const isInChatStream = Boolean(
          el.closest && el.closest('[data-testid="turn-cards-container"], [data-testid="agent-response"]')
        );
        const isInsideDialog = Boolean(
          el.closest &&
            el.closest('[role="dialog"], [data-vaul-drawer], [vaul-drawer], [data-agy-el-surface="dialog-card"], [data-agy-el-surface="popover"]')
        );
        const isSidebarInnerContainer =
          Boolean(sidebarAnc) &&
          !isModal &&
          !isLargeDialog &&
          tag !== 'button' &&
          tag !== 'a' &&
          tag !== 'input' &&
          tag !== 'textarea' &&
          tag !== 'select' &&
          r.height >= 96;
        const isInsideSidebar =
          !isFullViewportBackdrop &&
          !isModal &&
          !isLargeDialog &&
          !isToolbar &&
          !isSidePanel &&
          !isSidebarInnerContainer &&
          !isFullCanvas &&
          r.height >= 24 &&
          r.height <= 64 &&
          r.width <= vpW * 0.45 &&
          ((r.left <= 36 && r.right <= vpW * 0.42 && r.top >= 50) ||
            Boolean(el.closest && el.closest('aside, nav, [role="navigation"], [data-agy-el-surface="sidebar"]')));
        const isPageTopHeader =
          !isFullViewportBackdrop &&
          !isModal &&
          !isLargeDialog &&
          !isToolbar &&
          !isInsideTopBar &&
          !isSidePanel &&
          !isFullCanvas &&
          !isInChatStream &&
          !isInsideDialog &&
          tag !== 'input' &&
          tag !== 'textarea' &&
          tag !== 'select' &&
          tag !== 'button' &&
          tag !== 'a' &&
          tag !== 'img' &&
          ((cs.position === 'sticky' && r.top <= 145 && r.height <= 200 && r.width >= vpW * 0.24) ||
            (r.top >= 36 &&
              r.top <= 120 &&
              r.height >= 40 &&
              r.height <= 175 &&
              r.width >= vpW * 0.28 &&
              !/featured|promo|banner-card|hero-card/i.test(metaStr) &&
              !(el.querySelector && el.querySelector('img, video, canvas'))));
        const isStickyOrListBar =
          !isFullViewportBackdrop &&
          !isModal &&
          !isLargeDialog &&
          !isToolbar &&
          !isInsideTopBar &&
          !isSidePanel &&
          !isFullCanvas &&
          !isInChatStream &&
          !isInsideDialog &&
          !isPageTopHeader &&
          tag !== 'input' &&
          tag !== 'textarea' &&
          tag !== 'select' &&
          r.width >= vpW * 0.5 &&
          r.height >= 24 &&
          r.height <= 68 &&
          (cs.position === 'sticky' ||
            bgInfo.a >= 0.72 ||
            role === 'listitem' ||
            /project|section-header|group-header|sticky/i.test(metaStr));
        const isInteractiveControl =
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          role === 'listitem' ||
          role === 'tabpanel' ||
          (!isInChatStream &&
            (tag === 'article' ||
              tag === 'section' ||
              /card|tile|search/i.test(metaStr)));

        if (isFullViewportBackdrop) {
          el.setAttribute(
            'data-agy-el-surface',
            isModalLike || /overlay|backdrop|settings/i.test(metaStr) ? 'modal-backdrop' : 'canvas'
          );
          touched = true;
        } else if (isLargeDialog) {
          el.setAttribute('data-agy-el-surface', 'dialog-card');
          touched = true;
        } else if (isModal) {
          el.setAttribute('data-agy-el-surface', 'popover');
          touched = true;
        } else if (isToolbar) {
          el.setAttribute('data-agy-el-surface', 'toolbar');
          touched = true;
        } else if (isInsideTopBar) {
          el.setAttribute('data-agy-el-surface', 'toolbar-item');
          touched = true;
        } else if (isSidePanel) {
          el.setAttribute('data-agy-el-surface', sidebarAnc ? 'sidebar-inner' : 'sidebar');
          touched = true;
        } else if (isSidebarInnerContainer) {
          el.setAttribute('data-agy-el-surface', 'sidebar-inner');
          touched = true;
        } else if (isFullCanvas) {
          el.setAttribute('data-agy-el-surface', 'canvas');
          touched = true;
        } else if (isInsideSidebar && isOpposingBg) {
          el.setAttribute('data-agy-el-surface', 'active-pill');
          touched = true;
        } else if (isPageTopHeader) {
          el.setAttribute('data-agy-el-page-hdr', '1');
          el.setAttribute('data-agy-el-surface', isAncestorScrolled(el) ? 'row-glass' : 'page-header');
          touched = true;
        } else if (isStickyOrListBar) {
          el.setAttribute('data-agy-el-surface', 'row-glass');
          touched = true;
        } else if (isOpposingBg || isInteractiveControl) {
          el.setAttribute('data-agy-el-surface', 'card');
          touched = true;
        }
      }

      const inkInfo = parseCssColorInfo(cs.color);
      if (inkInfo && inkInfo.a >= 0.15) {
        let insideVibrantBtn = false;
        if (!bgInfo || bgInfo.a < 0.2) {
          const btnAnc = el.closest && el.closest('button, [role="button"], a');
          if (btnAnc && btnAnc !== el) {
            const btnCs = window.getComputedStyle(btnAnc);
            const btnBg = parseCssColorInfo(btnCs.backgroundColor);
            if (
              (btnBg && btnBg.a >= 0.2 && btnBg.sat > 0.22) ||
              isCircularPrimaryActionBtn(btnAnc, btnAnc.getBoundingClientRect(), btnCs, btnBg, wantDark)
            ) {
              insideVibrantBtn = true;
            }
          }
        } else if (bgInfo.sat > 0.22) {
          insideVibrantBtn = true;
        }
        if (!insideVibrantBtn) {
          if (inkInfo.sat <= 0.22) {
            if (wantDark && inkInfo.lum < 0.58) {
              el.setAttribute('data-agy-el-ink', inkInfo.lum < 0.34 ? 'primary' : 'muted');
              touched = true;
            } else if (!wantDark && inkInfo.lum > 0.52) {
              el.setAttribute('data-agy-el-ink', inkInfo.lum > 0.74 ? 'primary' : 'muted');
              touched = true;
            }
          } else {
            const isReadableDiffGreen = inkInfo.g > inkInfo.r + 36 && inkInfo.g > 125;
            const isReadableDiffRed = inkInfo.r > inkInfo.g + 36 && inkInfo.r > 175;
            if (!isReadableDiffGreen && !isReadableDiffRed) {
              if ((wantDark && inkInfo.lum < 0.44) || (!wantDark && inkInfo.lum > 0.66)) {
                el.setAttribute('data-agy-el-ink', 'link');
                touched = true;
              }
            }
          }
        }
      }

      const bw = Number.parseFloat(cs.borderTopWidth || '0') || Number.parseFloat(cs.borderBottomWidth || '0');
      if (bw > 0) {
        const bInfo = parseCssColorInfo(cs.borderTopColor || cs.borderBottomColor);
        if (bInfo && bInfo.a >= 0.12 && bInfo.sat <= 0.22) {
          if ((wantDark && bInfo.lum > 0.55) || (!wantDark && (bInfo.lum < 0.45 || bInfo.lum > 0.92))) {
            el.setAttribute('data-agy-el-border', '1');
            touched = true;
          }
        }
      }

      if (touched) recordHarmonizedNode(el);
      return true;
    }

    function buildEmbedThemeCss(activeEl, wantDark) {
      const s = activeEl.seeds || {};
      const fg = s.foreground || (wantDark ? '#eef2fb' : '#182132');
      const muted = wantDark ? 'rgba(218, 226, 242, 0.76)' : 'rgba(30, 41, 59, 0.72)';
      const card = colorToRgba(s.card || (wantDark ? '#181d2c' : '#f4f7fc'), wantDark ? 0.80 : 0.88);
      const ctrl = colorToRgba(s.card || (wantDark ? '#20263a' : '#eef2fa'), wantDark ? 0.84 : 0.92);
      const border = s.cardBorderStrong || (wantDark ? 'rgba(148, 163, 184, 0.30)' : 'rgba(51, 65, 85, 0.22)');
      const brand = (activeEl.palette && activeEl.palette.brand) || '#60a5fa';
      return [
        ':root, :host { color-scheme: ' + (wantDark ? 'dark' : 'light') + '; --agy-emb-fg: ' + fg + '; --agy-emb-muted: ' + muted + '; --agy-emb-card: ' + card + '; --agy-emb-ctrl: ' + ctrl + '; --agy-emb-border: ' + border + '; --agy-emb-brand: ' + brand + '; }',
        '[data-agy-emb-ink="primary"] { color: var(--agy-emb-fg) !important; }',
        '[data-agy-emb-ink="muted"] { color: var(--agy-emb-muted) !important; }',
        '[data-agy-emb-ctrl="1"] { background-color: var(--agy-emb-ctrl) !important; color: var(--agy-emb-fg) !important; border-color: var(--agy-emb-border) !important; }',
        '[data-agy-emb-card="1"] { background-color: var(--agy-emb-card) !important; border-color: var(--agy-emb-border) !important; }',
        'audio, video { color-scheme: ' + (wantDark ? 'dark' : 'light') + '; border-radius: 10px; }',
      ].join('\n');
    }

    function adaptAccessibleEmbedRoot(rootDocOrShadow, winRef, activeEl, wantDark) {
      if (!rootDocOrShadow) return false;
      try {
        const doc = rootDocOrShadow.nodeType === 9 ? rootDocOrShadow : rootDocOrShadow.ownerDocument || document;
        const container = rootDocOrShadow.nodeType === 9 ? rootDocOrShadow.head || rootDocOrShadow.documentElement : rootDocOrShadow;
        if (!container || !doc || typeof doc.createElement !== 'function') return false;
        let st = rootDocOrShadow.getElementById
          ? rootDocOrShadow.getElementById('agy-el-embed-style')
          : rootDocOrShadow.querySelector
            ? rootDocOrShadow.querySelector('#agy-el-embed-style')
            : null;
        if (!st) {
          st = doc.createElement('style');
          st.id = 'agy-el-embed-style';
          container.appendChild(st);
          adaptedEmbedStyles.add(st);
        }
        st.textContent = buildEmbedThemeCss(activeEl, wantDark);

        const bodyRoot = rootDocOrShadow.nodeType === 9 ? rootDocOrShadow.body || rootDocOrShadow.documentElement : rootDocOrShadow;
        if (!bodyRoot || typeof bodyRoot.querySelectorAll !== 'function') return true;
        const gcs = (winRef && winRef.getComputedStyle) || window.getComputedStyle;
        const nodes = bodyRoot.querySelectorAll('div, section, article, header, footer, p, span, h1, h2, h3, h4, label, small, strong, em, li, td, th, a, button, input, select');
        const limit = Math.min(nodes.length, 420);
        for (let i = 0; i < limit; i++) {
          const el = nodes[i];
          if (!el || el.nodeType !== 1) continue;
          const tag = (el.tagName || '').toLowerCase();
          const cls = typeof el.className === 'string' ? el.className : '';
          if (
            (el.hasAttribute && (el.hasAttribute('data-note') || el.hasAttribute('data-midi') || el.hasAttribute('data-key'))) ||
            /(?:^|[\s_-])(piano|keyboard|white-key|black-key|key-white|key-black|staff|score)(?:$|[\s_-])/i.test(cls)
          ) {
            continue;
          }
          const cs = gcs(el);
          if (!cs) continue;
          const bg = parseCssColorInfo(cs.backgroundColor);
          const ink = parseCssColorInfo(cs.color);
          const isVibrantBg = Boolean(bg && bg.a >= 0.25 && bg.sat > 0.22);
          if (!isVibrantBg && bg && bg.a >= 0.25 && bg.sat <= 0.18) {
            const isOpposing = wantDark ? bg.lum > 0.65 : bg.lum < 0.35;
            if (isOpposing) {
              if (tag === 'button' || tag === 'input' || tag === 'select' || (el.getAttribute && el.getAttribute('role') === 'button')) {
                el.setAttribute('data-agy-emb-ctrl', '1');
              } else {
                el.setAttribute('data-agy-emb-card', '1');
              }
            }
          }
          if (!isVibrantBg && ink && ink.a >= 0.15 && ink.sat <= 0.22) {
            if (wantDark && ink.lum < 0.56) {
              el.setAttribute('data-agy-emb-ink', ink.lum < 0.34 ? 'primary' : 'muted');
            } else if (!wantDark && ink.lum > 0.54) {
              el.setAttribute('data-agy-emb-ink', ink.lum > 0.74 ? 'primary' : 'muted');
            }
          }
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    let mediaProbeCanvas = null;
    function probeTransparentMediaInk(imgEl) {
      if (!imgEl || !imgEl.complete || (imgEl.naturalWidth || 0) < 80 || (imgEl.naturalHeight || 0) < 50) return null;
      try {
        if (!mediaProbeCanvas) {
          mediaProbeCanvas = document.createElement('canvas');
          mediaProbeCanvas.width = 32;
          mediaProbeCanvas.height = 32;
        }
        const ctx = mediaProbeCanvas.getContext && mediaProbeCanvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return { status: 'cors' };
        ctx.clearRect(0, 0, 32, 32);
        ctx.drawImage(imgEl, 0, 0, 32, 32);
        const data = ctx.getImageData(0, 0, 32, 32).data;
        let transparentCount = 0;
        let opaqueCount = 0;
        let lumSum = 0;
        const total = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 32) {
            transparentCount++;
          } else if (a >= 150) {
            opaqueCount++;
            lumSum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          }
        }
        if (opaqueCount < 8) return { status: 'ok', transparentRatio: 1, avgOpaqueLum: 0 };
        return { status: 'ok', transparentRatio: transparentCount / total, avgOpaqueLum: lumSum / opaqueCount };
      } catch (_) {
        return { status: 'cors' };
      }
    }

    function adaptSingleImage(img, wantDark, themeSig) {
      if (!img || isOwnExtensionNode(img)) return;
      if (!img.__agyElImgLoadHook) {
        img.__agyElImgLoadHook = true;
        try {
          img.addEventListener('load', () => {
            const cur = resolveTheme(settings.theme);
            if (!destroyed && cur && settings.syncUiPalette) {
              adaptSingleImage(img, cur.mode !== 'light', cur.key + ':' + cur.mode);
            }
          });
        } catch (_) {}
      }
      if (img.getAttribute && img.getAttribute('data-agy-el-media-sig') === themeSig) return;
      const r = img.getBoundingClientRect ? img.getBoundingClientRect() : null;
      if (!r || r.width < 100 || r.height < 60) return;
      const probe = probeTransparentMediaInk(img);
      if (!probe) return;
      if (probe.status === 'ok') {
        if (wantDark && probe.transparentRatio >= 0.16 && probe.avgOpaqueLum < 0.48) {
          img.setAttribute('data-agy-el-media', 'light-plate');
          img.setAttribute('data-agy-el-media-sig', themeSig);
          adaptedMediaNodes.add(img);
        } else if (!wantDark && probe.transparentRatio >= 0.16 && probe.avgOpaqueLum > 0.70) {
          img.setAttribute('data-agy-el-media', 'dark-plate');
          img.setAttribute('data-agy-el-media-sig', themeSig);
          adaptedMediaNodes.add(img);
        }
      } else if (probe.status === 'cors' && wantDark) {
        const srcAlt = ((img.getAttribute && img.getAttribute('src')) || '') + ' ' + ((img.getAttribute && img.getAttribute('alt')) || '');
        const isDefinitelyOpaquePhoto = /\.(?:jpe?g|avif)(?:[?#]|$)/i.test(srcAlt) && !/score|sheet|staff|music|五线谱|简谱|乐谱|chart|plot|diagram|graph|formula|latex|mermaid/i.test(srcAlt);
        if (!isDefinitelyOpaquePhoto) {
          img.setAttribute('data-agy-el-media', 'transparent-safe-plate');
          img.setAttribute('data-agy-el-media-sig', themeSig);
          adaptedMediaNodes.add(img);
        }
      }
    }

    function adaptSingleIframe(iframe, activeEl, wantDark, hostIsDark, themeSig) {
      if (!iframe || isOwnExtensionNode(iframe)) return;
      if (!iframe.__agyElMediaLoad) {
        iframe.__agyElMediaLoad = true;
        try {
          iframe.addEventListener('load', () => {
            const cur = resolveTheme(settings.theme);
            if (!destroyed && cur && settings.syncUiPalette) {
              adaptSingleIframe(iframe, cur, cur.mode !== 'light', detectHostIsDark(), cur.key + ':' + cur.mode);
            }
          });
        } catch (_) {}
      }
      if (iframe.getAttribute && iframe.getAttribute('data-agy-el-media-sig') === themeSig) return;
      let accessible = false;
      try {
        const doc = iframe.contentDocument;
        if (doc && doc.documentElement) {
          accessible = adaptAccessibleEmbedRoot(doc, iframe.contentWindow, activeEl, wantDark);
        }
      } catch (_) {
        accessible = false;
      }
      let modeTag = 'embed-glass';
      if (accessible) {
        modeTag = 'embed-adapted';
      } else if (wantDark && !hostIsDark) {
        modeTag = 'embed-light-plate';
      } else if (!wantDark && hostIsDark) {
        modeTag = 'embed-dark-plate';
      }
      iframe.setAttribute('data-agy-el-media', modeTag);
      iframe.setAttribute('data-agy-el-media-sig', themeSig);
      adaptedMediaNodes.add(iframe);
    }

    function adaptMultimodalElements(activeEl, wantDark, scopeRoot) {
      const root = scopeRoot || document.body;
      if (!root || typeof root.querySelectorAll !== 'function') return;
      const themeSig = activeEl.key + ':' + activeEl.mode;
      const hostIsDark = detectHostIsDark();

      const iframes = root.querySelectorAll('iframe');
      for (let i = 0; i < iframes.length && i < 32; i++) {
        adaptSingleIframe(iframes[i], activeEl, wantDark, hostIsDark, themeSig);
      }

      const shadowHosts = root.querySelectorAll('agent-embed, [data-testid*="embed"], [data-testid*="artifact"], [data-testid*="preview"], [data-testid*="widget"], [data-testid="agent-response"] > div, [data-testid="turn-cards-container"] > div');
      for (let i = 0; i < shadowHosts.length && i < 80; i++) {
        const h = shadowHosts[i];
        if (!h || isOwnExtensionNode(h) || !h.shadowRoot) continue;
        if (h.getAttribute && h.getAttribute('data-agy-el-media-sig') === themeSig) continue;
        if (adaptAccessibleEmbedRoot(h.shadowRoot, window, activeEl, wantDark)) {
          h.setAttribute('data-agy-el-media', 'embed-adapted');
          h.setAttribute('data-agy-el-media-sig', themeSig);
          adaptedMediaNodes.add(h);
        }
      }

      const mediaScope =
        root === document.body
          ? document.querySelectorAll('[data-testid="autoscroll-viewport"] img, [data-testid="agent-response"] img, [data-testid="turn-cards-container"] img, [data-testid="user-message"] img, main img')
          : root.querySelectorAll('img');
      for (let i = 0; i < mediaScope.length && i < 64; i++) {
        adaptSingleImage(mediaScope[i], wantDark, themeSig);
      }

      if (wantDark) {
        const svgs =
          root === document.body
            ? document.querySelectorAll('[data-testid="autoscroll-viewport"] svg, [data-testid="agent-response"] svg, [data-testid="turn-cards-container"] svg, main svg')
            : root.querySelectorAll('svg');
        for (let i = 0; i < svgs.length && i < 48; i++) {
          const svg = svgs[i];
          if (!svg || isOwnExtensionNode(svg)) continue;
          if (svg.getAttribute && svg.getAttribute('data-agy-el-media-sig') === themeSig) continue;
          const r = svg.getBoundingClientRect ? svg.getBoundingClientRect() : null;
          if (!r || r.width < 110 || r.height < 64) continue;
          let darkShapeCount = 0;
          const shapes = svg.querySelectorAll
            ? svg.querySelectorAll('path, line, rect, circle, ellipse, polygon, polyline, text')
            : null;
          if (shapes && shapes.length) {
            for (let si = 0; si < shapes.length && si < 28 && darkShapeCount < 3; si++) {
              const sh = shapes[si];
              const fillAttr = (sh.getAttribute && sh.getAttribute('fill')) || '';
              const strokeAttr = (sh.getAttribute && sh.getAttribute('stroke')) || '';
              if (/^(?:#000|#000000|#111|#111111|#222|black)$/i.test(fillAttr) || /^(?:#000|#000000|#111|#111111|#222|black)$/i.test(strokeAttr)) {
                darkShapeCount++;
                continue;
              }
              try {
                const scs = window.getComputedStyle(sh);
                if (scs) {
                  const fInfo = scs.fill && scs.fill !== 'none' ? parseCssColorInfo(scs.fill) : null;
                  const sInfo = scs.stroke && scs.stroke !== 'none' ? parseCssColorInfo(scs.stroke) : null;
                  if ((fInfo && fInfo.a >= 0.3 && fInfo.lum < 0.34) || (sInfo && sInfo.a >= 0.3 && sInfo.lum < 0.34)) {
                    darkShapeCount++;
                  }
                }
              } catch (_) {}
            }
          }
          if (darkShapeCount >= 3) {
            svg.setAttribute('data-agy-el-media', 'light-plate');
            svg.setAttribute('data-agy-el-media-sig', themeSig);
            adaptedMediaNodes.add(svg);
          }
        }
      }
    }

    function harmonizeAddedNodes(mutations) {
      const activeEl = resolveTheme(settings.theme);
      if (!activeEl || !settings.syncUiPalette || !Array.isArray(mutations)) return;
      const vpW = (window.visualViewport && window.visualViewport.width) || window.innerWidth || 1280;
      const vpH = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 800;
      const wantDark = activeEl.mode !== 'light';
      const themeSig = activeEl.key + ':' + activeEl.mode;
      let budget = 220;

      for (let m = 0; m < mutations.length && budget > 0; m++) {
        const added = mutations[m] && mutations[m].addedNodes;
        if (!added || !added.length) continue;
        for (let i = 0; i < added.length && budget > 0; i++) {
          const node = added[i];
          if (!node || node.nodeType !== 1 || isOwnExtensionNode(node)) continue;
          const tag = (node.tagName || '').toLowerCase();
          if (tag === 'iframe') {
            adaptSingleIframe(node, activeEl, wantDark, detectHostIsDark(), themeSig);
            continue;
          }
          if (tag === 'img') {
            adaptSingleImage(node, wantDark, themeSig);
            continue;
          }
          if (node.querySelector && node.querySelector('iframe, agent-embed, img, svg')) {
            adaptMultimodalElements(activeEl, wantDark, node);
          }
          const role = (node.getAttribute && node.getAttribute('role')) || '';
          const cls = typeof node.className === 'string' ? node.className : '';
          const isOverlayCandidate =
            node.parentElement === document.body ||
            role === 'menu' ||
            role === 'listbox' ||
            role === 'dialog' ||
            (node.hasAttribute &&
              (node.hasAttribute('data-radix-popper-content-wrapper') ||
                node.hasAttribute('data-radix-menu-content') ||
                node.hasAttribute('data-radix-dialog-content') ||
                node.hasAttribute('data-radix-portal') ||
                node.hasAttribute('data-vaul-drawer') ||
                node.hasAttribute('vaul-drawer'))) ||
            /popover|dropdown|menu|dialog|modal|overlay|radix|cdk-overlay|settings|sheet|drawer|vaul/i.test(cls) ||
            Boolean(
              node.querySelector &&
                node.querySelector(
                  '[role="menu"], [role="listbox"], [role="dialog"], [data-radix-popper-content-wrapper], [data-vaul-drawer], [vaul-drawer]'
                )
            );
          if (!isOverlayCandidate) continue;

          if (harmonizeSingleElement(node, vpW, vpH, wantDark, true)) budget--;
          if (node.querySelectorAll && budget > 0) {
            const sub = node.querySelectorAll(HARMONIZE_NODE_SELECTOR);
            for (let j = 0; j < sub.length && budget > 0; j++) {
              if (harmonizeSingleElement(sub[j], vpW, vpH, wantDark, true)) budget--;
            }
          }
        }
      }
    }

    function tagSidebarTransparent(vpW, vpH, wantDark) {
      if (!document.body || typeof document.body.querySelectorAll !== 'function') return;
      const anchors = [];
      const seenAnchors = new Set();
      const pushAnchor = (el) => {
        if (!el || seenAnchors.has(el) || isOwnExtensionNode(el)) return;
        seenAnchors.add(el);
        anchors.push(el);
      };

      const directRails = document.body.querySelectorAll(
        'aside, nav, [role="navigation"], [role="complementary"], [data-sidebar], [data-slot*="sidebar"], [data-testid*="sidebar"]'
      );
      for (let i = 0; i < directRails.length && i < 24; i++) pushAnchor(directRails[i]);

      const leftItems = document.body.querySelectorAll('a, button');
      for (let i = 0; i < leftItems.length && i < 160; i++) {
        const it = leftItems[i];
        if (!it || isOwnExtensionNode(it) || !it.getBoundingClientRect) continue;
        const r = it.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || r.left > 140 || r.right > vpW * 0.45) continue;
        const txt = (it.textContent || '').trim();
        if (/^(?:\+\s*)?(?:new conversation|automations|plugins|remote control|settings|all conversations)$/i.test(txt)) {
          pushAnchor(it);
          if (anchors.length >= 28) break;
        }
      }

      const outerSidebars = new Set();
      for (let i = 0; i < anchors.length; i++) {
        let cur = anchors[i];
        const railChain = [];
        let steps = 0;
        while (cur && cur !== document.body && cur !== document.documentElement && steps < 12) {
          steps++;
          if (!isOwnExtensionNode(cur) && cur.getBoundingClientRect) {
            const r = cur.getBoundingClientRect();
            const role = (cur.getAttribute && cur.getAttribute('role')) || '';
            if (role !== 'dialog' && role !== 'menu') {
              if (r.width >= vpW * 0.72 && r.height >= vpH * 0.72) {
                cur.setAttribute('data-agy-el-transparent', '1');
                markedTransparentNodes.push(cur);
              } else if (
                r.width >= 140 &&
                r.width <= vpW * 0.48 &&
                r.height >= vpH * 0.55 &&
                (r.left <= 32 || r.right >= vpW - 32)
              ) {
                railChain.push(cur);
              }
            }
          }
          cur = cur.parentElement;
        }
        if (railChain.length > 0) {
          const outermost = railChain[railChain.length - 1];
          outermost.setAttribute('data-agy-el-surface', 'sidebar');
          recordHarmonizedNode(outermost);
          outerSidebars.add(outermost);
          for (let k = 0; k < railChain.length - 1; k++) {
            railChain[k].setAttribute('data-agy-el-surface', 'sidebar-inner');
            recordHarmonizedNode(railChain[k]);
          }
        }
      }

      outerSidebars.forEach((sb) => {
        if (!sb || typeof sb.querySelectorAll !== 'function') return;
        const all = sb.querySelectorAll('*');
        for (let i = 0; i < all.length && i < 450; i++) {
          const el = all[i];
          if (!el || isOwnExtensionNode(el)) continue;
          const tag = (el.tagName || '').toLowerCase();
          if (tag === 'svg' || tag === 'path' || tag === 'circle' || tag === 'rect' || tag === 'line' || tag === 'img' || tag === 'code') {
            continue;
          }
          const curSurf = el.getAttribute && el.getAttribute('data-agy-el-surface');
          if (curSurf === 'popover' || curSurf === 'dialog-card' || curSurf === 'sidebar-inner') continue;
          const cs = window.getComputedStyle(el);
          if (!cs) continue;
          const bgInfo = parseCssColorInfo(cs.backgroundColor);
          const hasGradient = cs.backgroundImage && cs.backgroundImage.indexOf('gradient(') !== -1;
          if (!hasGradient && (!bgInfo || bgInfo.a < 0.06 || bgInfo.sat > 0.22)) continue;
          const role = (el.getAttribute && el.getAttribute('role')) || '';
          if (role === 'dialog' || role === 'menu' || role === 'listbox') continue;
          const isRowCtrl = tag === 'button' || tag === 'a' || tag === 'input' || role === 'listitem' || role === 'button';
          if (isRowCtrl) {
            const tid = (el.getAttribute && el.getAttribute('data-testid')) || '';
            const isExplicitSelected =
              el.getAttribute &&
              (el.getAttribute('aria-current') === 'page' ||
                el.getAttribute('aria-selected') === 'true' ||
                el.getAttribute('data-active') === 'true');
            const isOpposingPill = Boolean(bgInfo && (wantDark ? bgInfo.lum > 0.46 : bgInfo.lum < 0.52 || bgInfo.lum > 0.94));
            const isNeutralHeaderBtn = tid === 'new-conversation-button' || tid === 'project-header';
            if ((isExplicitSelected || isOpposingPill) && !isNeutralHeaderBtn) {
              el.setAttribute('data-agy-el-surface', 'active-pill');
              recordHarmonizedNode(el);
            } else {
              el.setAttribute('data-agy-el-surface', 'sidebar-inner');
              recordHarmonizedNode(el);
            }
          } else {
            el.setAttribute('data-agy-el-surface', 'sidebar-inner');
            recordHarmonizedNode(el);
          }
        }
      });
    }

    function tagStageAncestorsTransparent(forceHarmonize) {
      const activeEl = resolveTheme(settings.theme);
      if (!activeEl || !settings.syncUiPalette) {
        clearTransparentTags();
        return;
      }
      const now = performance.now ? performance.now() : Date.now();
      if (!forceHarmonize && now - lastHarmonizeAt < 150) return;
      lastHarmonizeAt = now;

      const themeSig = activeEl.key + ':' + activeEl.mode;
      if (lastHarmonizeThemeSig && lastHarmonizeThemeSig !== themeSig) {
        clearTransparentTags();
      }
      lastHarmonizeThemeSig = themeSig;

      const anchor =
        document.querySelector('[data-testid="autoscroll-viewport"]') ||
        document.querySelector('[data-testid="turn-cards-container"]') ||
        document.querySelector('[data-testid="conversation-view"]') ||
        document.querySelector('[data-testid="session-chat-view"]') ||
        document.querySelector('main');
      if (anchor) {
        let cur = anchor;
        let steps = 0;
        while (cur && cur !== document.body && cur !== document.documentElement && steps < 10) {
          steps++;
          const tag = (cur.tagName || '').toLowerCase();
          const role = (cur.getAttribute && cur.getAttribute('role')) || '';
          const cls = typeof cur.className === 'string' ? cur.className : '';
          const isProtected =
            tag === 'aside' ||
            tag === 'nav' ||
            tag === 'header' ||
            role === 'dialog' ||
            role === 'menu' ||
            role === 'navigation' ||
            cls.indexOf('surface-composer') !== -1;
          if (!isProtected) {
            const rect = cur.getBoundingClientRect();
            if (rect.width >= window.innerWidth * 0.45 && rect.height >= window.innerHeight * 0.45) {
              cur.setAttribute('data-agy-el-transparent', '1');
              markedTransparentNodes.push(cur);
            }
          }
          cur = cur.parentElement;
        }
      }

      if (!document.body || typeof document.body.querySelectorAll !== 'function') return;
      const vpW = (window.visualViewport && window.visualViewport.width) || window.innerWidth || 1280;
      const vpH = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 800;
      const wantDark = activeEl.mode !== 'light';

      tagSidebarTransparent(vpW, vpH, wantDark);

      const nodes = document.body.querySelectorAll(HARMONIZE_NODE_SELECTOR);
      let processedVisible = 0;
      const maxVisible = 1400;
      for (let i = 0; i < nodes.length && processedVisible < maxVisible; i++) {
        if (harmonizeSingleElement(nodes[i], vpW, vpH, wantDark)) {
          processedVisible++;
        }
      }
      adaptMultimodalElements(activeEl, wantDark);
    }

    function getEffectiveScene() {
      if (settings.wallpaperMode === 'off') return 'off';
      if (settings.wallpaperMode === 'home') return 'home';
      if (settings.wallpaperMode === 'chat') return 'chat';
      return currentScene;
    }

    function syncBackdropRectAndAspect() {
      const vpW = (window.visualViewport && window.visualViewport.width) || window.innerWidth || 1280;
      const vpH = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 800;
      const isPortrait = vpW / Math.max(1, vpH) < 0.85;
      backdropEl.setAttribute('data-portrait', isPortrait ? 'true' : 'false');

      let hudLeft = 14;
      if (vpW >= 820) {
        const mainEl =
          document.querySelector('[data-testid="conversation-view"]') || document.querySelector('main');
        if (mainEl) {
          const r = mainEl.getBoundingClientRect();
          if (r.left >= 140 && r.left <= vpW * 0.45 && r.width >= vpW * 0.45) {
            hudLeft = Math.round(r.left) + 14;
          }
        }
      }
      // Always keep backdrop edge-to-edge full-viewport (zero vertical cutoff seams on mobile or desktop!)
      backdropEl.style.left = '0px';
      mobileHudEl.style.left = hudLeft + 'px';

      const stageRect = backdropEl.getBoundingClientRect ? backdropEl.getBoundingClientRect() : null;
      const stageW = Math.max(1, Math.round((stageRect && stageRect.width) || vpW));
      const stageH = Math.max(1, Math.round((stageRect && stageRect.height) || vpH));
      if (isPortrait) {
        const imgW = Math.max(stageW, Math.ceil(stageH * 1.3334));
        const focusX = 0.65;
        const clampedLeft = Math.min(0, Math.max(stageW - imgW, Math.round(stageW * 0.5 - imgW * focusX)));
        homeImg.style.width = imgW + 'px';
        homeImg.style.height = stageH + 'px';
        homeImg.style.left = clampedLeft + 'px';
        homeImg.style.top = '0px';
        homeImg.style.transform = 'none';
      } else {
        homeImg.style.width = '';
        homeImg.style.height = '';
        homeImg.style.left = '';
        homeImg.style.top = '';
        homeImg.style.transform = '';
      }

      const activeEl = resolveTheme(settings.theme);
      const effectiveScene = getEffectiveScene();
      const hasHomeArt = Boolean(activeEl && activeEl.wallpapers && activeEl.wallpapers.home);
      const settingsOpen = isSettingsOpen();
      const navListOpen = isNavListOccupyingViewport();
      const isReadingSurface = Boolean(!settingsOpen && (currentScene === 'chat' || navListOpen));
      backdropEl.setAttribute('data-reading', isReadingSurface ? 'true' : 'false');
      const showHud = Boolean(
        activeEl &&
          effectiveScene === 'home' &&
          !navListOpen &&
          !settingsOpen &&
          settings.wallpaperMode !== 'off' &&
          (isPortrait || !hasHomeArt)
      );
      mobileHudEl.setAttribute('data-show', showHud ? 'true' : 'false');
      procRenderer.resize();
    }

    function applyCssTokens(el) {
      const root = document.documentElement;
      const body = document.body;
      if (!el) {
        root.removeAttribute('data-agy-element');
        root.removeAttribute('data-agy-element-mode');
        root.removeAttribute('data-agy-element-ui');
        root.removeAttribute('data-agy-element-ctx');
        if (body && body.hasAttribute('data-agy-theme-owner')) {
          body.removeAttribute('data-agy-theme');
          body.removeAttribute('data-agy-theme-owner');
        }
        syncThemeColorMeta(null);
        clearTransparentTags();
        return;
      }

      const s = el.seeds;
      const p = el.palette;
      const isLight = el.mode === 'light';
      const mutedInk = colorToRgba(s.foreground, isLight ? 0.74 : 0.80);
      const linkInk = isLight
        ? '#1D4ED8'
        : el.key === 'neon'
          ? '#F9A8D4'
          : el.key === 'christmas'
            ? '#FDE047'
            : '#8EC5FF';
      const codeInk = isLight ? '#1E3A8A' : '#FDE6A8';
      const codePillBg = isLight ? 'rgba(222, 232, 248, 0.94)' : colorToRgba(s.background, 0.88);
      const readScrim = isLight
        ? 'linear-gradient(180deg, ' +
          colorToRgba(s.background, 0.62) +
          ' 0%, ' +
          colorToRgba(s.background, 0.48) +
          ' 48%, ' +
          colorToRgba(s.background, 0.66) +
          ' 100%)'
        : 'linear-gradient(180deg, ' +
          colorToRgba(s.background, 0.50) +
          ' 0%, ' +
          colorToRgba(s.background, 0.38) +
          ' 48%, ' +
          colorToRgba(s.background, 0.56) +
          ' 100%)';
      const sidebarGlassVal = colorToRgba(s.sidebar, isLight ? 0.16 : 0.10);
      const vars = {
        '--agy-el-bg': s.background,
        '--agy-el-fg': s.foreground,
        '--agy-el-link': linkInk,
        '--agy-el-code-ink': codeInk,
        '--agy-el-code-pill-bg': codePillBg,
        '--agy-el-read-scrim': readScrim,
        '--agy-el-primary': s.primary,
        '--agy-el-primary-fg': s.primaryForeground,
        '--agy-el-sidebar': s.sidebar,
        '--agy-el-sidebar-strong': s.sidebarStrong,
        '--agy-el-card': s.card,
        '--agy-el-card-strong': s.cardStrong,
        '--agy-el-home-glow': s.homeGlow,
        '--agy-el-border': s.border,
        '--agy-el-border-strong': s.borderStrong,
        '--agy-el-card-border': s.cardBorder,
        '--agy-el-card-border-strong': s.cardBorderStrong,
        '--agy-el-success': s.success,
        '--agy-el-warning': s.warning,
        '--agy-el-error': s.error,
        '--agy-el-brand': p.brand,
        '--agy-el-accent': p.accent,
        '--agy-el-secondary': p.secondary,
        '--agy-el-spectrum': p.spectrum,
        '--agy-el-rim': p.rim,
        '--agy-el-card-glass': p.cardGlass,
        '--agy-el-card-strong-glass': p.cardStrongGlass,
        '--agy-el-dialog-glass': colorToRgba(s.card, isLight ? 0.78 : 0.76),
        '--agy-el-sidebar-glass': sidebarGlassVal,
        '--sidebar': sidebarGlassVal,
        '--sidebar-background': sidebarGlassVal,
        '--agy-el-toolbar-glass': colorToRgba(s.sidebar, isLight ? 0.44 : 0.36),
        '--agy-el-row-glass': colorToRgba(s.card, isLight ? 0.36 : 0.28),
        '--agy-el-code-glass': p.codeGlass,
        '--agy-el-popover-bg': p.popoverBg,
        '--agy-el-muted': mutedInk,
      };
      for (const k of Object.keys(vars)) {
        root.style.setProperty(k, vars[k]);
      }

      root.setAttribute('data-agy-element', el.key);
      root.setAttribute('data-agy-element-mode', el.mode);
      root.setAttribute('data-agy-element-ui', settings.syncUiPalette ? '1' : '0');
      root.setAttribute('data-agy-element-ctx', settings.syncContextAccent ? '1' : '0');
      if (body && body.hasAttribute('data-agy-theme-owner')) {
        body.removeAttribute('data-agy-theme');
        body.removeAttribute('data-agy-theme-owner');
      }
      syncThemeColorMeta(s.background);

      hudNum.textContent = el.num;
      hudSym.textContent = el.symbol;
      hudMass.textContent = el.mass;
      hudCfg.textContent = el.config;
      hudSub.textContent = el.spectrumLabel;
    }

    const imgRetryCount = new Map();
    function bindWallpaperImgRetry(imgEl, layerEl, getFileAndOpacity) {
      if (!imgEl || !imgEl.addEventListener) return;
      imgEl.addEventListener('error', () => {
        if (destroyed) return;
        const info = getFileAndOpacity();
        if (!info || !info.file) return;
        const prev = imgRetryCount.get(info.file) || 0;
        if (prev >= 3) return;
        imgRetryCount.set(info.file, prev + 1);
        svgBlobUrlCache.delete(info.file);
        const seq = activeLoadSeq;
        window.setTimeout(() => {
          if (destroyed || seq !== activeLoadSeq) return;
          loadSvgAssetUrl(info.file, true).then((url) => {
            if (destroyed || seq !== activeLoadSeq || !url) return;
            imgEl.src = url;
            const mul = clamp(Number(settings.wallpaperOpacity) || 1, 0.35, 1.0);
            layerEl.style.opacity = String((info.opacity * mul).toFixed(3));
          });
        }, (prev + 1) * 900);
      });
    }
    bindWallpaperImgRetry(homeImg, homeLayer, () => {
      const a = resolveTheme(settings.theme);
      return a && a.wallpapers ? { file: a.wallpapers.home, opacity: a.wallpapers.homeOpacity || 0.92 } : null;
    });
    bindWallpaperImgRetry(chatImg, chatLayer, () => {
      const a = resolveTheme(settings.theme);
      return a && a.wallpapers ? { file: a.wallpapers.chat, opacity: a.wallpapers.chatOpacity || 0.95 } : null;
    });
    bindWallpaperImgRetry(chatColImg, chatColLayer, () => {
      const a = resolveTheme(settings.theme);
      return a && a.wallpapers ? { file: a.wallpapers.chatColumn, opacity: a.wallpapers.chatColumnOpacity || 0.92 } : null;
    });

    function updateWallpapers() {
      const el = resolveTheme(settings.theme);
      const effectiveScene = getEffectiveScene();

      if (!el || effectiveScene === 'off') {
        backdropEl.setAttribute('data-hidden', 'true');
        homeLayer.style.opacity = '0';
        chatLayer.style.opacity = '0';
        chatColLayer.style.opacity = '0';
        mobileHudEl.setAttribute('data-show', 'false');
        procRenderer.configure(null, 'none', false, 1, true);
        return;
      }

      backdropEl.setAttribute('data-hidden', 'false');
      const mul = clamp(Number(settings.wallpaperOpacity) || 1, 0.35, 1.0);
      const seq = ++activeLoadSeq;

      const wantHome = effectiveScene === 'home';
      const wantChat = effectiveScene === 'chat';
      const wp = el.wallpapers || {};

      // Procedural canvas effect (for Agent custom themes or layered effects)
      const procEffect = wantHome ? wp.bgEffect || 'none' : wp.chatEffect || 'none';
      procRenderer.configure(el, procEffect, wantChat, mul, isReducedMotionPreferred(settings));

      if (wantHome) {
        if (wp.home) {
          loadSvgAssetUrl(wp.home).then((url) => {
            if (destroyed || seq !== activeLoadSeq) return;
            if (homeImg.src !== url) homeImg.src = url;
            homeLayer.style.opacity = String(((wp.homeOpacity || 0.92) * mul).toFixed(3));
          });
        } else {
          homeLayer.style.opacity = '0';
        }
        chatLayer.style.opacity = '0';
        chatColLayer.style.opacity = '0';
      } else if (wantChat) {
        homeLayer.style.opacity = '0';
        if (wp.chat) {
          loadSvgAssetUrl(wp.chat).then((url) => {
            if (destroyed || seq !== activeLoadSeq) return;
            if (chatImg.src !== url) chatImg.src = url;
            chatLayer.style.opacity = String(((wp.chatOpacity || 0.95) * mul).toFixed(3));
          });
        } else {
          chatLayer.style.opacity = '0';
        }
        if (settings.showChatColumnEmblem && wp.chatColumn) {
          loadSvgAssetUrl(wp.chatColumn).then((url) => {
            if (destroyed || seq !== activeLoadSeq) return;
            if (chatColImg.src !== url) chatColImg.src = url;
            chatColLayer.style.opacity = String(((wp.chatColumnOpacity || 0.92) * mul).toFixed(3));
          });
        } else {
          chatColLayer.style.opacity = '0';
        }
      }

      if (wantHome && wp.chat) {
        loadSvgAssetUrl(wp.chat);
        if (settings.showChatColumnEmblem && wp.chatColumn) loadSvgAssetUrl(wp.chatColumn);
      } else if (wantChat && wp.home) {
        loadSvgAssetUrl(wp.home);
      }

      syncBackdropRectAndAspect();
    }

    function updateMiniPetVisuals() {
      const el = resolveTheme(settings.theme);
      const show = Boolean(settings.showMiniPet && el);
      miniPetEl.setAttribute('data-show', show ? 'true' : 'false');
      if (!show) return;

      const sheetUrl = getCatgirlSheetUrl();
      if (petSpriteEl.getAttribute('data-sheet') !== sheetUrl) {
        petSpriteEl.setAttribute('data-sheet', sheetUrl);
        petSpriteEl.style.backgroundImage = 'url("' + sheetUrl.replace(/"/g, '') + '")';
      }

      const busy = detectAgentBusy();
      const recentTap = Date.now() - petLastTapAt < 4500;
      const poseNames = ['Idle', 'Happy', 'Thinking', 'Pout', 'Napping', 'Spin'];
      let pose = petPoseIndex;
      if (!recentTap) {
        if (busy) pose = 2;
        else if (currentScene === 'home') pose = 0;
        else pose = 1;
      }
      petSpriteEl.style.backgroundPosition = -pose * 68 + 'px 0px';

      const ctx = readContextPercent();
      petModeText.textContent = (busy ? 'Working' : 'Auto') + ' · ' + poseNames[pose];
      petCtxText.textContent = ctx.percent + '%';
      petBarFill.style.width = Math.max(4, Math.min(100, ctx.percent)) + '%';
    }

    function updateFabVisuals() {
      const el = resolveTheme(settings.theme);
      fabBtn.style.display = settings.showFloatingTrigger ? 'flex' : 'none';
      if (el) {
        fabLabel.textContent = el.num + ' ' + el.symbol;
      } else {
        fabLabel.textContent = 'Elements';
      }
    }

    // 6.5 Live Agent /theme Code Block Scanner + Action Bar + Auto-Apply
    function mountAgentThemeBar(preEl, themeObj, sig) {
      if (!preEl || !preEl.parentElement) return;
      const existing = preEl.previousElementSibling;
      if (existing && existing.getAttribute('data-agy-theme-bar') === sig) return;
      if (existing && existing.hasAttribute('data-agy-theme-bar')) existing.remove();

      const swatches = [
        themeObj.seeds.background,
        themeObj.seeds.card,
        themeObj.seeds.primary,
        themeObj.palette.brand,
      ].map((c) => createEl('span', { className: 'agy-el-swatch', style: { background: c } }));

      const isSaved = Boolean(customThemes[themeObj.key]);
      const saveBtn = createEl('button', {
        type: 'button',
        className: 'agy-el-abtn',
        textContent: isSaved ? tr(settings, 'savedBtn') : tr(settings, 'saveBtn'),
        onClick: () => {
          customThemes[themeObj.key] = themeObj;
          persistCustomThemeMap(customThemes);
          saveBtn.textContent = tr(settings, 'savedBtn');
          showToast(tr(settings, 'savedToast') + themeObj.label);
        },
      });

      const bar = createEl(
        'div',
        {
          className: 'agy-el-agent-bar',
          'data-agy-theme-bar': sig,
        },
        [
          createEl('div', { className: 'agy-el-agent-meta' }, [
            createEl('span', { className: 'agy-el-swatches' }, swatches),
            createEl('span', {
              textContent:
                '✦ ' +
                themeObj.label +
                ' · ' +
                (themeObj.mode === 'light' ? tr(settings, 'modeLight') : tr(settings, 'modeDark')) +
                (themeObj.wallpapers.bgEffect !== 'none' ? ' · ' + themeObj.wallpapers.bgEffect : ''),
            }),
          ]),
          createEl('div', { className: 'agy-el-agent-btns' }, [
            createEl('button', {
              type: 'button',
              className: 'agy-el-abtn primary',
              textContent: tr(settings, 'applyBtn'),
              onClick: () => applyCustomAgentTheme(themeObj, false),
            }),
            saveBtn,
            createEl('button', {
              type: 'button',
              className: 'agy-el-abtn',
              textContent: tr(settings, 'copyBtn'),
              onClick: () => {
                try {
                  navigator.clipboard && navigator.clipboard.writeText(themeObj.rawJson);
                  showToast(tr(settings, 'copiedToast'));
                } catch (_) {}
              },
            }),
          ]),
        ]
      );
      preEl.parentElement.insertBefore(bar, preEl);
    }

    function scanAgentThemeBlocks(isInitial) {
      if (destroyed) return;
      const codeNodes = document.querySelectorAll(
        '[data-testid="agent-response"] pre code, [data-testid="planner-response-text"] pre code, main pre code'
      );
      const busy = detectAgentBusy();
      for (let i = 0; i < codeNodes.length; i++) {
        const codeEl = codeNodes[i];
        const raw = codeEl.textContent || '';
        if (raw.indexOf('$agyTheme') === -1 && raw.indexOf('"seeds"') === -1) continue;
        const parsed = parseAndNormalizeAgentTheme(raw);
        if (!parsed) continue;

        const sig = parsed.key + ':' + parsed.rawJson.length + ':' + parsed.palette.brand;
        const preEl = codeEl.closest('pre');
        if (preEl) mountAgentThemeBar(preEl, parsed, sig);

        if (isInitial) {
          seenAutoApplySigs.add(sig);
          continue;
        }
        if (settings.agentAutoApply && !seenAutoApplySigs.has(sig) && !busy) {
          if (!pendingAutoApplyTimers.has(sig)) {
            const tid = window.setTimeout(() => {
              pendingAutoApplyTimers.delete(sig);
              if (destroyed || seenAutoApplySigs.has(sig)) return;
              const latest = parseAndNormalizeAgentTheme(codeEl.textContent || '');
              if (!latest) return;
              seenAutoApplySigs.add(sig);
              applyCustomAgentTheme(latest, true);
            }, 380);
            pendingAutoApplyTimers.set(sig, tid);
          }
        }
      }
      if (isInitial) initialAgentScanDone = true;
    }

    const antiFoldCtrl = createChatAntiFoldController(settings);

    function applyAll() {
      injectStyles();
      mountRoots();
      try {
        antiFoldCtrl.setEnabled(settings.antiFoldHistory !== false);
      } catch (_) {}
      const el = resolveTheme(settings.theme);
      applyCssTokens(el);
      try {
        tagStageAncestorsTransparent(true);
      } catch (_) {}
      updateWallpapers();
      updateFabVisuals();
      updateMiniPetVisuals();
    }

    function refreshScene(forceHarmonize) {
      if (destroyed) return;
      injectStyles();
      mountRoots();
      const next = detectScene();
      if (next !== currentScene) {
        currentScene = next;
        updateWallpapers();
      }
      try {
        tagStageAncestorsTransparent(Boolean(forceHarmonize));
      } catch (_) {}
      syncBackdropRectAndAspect();
      updateMiniPetVisuals();
      scanAgentThemeBlocks(!initialAgentScanDone);
    }

    // ============================================================================
    // 7. Interactive Compact 2-Tab Bilingual Switcher Popover
    // ============================================================================
    let popEl = null;
    let currentTab = 'theme';

    function closePopover() {
      if (popEl) {
        popEl.remove();
        popEl = null;
      }
      fabBtn.removeAttribute('data-open');
      document.removeEventListener('pointerdown', onOutsideClick, true);
    }

    function reopenPopover() {
      closePopover();
      openPopover();
    }

    function onOutsideClick(ev) {
      if (!popEl) return;
      if (popEl.contains(ev.target) || fabBtn.contains(ev.target)) return;
      closePopover();
    }

    function createStarburstMark() {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('width', '13');
      svg.setAttribute('height', '13');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const rays = [
        [8, 1.5, 8, 5.2],
        [8, 10.8, 8, 14.5],
        [1.5, 8, 5.2, 8],
        [10.8, 8, 14.5, 8],
        [3.4, 3.4, 6, 6],
        [10, 10, 12.6, 12.6],
        [12.6, 3.4, 10, 6],
        [6, 10, 3.4, 12.6],
      ];
      for (let i = 0; i < rays.length; i++) {
        const line = document.createElementNS(ns, 'line');
        line.setAttribute('x1', String(rays[i][0]));
        line.setAttribute('y1', String(rays[i][1]));
        line.setAttribute('x2', String(rays[i][2]));
        line.setAttribute('y2', String(rays[i][3]));
        line.setAttribute('stroke', 'currentColor');
        line.setAttribute('stroke-width', '1.75');
        line.setAttribute('stroke-linecap', 'round');
        svg.appendChild(line);
      }
      return svg;
    }

    function createMicroBadge(glyph, bg) {
      return createEl('span', {
        className: 'agy-el-badge',
        textContent: glyph,
        style: { background: bg },
      });
    }

    function createSectionHeader(label, countText) {
      const kids = [createEl('span', { textContent: label })];
      if (countText !== undefined && countText !== null && countText !== '') {
        kids.push(createEl('span', { className: 'agy-el-sec-count', textContent: String(countText) }));
      }
      return createEl('div', { className: 'agy-el-sec-hd' }, kids);
    }

    function createDotMatrixMeter(percent) {
      const eq = createEl('div', { className: 'agy-el-dot-eq', 'aria-hidden': 'true' });
      const cols = 16;
      const rows = 5;
      const activeCols = Math.max(1, Math.min(cols, Math.round((clamp(percent, 0, 100) / 100) * cols)));
      const profile = [2, 2, 3, 2, 3, 4, 3, 5, 4, 5, 4, 3, 3, 4, 3, 2];
      for (let c = 0; c < cols; c++) {
        const colEl = createEl('div', { className: 'agy-el-dot-col' });
        const lit = c < activeCols;
        const isCrest = lit && c >= Math.max(0, activeCols - 3);
        const colH = lit ? Math.min(rows, Math.max(2, profile[c] + (isCrest ? 1 : 0))) : Math.min(3, profile[c]);
        for (let r = 0; r < rows; r++) {
          const dot = createEl('span', { className: 'agy-el-dot' });
          if (r < colH && lit) {
            dot.setAttribute(isCrest ? 'data-peak' : 'data-on', '1');
          } else if (r >= colH) {
            dot.style.opacity = '0.28';
          }
          colEl.appendChild(dot);
        }
        eq.appendChild(colEl);
      }
      return eq;
    }

    function makeToggleRow(label, key, badgeGlyph, badgeBg) {
      const cb = createEl('input', { type: 'checkbox', className: 'agy-el-switch' });
      cb.checked = Boolean(settings[key]);
      cb.addEventListener('change', () => {
        settings[key] = cb.checked;
        saveSettings(settings);
        applyAll();
      });
      const leftKids = [];
      if (badgeGlyph) leftKids.push(createMicroBadge(badgeGlyph, badgeBg || '#3b82f6'));
      leftKids.push(createEl('span', { textContent: label }));
      return createEl('label', { className: 'agy-el-row' }, [
        createEl('span', { className: 'agy-el-row-lbl' }, leftKids),
        cb,
      ]);
    }

    function openPopover() {
      if (popEl) {
        closePopover();
        return;
      }
      fabBtn.setAttribute('data-open', 'true');
      const ctx = readContextPercent();
      const effScene = getEffectiveScene();
      const activeThemeObj = resolveTheme(settings.theme);
      const lang = resolveLang(settings);
      const t = (k) => tr(settings, k);

      const header = createEl('div', { className: 'agy-el-pop-hd' }, [
        createEl('div', { className: 'agy-el-brand' }, [
          createEl('span', { className: 'agy-el-brand-mark' }, [createStarburstMark()]),
          createEl('span', { className: 'agy-el-brand-title', textContent: t('title') }),
        ]),
        createEl('div', { style: { display: 'flex', alignItems: 'center', gap: '5px' } }, [
          createEl('button', {
            type: 'button',
            className: 'agy-el-icon-btn',
            textContent: t('langSwitch'),
            title: lang === 'zh' ? 'Switch to English' : '切换为简体中文',
            onClick: () => {
              settings.lang = lang === 'zh' ? 'en' : 'zh';
              saveSettings(settings);
              applyAll();
              reopenPopover();
            },
          }),
          createEl('button', {
            type: 'button',
            className: 'agy-el-icon-btn',
            textContent: '✕',
            'aria-label': 'Close',
            onClick: closePopover,
          }),
        ]),
      ]);

      const tabBar = createEl('div', { className: 'agy-el-tabs' }, [
        createEl('button', {
          type: 'button',
          className: 'agy-el-tab',
          textContent: t('tabTheme'),
          'data-active': currentTab === 'theme' ? 'true' : 'false',
          onClick: () => {
            if (currentTab === 'theme') return;
            currentTab = 'theme';
            reopenPopover();
          },
        }),
        createEl('button', {
          type: 'button',
          className: 'agy-el-tab',
          textContent: t('tabOptions'),
          'data-active': currentTab === 'options' ? 'true' : 'false',
          onClick: () => {
            if (currentTab === 'options') return;
            currentTab = 'options';
            reopenPopover();
          },
        }),
      ]);

      const popChildren = [header, tabBar];

      if (currentTab === 'theme') {
        const tileGrid = createEl('div', { className: 'agy-el-grid' });
        for (let i = 0; i < ELEMENT_ORDER.length; i++) {
          const key = ELEMENT_ORDER[i];
          const info = ELEMENTS[key];
          tileGrid.appendChild(
            createEl(
              'button',
              {
                type: 'button',
                className: 'agy-el-tile-btn',
                'data-active': settings.theme === key ? 'true' : 'false',
                style: { '--tile-accent': info.palette.brand },
                onClick: () => {
                  settings.solarAuto = false;
                  settings.theme = key;
                  saveSettings(settings);
                  applyAll();
                  reopenPopover();
                },
              },
              [
                createEl('span', {
                  className: 'agy-el-tile-num',
                  textContent: info.num + ' · ' + (info.mode === 'light' ? t('modeLight') : t('modeDark')),
                }),
                createEl('span', {
                  className: 'agy-el-tile-sym',
                  textContent: key === 'christmas' ? '🎄 ' + info.symbol : info.symbol,
                }),
                createEl('span', {
                  className: 'agy-el-tile-name',
                  textContent: lang === 'zh' ? info.cnLabel : info.shortLabel,
                }),
                createEl('div', { className: 'agy-el-tile-bar', style: { background: info.palette.spectrum } }),
              ]
            )
          );
        }
        popChildren.push(tileGrid);

        // Solar Auto Day/Night toggle + live timezone sunrise/sunset schedule card
        const solarToggleInput = createEl('input', {
          type: 'checkbox',
          className: 'agy-el-switch',
        });
        solarToggleInput.checked = Boolean(settings.solarAuto);
        solarToggleInput.addEventListener('change', () => {
          settings.solarAuto = solarToggleInput.checked;
          if (settings.solarAuto) applySolarToSettings(settings);
          saveSettings(settings);
          applyAll();
          reopenPopover();
        });
        const solarRow = createEl('label', { className: 'agy-el-row' }, [
          createEl('span', { className: 'agy-el-row-lbl' }, [
            createMicroBadge('☀', '#f59e0b'),
            createEl('span', { textContent: t('solarToggle') }),
          ]),
          solarToggleInput,
        ]);

        if (settings.solarAuto) {
          const solarInfo = computeSolarSchedule(new Date());
          const phaseLabel = solarInfo.isDay ? t('solarDayNow') : t('solarNightNow');
          const nightPills = createEl('div', { className: 'agy-el-pills', style: { flex: '1', margin: '0' } });
          const nightOpts = [
            { label: lang === 'zh' ? '06 碳' : 'Carbon', value: 'carbon' },
            { label: lang === 'zh' ? '10 氖' : 'Neon', value: 'neon' },
            { label: lang === 'zh' ? '🎄 圣诞' : 'Xmas', value: 'christmas' },
          ];
          for (let i = 0; i < nightOpts.length; i++) {
            const no = nightOpts[i];
            nightPills.appendChild(
              createEl('button', {
                type: 'button',
                className: 'agy-el-pill',
                textContent: no.label,
                'data-active': (settings.solarNightTheme || 'carbon') === no.value ? 'true' : 'false',
                onClick: () => {
                  settings.solarNightTheme = no.value;
                  applySolarToSettings(settings);
                  saveSettings(settings);
                  applyAll();
                  reopenPopover();
                },
              })
            );
          }
          popChildren.push(
            createEl('div', { className: 'agy-el-card-group' }, [solarRow]),
            createEl('div', { className: 'agy-el-solar-card' }, [
              createEl('div', { className: 'agy-el-solar-top' }, [
                createEl('span', {
                  className: 'agy-el-solar-meta',
                  textContent: solarInfo.tz,
                  style: { fontWeight: '600' },
                }),
                createEl('span', { className: 'agy-el-soft-pill', textContent: phaseLabel }),
              ]),
              createEl('div', {
                className: 'agy-el-solar-meta',
                textContent: '☀ ' + solarInfo.sunriseText + '  →  ☾ ' + solarInfo.sunsetText,
              }),
              createEl('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
                createEl('span', {
                  textContent: t('solarNightPick'),
                  style: { fontSize: '10.5px', color: 'var(--agy-pop-muted)', flexShrink: '0' },
                }),
                nightPills,
              ]),
            ])
          );
        }

        const customKeys = Object.keys(customThemes);
        if (customKeys.length > 0) {
          popChildren.push(createSectionHeader(t('customLib'), customKeys.length));
          const listEl = createEl('div', { className: 'agy-el-custom-list' });
          for (let i = 0; i < customKeys.length; i++) {
            const ck = customKeys[i];
            const ct = customThemes[ck];
            listEl.appendChild(
              createEl(
                'div',
                {
                  className: 'agy-el-custom-chip',
                  'data-active': settings.theme === ck ? 'true' : 'false',
                  onClick: () => {
                    settings.solarAuto = false;
                    settings.theme = ck;
                    saveSettings(settings);
                    applyAll();
                    reopenPopover();
                  },
                },
                [
                  createEl('span', { className: 'agy-el-swatch', style: { background: ct.palette.brand } }),
                  createEl('span', { textContent: ct.label }),
                  createEl('button', {
                    type: 'button',
                    className: 'agy-el-chip-del',
                    textContent: '×',
                    title: t('delTheme'),
                    onClick: (ev) => {
                      ev.stopPropagation();
                      delete customThemes[ck];
                      persistCustomThemeMap(customThemes);
                      if (settings.theme === ck) {
                        settings.theme = 'carbon';
                        saveSettings(settings);
                        applyAll();
                      }
                      reopenPopover();
                    },
                  }),
                ]
              )
            );
          }
          popChildren.push(listEl);
        }

        const themeRows = [];
        if (!settings.solarAuto) themeRows.push(solarRow);
        themeRows.push(
          makeToggleRow(t('syncUi'), 'syncUiPalette', '◈', '#3b82f6'),
          makeToggleRow(t('antiFold'), 'antiFoldHistory', '≡', '#10b981'),
          makeToggleRow(t('autoApply'), 'agentAutoApply', '⚡', '#8b5cf6')
        );

        popChildren.push(
          createEl('div', { className: 'agy-el-prompt-row' }, [
            createEl('button', {
              type: 'button',
              className: 'agy-el-prompt-btn',
              textContent: t('genTheme'),
              onClick: () => {
                const res = insertPromptIntoComposer(buildAgentThemePrompt(activeThemeObj, false, lang));
                closePopover();
                showToast(res === 'inserted' ? t('promptInserted') : t('promptCopied'));
              },
            }),
            createEl('button', {
              type: 'button',
              className: 'agy-el-prompt-btn',
              textContent: t('tweakTheme'),
              onClick: () => {
                const res = insertPromptIntoComposer(buildAgentThemePrompt(activeThemeObj, true, lang));
                closePopover();
                showToast(res === 'inserted' ? t('tweakInserted') : t('tweakCopied'));
              },
            }),
          ]),
          createEl('div', { className: 'agy-el-card-group' }, themeRows)
        );
      } else {
        const sceneDesc = effScene === 'home' ? t('sceneHome') : effScene === 'chat' ? t('sceneChat') : t('sceneOff');
        const modeOpts = [
          { label: t('wpAuto'), value: 'auto' },
          { label: t('wpHome'), value: 'home' },
          { label: t('wpChat'), value: 'chat' },
          { label: t('wpOff'), value: 'off' },
        ];
        const modePills = createEl('div', { className: 'agy-el-pills' });
        const modeBtns = [];
        for (let i = 0; i < modeOpts.length; i++) {
          const opt = modeOpts[i];
          const b = createEl('button', {
            type: 'button',
            className: 'agy-el-pill',
            textContent: opt.label,
            'data-active': settings.wallpaperMode === opt.value ? 'true' : 'false',
            onClick: () => {
              settings.wallpaperMode = opt.value;
              saveSettings(settings);
              for (let j = 0; j < modeBtns.length; j++) {
                modeBtns[j].setAttribute('data-active', modeBtns[j] === b ? 'true' : 'false');
              }
              applyAll();
            },
          });
          modeBtns.push(b);
          modePills.appendChild(b);
        }

        const opacityValEl = createEl('span', {
          textContent: Math.round(settings.wallpaperOpacity * 100) + '%',
          style: { fontSize: '11px', color: 'var(--agy-pop-muted)', fontVariantNumeric: 'tabular-nums', marginRight: '6px' },
        });
        const opacityRange = createEl('input', {
          type: 'range',
          className: 'agy-el-range',
          min: '0.4',
          max: '1',
          step: '0.05',
          value: String(settings.wallpaperOpacity),
        });
        opacityRange.addEventListener('input', () => {
          settings.wallpaperOpacity = clamp(Number.parseFloat(opacityRange.value), 0.4, 1.0);
          opacityValEl.textContent = Math.round(settings.wallpaperOpacity * 100) + '%';
          saveSettings(settings);
          updateWallpapers();
        });

        popChildren.push(
          createEl('div', { className: 'agy-el-hero-card' }, [
            createEl('div', { className: 'agy-el-hero-top' }, [
              createEl('div', { className: 'agy-el-hero-title' }, [
                createMicroBadge('✦', 'var(--agy-pop-accent)'),
                createEl('span', { textContent: t('ctxSpectrum').replace(/[:：]\s*$/, '') }),
              ]),
              createEl('span', { className: 'agy-el-soft-pill', textContent: sceneDesc }),
            ]),
            createEl('div', {}, [
              createEl('div', { className: 'agy-el-hero-num', textContent: ctx.percent + '%' }),
              createEl('div', { className: 'agy-el-hero-sub', textContent: ctx.detail }),
            ]),
            createDotMatrixMeter(ctx.percent),
            createEl('div', { className: 'agy-el-hero-foot' }, [
              createEl('span', { textContent: activeThemeObj ? activeThemeObj.shortLabel : 'Default' }),
              createEl('span', { textContent: Math.round(settings.wallpaperOpacity * 100) + '%' }),
            ]),
          ]),
          createSectionHeader(t('wpPolicy')),
          modePills,
          createEl('div', { className: 'agy-el-card-group' }, [
            createEl('div', { className: 'agy-el-row' }, [
              createEl('span', { className: 'agy-el-row-lbl' }, [
                createMicroBadge('◐', '#0ea5e9'),
                createEl('span', { textContent: t('wpOpacity') }),
              ]),
              createEl('div', { style: { display: 'flex', alignItems: 'center' } }, [opacityValEl, opacityRange]),
            ]),
            makeToggleRow(t('chatEmblem'), 'showChatColumnEmblem', '❖', '#6366f1'),
            makeToggleRow(t('syncCtx'), 'syncContextAccent', '◎', '#10b981'),
            makeToggleRow(t('miniPet'), 'showMiniPet', '🐱', '#f97316'),
          ])
        );
      }

      popChildren.push(
        createEl('div', { className: 'agy-el-foot' }, [
          createEl('span', { textContent: 'Art: @OrangeOrcaDraws' }),
          createEl('button', {
            type: 'button',
            className: 'agy-el-reset-btn',
            textContent: settings.theme === 'off' ? t('resetOff') : t('resetOn'),
            onClick: () => {
              settings.theme = 'off';
              saveSettings(settings);
              applyAll();
              closePopover();
            },
          }),
        ])
      );

      const vpW = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
      const useSheet = vpW <= 480;

      popEl = createEl(
        'div',
        {
          className: 'agy-el-popover',
          'data-sheet': useSheet ? 'true' : 'false',
        },
        popChildren
      );

      document.body.appendChild(popEl);
      window.setTimeout(() => {
        document.addEventListener('pointerdown', onOutsideClick, true);
      }, 0);
    }

    fabBtn.addEventListener('click', openPopover);

    // ============================================================================
    // 8. SPA & Viewport Observers (Zero-Flash Popover + Cold-Start Stability)
    // ============================================================================
    let scanTimer = null;
    function scheduleRefresh(force) {
      if (destroyed) return;
      if (force) {
        if (scanTimer !== null) {
          window.clearTimeout(scanTimer);
          scanTimer = null;
        }
        refreshScene(true);
        return;
      }
      if (scanTimer !== null) return;
      scanTimer = window.setTimeout(() => {
        scanTimer = null;
        refreshScene(false);
      }, 90);
    }

    installResizePerfListeners();
    const onResizeSettle = () => {
      if (!destroyed) {
        syncBackdropRectAndAspect();
        scheduleRefresh(false);
      }
    };
    resizePerfState.onSettleCbs.add(onResizeSettle);

    const mo = new MutationObserver((mutations) => {
      if (isLayoutResizing()) return;
      try {
        if (mutations && mutations.length) {
          harmonizeAddedNodes(mutations);
          antiFoldCtrl.onChatMutation();
        }
      } catch (_) {}
      scheduleRefresh(false);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });

    let stageResizeTimer = null;
    const onResize = () => {
      if (destroyed) return;
      pulseLayoutResizing(220);
      if (stageResizeTimer !== null) window.clearTimeout(stageResizeTimer);
      stageResizeTimer = window.setTimeout(() => {
        stageResizeTimer = null;
        if (!destroyed) syncBackdropRectAndAspect();
      }, 160);
    };
    let scrollTimer = null;
    const onScroll = () => {
      if (destroyed || scrollTimer !== null || isLayoutResizing()) return;
      scrollTimer = window.setTimeout(() => {
        scrollTimer = null;
        if (isLayoutResizing()) return;
        if (!destroyed) tagStageAncestorsTransparent(false);
      }, 110);
    };
    const onOnline = () => {
      if (destroyed) return;
      imgRetryCount.clear();
      applyAll();
    };
    const onRouteChange = () => {
      try {
        antiFoldCtrl.onRouteChange();
      } catch (_) {}
      window.setTimeout(() => scheduleRefresh(true), 40);
      window.setTimeout(() => scheduleRefresh(true), 240);
    };
    const onPageShow = () => {
      if (destroyed) return;
      checkSolarAuto(false);
      scheduleRefresh(true);
    };
    let betaBadgeEl = null;
    if (/(?:beta|alpha|rc)/i.test(BUILD_VERSION)) {
      betaBadgeEl = createEl('div', {
        id: 'agy-beta-badge',
        'aria-hidden': 'true',
        textContent: 'v' + BUILD_VERSION,
      });
      if (document.body) document.body.appendChild(betaBadgeEl);
    }

    let tapFollowTimer1 = null;
    let tapFollowTimer2 = null;
    const onInteractiveTap = () => {
      if (destroyed) return;
      if (tapFollowTimer1 !== null) window.clearTimeout(tapFollowTimer1);
      if (tapFollowTimer2 !== null) window.clearTimeout(tapFollowTimer2);
      tapFollowTimer1 = window.setTimeout(() => {
        tapFollowTimer1 = null;
        scheduleRefresh(true);
      }, 75);
      tapFollowTimer2 = window.setTimeout(() => {
        tapFollowTimer2 = null;
        scheduleRefresh(true);
      }, 360);
    };
    document.addEventListener('pointerup', onInteractiveTap, { passive: true, capture: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('online', onOnline, { passive: true });
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onPageShow);
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', onResize, { passive: true });
    }

    let origPushState = null;
    let origReplaceState = null;
    try {
      if (window.history && typeof window.history.pushState === 'function') {
        origPushState = window.history.pushState;
        window.history.pushState = function () {
          const r = origPushState.apply(this, arguments);
          onRouteChange();
          return r;
        };
      }
      if (window.history && typeof window.history.replaceState === 'function') {
        origReplaceState = window.history.replaceState;
        window.history.replaceState = function () {
          const r = origReplaceState.apply(this, arguments);
          onRouteChange();
          return r;
        };
      }
    } catch (_) {}

    const petTimer = window.setInterval(() => {
      if (!destroyed && !document.hidden) updateMiniPetVisuals();
    }, 2200);

    function checkSolarAuto(notify) {
      if (destroyed || !settings.solarAuto) return;
      const res = applySolarToSettings(settings);
      if (res && res.changed) {
        saveSettings(settings);
        applyAll();
        if (notify) {
          showToast(tr(settings, res.solar.isDay ? 'solarSwitchedDay' : 'solarSwitchedNight'));
        }
      }
    }
    const solarTimer = window.setInterval(() => {
      if (!destroyed && !document.hidden) checkSolarAuto(true);
    }, 60000);
    const onVisChange = () => {
      if (!destroyed && !document.hidden) {
        checkSolarAuto(true);
        scheduleRefresh(true);
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    // Multi-stage cold-start stabilization burst for slow iOS/iPadOS PWA React hydration
    const bootTimers = [140, 480, 1150, 2400, 4200].map((ms) =>
      window.setTimeout(() => {
        try {
          if (betaBadgeEl && document.body && !betaBadgeEl.isConnected) document.body.appendChild(betaBadgeEl);
          refreshScene(true);
        } catch (_) {}
      }, ms)
    );

    applyAll();
    scanAgentThemeBlocks(true);

    return {
      version: BUILD_VERSION,
      getSettings: () => Object.assign({}, settings),
      harmonizeAddedNodes,
      computeSolarSchedule,
      getSolarSchedule: (d, tz, off) => computeSolarSchedule(d, tz, off),
      setSolarAuto: (enabled, nightKey) => {
        settings.solarAuto = Boolean(enabled);
        if (nightKey && resolveTheme(nightKey)) {
          settings.solarNightTheme = nightKey;
        }
        if (settings.solarAuto) applySolarToSettings(settings);
        saveSettings(settings);
        applyAll();
      },
      setAntiFold: (enabled) => {
        settings.antiFoldHistory = Boolean(enabled);
        saveSettings(settings);
        antiFoldCtrl.setEnabled(settings.antiFoldHistory);
      },
      getAntiFoldStats: () => antiFoldCtrl.getStats(),
      parseAgentTheme: parseAndNormalizeAgentTheme,
      listCustomThemes: () => Object.values(customThemes),
      applyAgentThemeJson: (raw) => {
        const parsed = parseAndNormalizeAgentTheme(typeof raw === 'string' ? raw : JSON.stringify(raw));
        if (!parsed) return false;
        settings.solarAuto = false;
        applyCustomAgentTheme(parsed, false);
        return true;
      },
      setTheme: (key) => {
        if (key !== 'off' && !resolveTheme(key)) return;
        settings.solarAuto = false;
        settings.theme = key;
        saveSettings(settings);
        applyAll();
      },
      setLang: (lang) => {
        if (lang !== 'auto' && lang !== 'zh' && lang !== 'en') return;
        settings.lang = lang;
        saveSettings(settings);
        applyAll();
      },
      getLang: () => resolveLang(settings),
      refresh: () => refreshScene(true),
      destroy: () => {
        if (destroyed) return;
        destroyed = true;
        closePopover();
        if (toastEl) toastEl.remove();
        if (toastTimer) window.clearTimeout(toastTimer);
        if (scanTimer !== null) window.clearTimeout(scanTimer);
        if (scrollTimer !== null) window.clearTimeout(scrollTimer);
        if (tapFollowTimer1 !== null) window.clearTimeout(tapFollowTimer1);
        if (tapFollowTimer2 !== null) window.clearTimeout(tapFollowTimer2);
        for (let i = 0; i < bootTimers.length; i++) window.clearTimeout(bootTimers[i]);
        pendingAutoApplyTimers.forEach((tid) => window.clearTimeout(tid));
        pendingAutoApplyTimers.clear();
        mo.disconnect();
        antiFoldCtrl.destroy();
        procRenderer.destroy();
        window.clearInterval(petTimer);
        window.clearInterval(solarTimer);
        document.removeEventListener('visibilitychange', onVisChange);
        document.removeEventListener('pointerup', onInteractiveTap, { capture: true });
        window.removeEventListener('resize', onResize);
        window.removeEventListener('orientationchange', onResize);
        window.removeEventListener('scroll', onScroll, { capture: true });
        window.removeEventListener('online', onOnline);
        window.removeEventListener('pageshow', onPageShow);
        window.removeEventListener('focus', onPageShow);
        window.removeEventListener('popstate', onRouteChange);
        window.removeEventListener('hashchange', onRouteChange);
        try {
          if (origPushState && window.history) window.history.pushState = origPushState;
          if (origReplaceState && window.history) window.history.replaceState = origReplaceState;
        } catch (_) {}
        if (window.visualViewport) {
          window.visualViewport.removeEventListener('resize', onResize);
        }
        if (betaBadgeEl) betaBadgeEl.remove();
        applyCssTokens(null);
        backdropEl.remove();
        mobileHudEl.remove();
        miniPetEl.remove();
        fabBtn.remove();
        delete window[INSTANCE_KEY];
      },
    };
  }

  const ANTI_FOLD_PRELOAD_TOP_PX = 1800;
  const ANTI_FOLD_MAX_LATCHED = 220;
  const antiFoldIoState = {
    active: true,
    installed: false,
    NativeIO: typeof window.IntersectionObserver === 'function' ? window.IntersectionObserver : null,
    latchedTargets: new Set(),
    lastPath: (window.location && window.location.pathname) || '',
    boostedObsCount: 0,
    plainObsCount: 0,
    suppressedCount: 0,
  };

  function resetAntiFoldRouteState(curPath) {
    antiFoldIoState.lastPath = curPath;
    antiFoldIoState.latchedTargets.clear();
  }

  function parseMarginTopPx(rawMargin) {
    const first = String(rawMargin || '0px')
      .trim()
      .split(/\s+/)[0];
    if (!first || !first.endsWith('px')) return 0;
    const n = Number.parseFloat(first);
    return Number.isFinite(n) ? n : 0;
  }

  function isChatHistoryTargetEl(el, rootEl) {
    const sel =
      '[data-testid="turn-cards-container"], [data-testid="autoscroll-viewport"], [data-ag-autoscroll="true"], [data-testid="conversation-view"], [data-testid="session-chat-view"], main';
    if (el && el.nodeType === 1 && el.closest && el.closest(sel)) return true;
    if (rootEl && rootEl.nodeType === 1 && rootEl.closest && rootEl.closest(sel)) return true;
    return false;
  }

  function isTinyEmptySentinelEl(el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (r && r.height <= 24 && !(el.textContent || '').trim() && (!el.children || el.children.length === 0)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function isTopLoadSentinelEl(el) {
    if (!el || el.nodeType !== 1) return false;
    const tid = ((el.getAttribute && el.getAttribute('data-testid')) || '').toLowerCase();
    const cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
    if (/load-older|older|top-sentinel|head-sentinel|prepend|earlier/.test(tid + ' ' + cls)) return true;
    if (isTinyEmptySentinelEl(el)) {
      const parent = el.parentElement;
      if (parent && parent.firstElementChild === el) return true;
    }
    return false;
  }

  function isBottomScrollSentinelEl(el, origMargin) {
    if (!el || el.nodeType !== 1) return false;
    if (isTopLoadSentinelEl(el)) return false;
    const tid = ((el.getAttribute && el.getAttribute('data-testid')) || '').toLowerCase();
    const cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
    if (/bottom|anchor|end-sentinel|scroll-sentinel|tail/.test(tid + ' ' + cls)) return true;
    if (isTinyEmptySentinelEl(el)) {
      const parent = el.parentElement;
      if (parent && parent.lastElementChild === el && parent.firstElementChild !== el) return true;
      // Non-top 1px pagination sentinels (e.g. 600px 0px bottom window sentinel) MUST stay on native unmodified IO!
      if (parseMarginTopPx(origMargin) >= 200) return true;
    }
    return false;
  }

  function boostTopRootMarginValue(rawMargin) {
    const tokens = String(rawMargin || '0px')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const top = tokens[0] || '0px';
    const right = tokens[1] !== undefined ? tokens[1] : top;
    const bottom = tokens[2] !== undefined ? tokens[2] : top;
    const left = tokens[3] !== undefined ? tokens[3] : right;
    const topNum = top.endsWith('px') ? Number.parseFloat(top) : Number.NaN;
    const boostedTop =
      (Number.isFinite(topNum) ? Math.max(topNum, ANTI_FOLD_PRELOAD_TOP_PX) : ANTI_FOLD_PRELOAD_TOP_PX) + 'px';
    return boostedTop + ' ' + right + ' ' + bottom + ' ' + left;
  }

  function installEarlyAntiFoldIoHook() {
    const NativeIO = antiFoldIoState.NativeIO;
    if (!NativeIO || NativeIO.__agyAntiFoldWrapped || antiFoldIoState.installed) return;
    const WrappedIntersectionObserver = function (callback, options) {
      if (!(this instanceof WrappedIntersectionObserver)) {
        throw new TypeError("Failed to construct 'IntersectionObserver': Please use the 'new' operator.");
      }
      const origOpts = options ? Object.assign({}, options) : undefined;
      const rootEl = origOpts && origOpts.root && origOpts.root.nodeType === 1 ? origOpts.root : null;
      const origMarginStr = (origOpts && origOpts.rootMargin) || '0px';
      let nativePlain = null;
      let nativeBoosted = null;
      const observedKind = new Map();

      const filteredCallback = (entries) => {
        if (!antiFoldIoState.active || !Array.isArray(entries) || !entries.length) {
          return callback.call(this, entries, this);
        }
        const curPath = (window.location && window.location.pathname) || '';
        if (curPath !== antiFoldIoState.lastPath) {
          resetAntiFoldRouteState(curPath);
        }
        const out = [];
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          const tgt = e && e.target;
          if (!tgt) {
            out.push(e);
            continue;
          }
          // Top load-older sentinels: boosted 1800px top margin, NEVER suppress any transitions
          if (isTopLoadSentinelEl(tgt)) {
            out.push(e);
            continue;
          }
          if (e.isIntersecting) {
            if (!isBottomScrollSentinelEl(tgt, origMarginStr) && antiFoldIoState.latchedTargets.size < ANTI_FOLD_MAX_LATCHED) {
              antiFoldIoState.latchedTargets.add(tgt);
            }
            out.push(e);
            continue;
          }
          // Non-sentinel chat cards (e.g. lazy card with 120px margin): keep mounted after seen above viewport
          if (antiFoldIoState.latchedTargets.has(tgt) && tgt.isConnected !== false) {
            const rootTop = e.rootBounds ? e.rootBounds.top : 0;
            const rectBottom = e.boundingClientRect ? e.boundingClientRect.bottom : 99999;
            if (rectBottom <= rootTop + 220) {
              antiFoldIoState.suppressedCount++;
              continue;
            }
          } else if (antiFoldIoState.latchedTargets.has(tgt) && tgt.isConnected === false) {
            antiFoldIoState.latchedTargets.delete(tgt);
          }
          out.push(e);
        }
        if (out.length > 0) {
          return callback.call(this, out, this);
        }
      };

      const ensurePlain = () => {
        if (!nativePlain) nativePlain = new NativeIO((entries) => callback.call(this, entries, this), origOpts);
        return nativePlain;
      };
      const ensureBoosted = () => {
        if (!nativeBoosted) {
          const boostedOpts = Object.assign({}, origOpts || {}, {
            rootMargin: boostTopRootMarginValue(origOpts && origOpts.rootMargin),
          });
          nativeBoosted = new NativeIO(filteredCallback, boostedOpts);
        }
        return nativeBoosted;
      };

      this.observe = (target) => {
        if (!target) return;
        const isBot = isBottomScrollSentinelEl(target, origMarginStr);
        const inChat = isChatHistoryTargetEl(target, rootEl);
        if (antiFoldIoState.active && inChat && !isBot) {
          observedKind.set(target, 'boosted');
          antiFoldIoState.boostedObsCount++;
          ensureBoosted().observe(target);
        } else {
          // Bottom sentinels (including 600px bidirectional window sentinel) ALWAYS stay on native unmodified IO!
          observedKind.set(target, 'plain');
          antiFoldIoState.plainObsCount++;
          ensurePlain().observe(target);
        }
      };
      this.unobserve = (target) => {
        const kind = observedKind.get(target);
        observedKind.delete(target);
        antiFoldIoState.latchedTargets.delete(target);
        if (kind === 'boosted' && nativeBoosted) nativeBoosted.unobserve(target);
        else if (nativePlain) nativePlain.unobserve(target);
      };
      this.disconnect = () => {
        observedKind.forEach((_, tgt) => antiFoldIoState.latchedTargets.delete(tgt));
        observedKind.clear();
        if (nativePlain) nativePlain.disconnect();
        if (nativeBoosted) nativeBoosted.disconnect();
      };
      this.takeRecords = () => {
        const r1 = nativePlain ? nativePlain.takeRecords() : [];
        const r2 = nativeBoosted ? nativeBoosted.takeRecords() : [];
        return r1.concat(r2);
      };
      Object.defineProperties(this, {
        root: { get: () => (origOpts && origOpts.root) || null },
        rootMargin: {
          get: () =>
            nativeBoosted
              ? nativeBoosted.rootMargin
              : (origOpts && origOpts.rootMargin) || '0px 0px 0px 0px',
        },
        thresholds: {
          get: () =>
            nativeBoosted
              ? nativeBoosted.thresholds
              : nativePlain
                ? nativePlain.thresholds
                : Array.isArray(origOpts && origOpts.threshold)
                  ? origOpts.threshold
                  : [typeof (origOpts && origOpts.threshold) === 'number' ? origOpts.threshold : 0],
        },
      });
    };
    WrappedIntersectionObserver.__agyAntiFoldWrapped = true;
    WrappedIntersectionObserver.prototype = NativeIO.prototype;
    try {
      window.IntersectionObserver = WrappedIntersectionObserver;
      antiFoldIoState.installed = true;
    } catch (_) {}
  }

  function createChatAntiFoldController(settings) {
    antiFoldIoState.active = Boolean(settings && settings.antiFoldHistory !== false);
    installEarlyAntiFoldIoHook();

    function syncRootAttr() {
      try {
        if (document.documentElement) {
          document.documentElement.setAttribute('data-agy-antifold', antiFoldIoState.active ? '1' : '0');
        }
      } catch (_) {}
    }

    function resetForRoute() {
      const curPath = (window.location && window.location.pathname) || '';
      if (curPath !== antiFoldIoState.lastPath) {
        resetAntiFoldRouteState(curPath);
      }
    }

    syncRootAttr();

    return {
      setEnabled: (enabled) => {
        antiFoldIoState.active = Boolean(enabled);
        if (!antiFoldIoState.active) antiFoldIoState.latchedTargets.clear();
        syncRootAttr();
      },
      onRouteChange: () => {
        resetForRoute();
        syncRootAttr();
      },
      onChatMutation: () => {},
      getStats: () => ({
        enabled: antiFoldIoState.active,
        ioWrapped: antiFoldIoState.installed,
        latchedCount: antiFoldIoState.latchedTargets.size,
        boostedObsCount: antiFoldIoState.boostedObsCount,
        plainObsCount: antiFoldIoState.plainObsCount,
        suppressedCount: antiFoldIoState.suppressedCount,
        preloadTopPx: ANTI_FOLD_PRELOAD_TOP_PX,
      }),
      destroy: () => {
        antiFoldIoState.active = false;
        antiFoldIoState.latchedTargets.clear();
        try {
          if (document.documentElement) document.documentElement.removeAttribute('data-agy-antifold');
          if (antiFoldIoState.installed && antiFoldIoState.NativeIO) {
            window.IntersectionObserver = antiFoldIoState.NativeIO;
            antiFoldIoState.installed = false;
          }
        } catch (_) {}
      },
    };
  }

  function bootstrap() {
    injectStyles();
    const settings = loadSettings();
    window[INSTANCE_KEY] = createElementsController(settings);
  }

  try {
    const initialCfg = loadSettings();
    antiFoldIoState.active = initialCfg.antiFoldHistory !== false;
    installEarlyAntiFoldIoHook();
  } catch (_) {}

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
