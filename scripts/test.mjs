import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const ORIGIN = 'https://snow.example.workers.dev';

async function get(urlPath, headers = {}, method = 'GET') {
  return worker.fetch(
    new Request(ORIGIN + urlPath, {
      method,
      headers: { Origin: 'https://antigravity.google.com', ...headers },
    })
  );
}

function runSrLoader(code, response) {
  let result = null;
  const ctx = vm.createContext({
    $response: response,
    $done: (v) => {
      result = v;
    },
  });
  vm.runInContext(code, ctx);
  return result;
}

function createMockDomSandbox() {
  const storage = new Map();
  const timers = new Set();
  const intervals = new Set();

  function makeClassList() {
    const set = new Set();
    return {
      add(...cs) {
        cs.forEach((c) => set.add(c));
      },
      remove(...cs) {
        cs.forEach((c) => set.delete(c));
      },
      toggle(c, force) {
        if (force === undefined) {
          if (set.has(c)) set.delete(c);
          else set.add(c);
        } else if (force) set.add(c);
        else set.delete(c);
      },
      contains(c) {
        return set.has(c);
      },
    };
  }

  function makeStyle() {
    const props = new Map();
    return new Proxy(
      {
        setProperty(k, v) {
          props.set(String(k), String(v));
        },
        removeProperty(k) {
          props.delete(String(k));
        },
        getPropertyValue(k) {
          return props.get(String(k)) || '';
        },
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          return props.get(String(prop)) || '';
        },
        set(target, prop, val) {
          props.set(String(prop), String(val));
          return true;
        },
      }
    );
  }

  function makeElement(tagName) {
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: String(tagName || 'div').toUpperCase(),
      nodeType: 1,
      id: '',
      className: '',
      textContent: '',
      value: '',
      checked: false,
      disabled: false,
      style: makeStyle(),
      classList: makeClassList(),
      children,
      childNodes: children,
      parentNode: null,
      parentElement: null,
      dataset: {},
      get isConnected() {
        return Boolean(this.parentNode);
      },
      get firstElementChild() {
        return children[0] || null;
      },
      setAttribute(k, v) {
        attrs.set(String(k), String(v));
        if (k === 'id') this.id = String(v);
      },
      getAttribute(k) {
        return attrs.has(String(k)) ? attrs.get(String(k)) : null;
      },
      removeAttribute(k) {
        attrs.delete(String(k));
      },
      hasAttribute(k) {
        return attrs.has(String(k));
      },
      appendChild(child) {
        if (child && typeof child === 'object') {
          child.parentNode = this;
          child.parentElement = this;
        }
        children.push(child);
        return child;
      },
      append(...nodes) {
        for (const n of nodes) this.appendChild(n);
      },
      prepend(...nodes) {
        for (let i = nodes.length - 1; i >= 0; i--) {
          const n = nodes[i];
          if (n && typeof n === 'object') {
            n.parentNode = this;
            n.parentElement = this;
          }
          children.unshift(n);
        }
      },
      contains(target) {
        if (target === this) return true;
        for (const ch of children) {
          if (ch === target || (ch && typeof ch.contains === 'function' && ch.contains(target))) return true;
        }
        return false;
      },
      insertBefore(child, ref) {
        if (child && typeof child === 'object') {
          child.parentNode = this;
          child.parentElement = this;
        }
        const idx = children.indexOf(ref);
        if (idx === -1) children.push(child);
        else children.splice(idx, 0, child);
        return child;
      },
      remove() {
        if (this.parentNode && Array.isArray(this.parentNode.children)) {
          const i = this.parentNode.children.indexOf(this);
          if (i !== -1) this.parentNode.children.splice(i, 1);
        }
        this.parentNode = null;
        this.parentElement = null;
      },
      _listeners: new Map(),
      addEventListener(type, fn) {
        if (!this._listeners.has(type)) this._listeners.set(type, []);
        this._listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const list = this._listeners.get(type);
        if (!list) return;
        const idx = list.indexOf(fn);
        if (idx !== -1) list.splice(idx, 1);
      },
      dispatchEvent(ev) {
        const list = this._listeners.get(ev && ev.type);
        if (list) {
          for (const fn of list.slice()) fn(ev);
        }
        return true;
      },
      click() {
        this.dispatchEvent({ type: 'click', target: this, stopPropagation() {}, preventDefault() {} });
      },
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
      matches(sel) {
        if (!sel || typeof sel !== 'string') return false;
        const parts = sel.split(',');
        for (let i = 0; i < parts.length; i++) {
          const s = parts[i].trim();
          if (!s) continue;
          let ok = true;
          const attrMatches = [...s.matchAll(/\[([^\]=]+)(?:=["']?([^\]"']*)["']?)?\]/g)];
          for (const m of attrMatches) {
            const k = m[1].trim();
            const v = m[2];
            if (v === undefined) {
              if (!this.hasAttribute(k)) ok = false;
            } else if (this.getAttribute(k) !== v) {
              ok = false;
            }
          }
          if (!ok) continue;
          const stripped = s.replace(/\[[^\]]+\]/g, '');
          const classMatches = [...stripped.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
          for (const cm of classMatches) {
            const clsList = String(this.className || '').split(/\s+/);
            if (!clsList.includes(cm[1])) ok = false;
          }
          if (!ok) continue;
          const idMatch = stripped.match(/#([a-zA-Z0-9_\\.-]+)/);
          if (idMatch && this.id !== idMatch[1].replace(/\\/g, '')) continue;
          const tagOnly = stripped.replace(/\.[a-zA-Z0-9_-]+/g, '').replace(/#[a-zA-Z0-9_\\.-]+/g, '').trim();
          if (tagOnly && tagOnly !== '*' && tagOnly.toUpperCase() !== this.tagName) continue;
          return true;
        }
        return false;
      },
      closest(sel) {
        let cur = this;
        let guard = 0;
        while (cur && guard < 32) {
          if (typeof cur.matches === 'function' && cur.matches(sel)) return cur;
          cur = cur.parentElement;
          guard++;
        }
        return null;
      },
      getBoundingClientRect() {
        return { left: 0, top: 0, right: 320, bottom: 240, width: 320, height: 240 };
      },
      getContext() {
        return {
          setTransform() {},
          clearRect() {},
          save() {},
          restore() {},
          beginPath() {},
          closePath() {},
          moveTo() {},
          lineTo() {},
          bezierCurveTo() {},
          quadraticCurveTo() {},
          arc() {},
          ellipse() {},
          rect() {},
          clip() {},
          fill() {},
          stroke() {},
          fillRect() {},
          strokeRect() {},
          setLineDash() {},
          createRadialGradient() {
            return { addColorStop() {} };
          },
          createLinearGradient() {
            return { addColorStop() {} };
          },
          translate() {},
          rotate() {},
          scale() {},
        };
      },
    };
    return el;
  }

  const head = makeElement('head');
  const body = makeElement('body');
  const documentElement = makeElement('html');
  documentElement.appendChild(head);
  documentElement.appendChild(body);

  const document = {
    readyState: 'complete',
    documentElement,
    head,
    body,
    visibilityState: 'visible',
    hidden: false,
    createElement: (tag) => makeElement(tag),
    createElementNS: (_ns, tag) => makeElement(tag),
    createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt) }),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };

  const localStorage = {
    getItem: (k) => (storage.has(String(k)) ? storage.get(String(k)) : null),
    setItem: (k, v) => storage.set(String(k), String(v)),
    removeItem: (k) => storage.delete(String(k)),
  };

  class MockMutationObserver {
    observe() {}
    disconnect() {}
  }

  class MockResizeObserver {
    observe() {}
    disconnect() {}
  }

  const win = {
    document,
    localStorage,
    location: { href: 'https://antigravity.google.com/', pathname: '/', search: '', hash: '' },
    navigator: { userAgent: 'Mozilla/5.0', clipboard: { writeText: async () => {} } },
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    visualViewport: { width: 1280, height: 800, offsetTop: 0, addEventListener() {}, removeEventListener() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({
      backgroundColor: 'rgb(20, 22, 28)',
      color: 'rgb(235, 240, 248)',
      borderTopLeftRadius: '16px',
    }),
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout(fn) {
      const id = timers.size + 1;
      timers.add(id);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval(fn) {
      const id = intervals.size + 1;
      intervals.add(id);
      return id;
    },
    clearInterval(id) {
      intervals.delete(id);
    },
    fetch: async () => ({ ok: false, status: 404, text: async () => '' }),
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL() {} },
    Blob: class MockBlob {},
    MutationObserver: MockMutationObserver,
    ResizeObserver: MockResizeObserver,
    CustomEvent: class MockCustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init ? init.detail : undefined;
      }
    },
    HTMLElement: function HTMLElement() {},
    HTMLCanvasElement: function HTMLCanvasElement() {},
    Element: function Element() {},
    Node: { ELEMENT_NODE: 1 },
    performance: { now: () => 0 },
    console,
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;

  return { ctx: vm.createContext(win), win, storage };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('Running antigravity-elements v4.1.0 automated verification suite...\n');

// 1. Build artifact & Shadowrocket RAM budget checks
await test('Build artifacts exist and Shadowrocket loaders stay under 2.2 KB', () => {
  const required = [
    'public/snow.min.js',
    'public/elements.min.js',
    'public/sr-loader.js',
    'public/sr-elements-loader.js',
    'public/antigravity-snow.sgmodule',
    'public/gemini-elements.sgmodule',
    'public/antigravity-remote-snow.user.js',
    'public/gemini-chan-elements.user.js',
    'public/catgirl-sheet.webp',
    'src/generated-assets.js',
  ];
  for (const rel of required) {
    const abs = path.join(rootDir, rel);
    assert.ok(fs.existsSync(abs), `Missing build artifact: ${rel}`);
    assert.ok(fs.statSync(abs).size > 0, `Empty build artifact: ${rel}`);
  }
  const srSnow = fs.readFileSync(path.join(rootDir, 'public/sr-loader.js'), 'utf8');
  const srEl = fs.readFileSync(path.join(rootDir, 'public/sr-elements-loader.js'), 'utf8');
  assert.ok(Buffer.byteLength(srSnow) < 2200, `sr-loader.js must stay under 2200 bytes, got ${Buffer.byteLength(srSnow)}`);
  assert.ok(Buffer.byteLength(srEl) < 2200, `sr-elements-loader.js must stay under 2200 bytes, got ${Buffer.byteLength(srEl)}`);
  for (const [name, src] of [['sr-loader.js', srSnow], ['sr-elements-loader.js', srEl]]) {
    assert.ok(src.includes('AbortController'), `${name} must use AbortController timeout`);
    assert.ok(src.includes('no-cache'), `${name} must ETag-revalidate with cache: no-cache`);
    assert.ok(src.includes('online') && src.includes('pageshow'), `${name} must recover on online/pageshow`);
  }
});

// 2. Trusted Types, Security & Non-Destructive Host UI Audit
await test('Zero innerHTML/eval/new Function and zero destructive host CSS/DOM overrides', () => {
  for (const rel of ['userscript/gemini-chan-elements.user.js', 'userscript/antigravity-remote-snow.user.js']) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.equal(/\.\s*innerHTML\s*=/.test(src), false, `${rel} must not assign innerHTML`);
    assert.equal(/\beval\s*\(/.test(src), false, `${rel} must not call eval()`);
    assert.equal(/\bnew\s+Function\s*\(/.test(src), false, `${rel} must not call new Function()`);
    // Regression guards for v4.0.1 hotfix:
    assert.equal(/setAttribute\s*\(\s*['"]data-agy-theme['"]/.test(src), false, `${rel} must never clobber host body[data-agy-theme]`);
    assert.equal(/body\s*>\s*\*/.test(src), false, `${rel} must never override position on body > * (breaks sr-only skip links & overlays)`);
    assert.equal(/--background\s*:\s*var\(--agy-el-bg\)/.test(src), false, `${rel} must never overwrite generic host --background var`);
    assert.equal(/\[data-testid="user-message"\]\s*>\s*div/.test(src), false, `${rel} must never box the full-width user-message row wrapper`);
    assert.ok(src.includes('z-index: -1;'), `${rel} backdrop must use z-index: -1`);
    assert.ok(src.includes('isolation: isolate;'), `${rel} body must isolate stacking context for z-index: -1 backdrop`);
    assert.ok(src.includes('top: calc(64px + env(safe-area-inset-top, 0px));'), `${rel} mobile HUD must sit below top navbar`);
  }
});

// 3. Worker Health, Index & Studio v4.1 routes
await test('Worker /health, /, and /studio v4.1 Christmas + JSON Lab routes respond cleanly', async () => {
  const health = await (await get('/health')).json();
  assert.equal(health.ok, true);
  assert.equal(health.version, '4.1.1-beta.12');
  assert.ok(health.sizes.srLoaderBytes < 2200);
  assert.ok(health.sizes.srElementsLoaderBytes < 2200);

  const idxHtml = await (await get('/')).text();
  assert.ok(idxHtml.includes('/studio'));
  assert.ok(idxHtml.includes('gemini-elements.sgmodule'));
  assert.ok(idxHtml.includes('antigravity-snow.sgmodule'));
  assert.ok(idxHtml.includes('theme%3Dchristmas'));

  const studioRes = await get('/studio');
  assert.equal(studioRes.status, 200);
  assert.ok((studioRes.headers.get('Content-Type') || '').includes('text/html'));
  const studioHtml = await studioRes.text();
  assert.ok(studioHtml.includes('shadowrocket://install?module='));
  assert.ok(studioHtml.includes('/themes/home-'));
  assert.ok(studioHtml.includes('agentJsonInput'));
  assert.ok(studioHtml.includes('previewJsonBtn'));
  assert.ok(studioHtml.includes('optAutoApply'));
  assert.ok(studioHtml.includes('data-val="christmas"'));
  assert.ok(studioHtml.includes('id="langPills"'));

  // Validate inline script inside /studio compiles cleanly
  const scriptMatch = studioHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch && scriptMatch[1], '/studio inline script missing');
  new vm.Script(scriptMatch[1]);
});

// 4. Method & CORS guards
await test('Worker CORS OPTIONS preflight and 405 Method Not Allowed', async () => {
  const optRes = await get('/snow.min.js', {}, 'OPTIONS');
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('Access-Control-Allow-Origin'), 'https://antigravity.google.com');

  const postRes = await get('/snow.min.js', {}, 'POST');
  assert.equal(postRes.status, 405);
});

function assertUniversalHtmlRoutePattern(sgmoduleText) {
  const m = sgmoduleText.match(/pattern=([^,\r\n]+)/);
  assert.ok(m && m[1], 'Missing pattern= in sgmodule');
  const re = new RegExp(m[1]);
  const shouldMatch = [
    'https://antigravity.google.com/',
    'https://antigravity.google.com/?foo=1',
    'https://antigravity.google.com/c/abc-123',
    'https://antigravity.google.com/conversations/5b726c98',
    'https://antigravity.google.com/v1/default/xyz',
    'https://antigravity.google.com/u/0/chat/abc?tab=1',
    'https://antigravity.google.com/automations',
    'https://antigravity.google.com/plugins',
    'https://antigravity.google.com/remote',
    'https://antigravity.google.com/projects/1',
  ];
  for (const url of shouldMatch) {
    assert.equal(re.test(url), true, `sgmodule pattern must match SPA HTML route: ${url}`);
  }
  const shouldSkip = [
    'https://antigravity.google.com/_/rpc/stream',
    'https://antigravity.google.com/main.js',
    'https://antigravity.google.com/sw.js',
    'https://antigravity.google.com/manifest.json',
    'https://antigravity.google.com/assets/app.css',
    'https://antigravity.google.com/static/chunk.123.js?v=1',
  ];
  for (const url of shouldSkip) {
    assert.equal(re.test(url), false, `sgmodule pattern must skip RPC/static asset: ${url}`);
  }
}

// 5. Standalone Elements v2.1 MITM & Userscript routes + ?theme=christmas&lang=en + ETag 304
await test('Standalone Elements module, christmas/lang/autoApply edge params, universal HTML route regex, ETag 304, and userscript', async () => {
  const mod = await (await get('/gemini-elements.sgmodule?theme=christmas&pet=1&autoApply=0&lang=en&bad=drop')).text();
  assert.ok(mod.includes('sr-elements-loader.js?theme=christmas&pet=1&autoApply=0&lang=en'));
  assert.equal(mod.includes('bad=drop'), false);
  assert.ok(mod.includes('max-size=262144'));
  assertUniversalHtmlRoutePattern(mod);

  const minRes = await get('/elements.min.js?theme=christmas&pet=1&autoApply=0&lang=en');
  assert.equal(minRes.status, 200);
  const etag = minRes.headers.get('ETag');
  const minText = await minRes.text();
  assert.ok(minText.includes('__AGY_THEME_ASSET_BASE__'));
  assert.ok(minText.includes('"theme":"christmas"'));
  assert.ok(minText.includes('"showMiniPet":true'));
  assert.ok(minText.includes('"agentAutoApply":false'));
  assert.ok(minText.includes('"lang":"en"'));

  const notMod = await get('/elements.min.js?theme=christmas&pet=1&autoApply=0&lang=en', { 'If-None-Match': etag });
  assert.equal(notMod.status, 304);

  const us = await (await get('/gemini-chan-elements.user.js')).text();
  assert.ok(us.startsWith('// ==UserScript=='));
  assert.ok(us.includes('__AGY_THEME_ASSET_BASE__'));
});

// 6. All-in-One v4.1 Snow + Elemental/Christmas Particles + lang + Catgirl routes
await test('All-in-One v4.1 module, christmas/lang/particles edge params, universal HTML route regex, catgirl WebP & userscript', async () => {
  const mod = await (await get('/antigravity-snow.sgmodule?theme=christmas&particles=christmas&autoApply=0&lang=en')).text();
  assert.ok(mod.includes('sr-loader.js?particles=christmas&theme=christmas&autoApply=0&lang=en'));
  assert.ok(mod.includes('max-size=262144'));
  assertUniversalHtmlRoutePattern(mod);

  const snowRes = await get('/snow.min.js?theme=christmas&particles=christmas&autoApply=0&lang=en');
  assert.equal(snowRes.status, 200);
  const snowText = await snowRes.text();
  assert.ok(snowText.includes('"elementTheme":"christmas"'));
  assert.ok(snowText.includes('"particleStyle":"christmas"'));
  assert.ok(snowText.includes('"agentAutoApply":false'));
  assert.ok(snowText.includes('"lang":"en"'));

  const webpRes = await get('/catgirl-sheet.webp');
  assert.equal(webpRes.status, 200);
  const buf = new Uint8Array(await webpRes.arrayBuffer());
  assert.equal(String.fromCharCode(...buf.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...buf.slice(8, 12)), 'WEBP');
  const webp304 = await get('/catgirl-sheet.webp', { 'If-None-Match': webpRes.headers.get('ETag') });
  assert.equal(webp304.status, 304);
});

// 7. Theme asset allowlist security
await test('/themes/* rejects path traversal and non-allowlisted filenames with 404', async () => {
  assert.equal((await get('/themes/../../etc/passwd')).status, 404);
  assert.equal((await get('/themes/evil.svg')).status, 404);
  assert.equal((await get('/themes/')).status, 404);
});

// 8. Shadowrocket MITM CSP nonce injection, ETag cache-busting, retry, duplicate guard, and non-HTML bypass
await test('Shadowrocket MITM loaders preserve CSP nonce, cache-bust via ETag, retry 5x, prevent duplicates, and skip gRPC/JSON', async () => {
  const elLoader = await (await get('/sr-elements-loader.js?theme=helium&autoApply=0&lang=en')).text();
  const snowLoader = await (await get('/sr-loader.js?theme=christmas&particles=christmas&autoApply=0&lang=en')).text();
  assert.ok(elLoader.includes('tr<5'), 'sr-elements-loader.js must include 5x retry');
  assert.ok(snowLoader.includes('tr<5'), 'sr-loader.js must include 5x retry');

  const htmlWithHeaderNonce = {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'self'; script-src 'nonce-HEADER_NONCE_42' 'strict-dynamic'",
    },
    body: '<!doctype html><html><body><main>App</main></body></html>',
  };

  const outEl = runSrLoader(elLoader, htmlWithHeaderNonce);
  assert.ok(outEl.body.includes('data-agy-sr-elements="1" nonce="HEADER_NONCE_42"'));
  assert.ok(/\/elements\.min\.js\?theme=helium&autoApply=0&lang=en&v=[a-f0-9]{16}/.test(outEl.body));
  assert.equal(JSON.stringify(runSrLoader(elLoader, { ...htmlWithHeaderNonce, body: outEl.body })), '{}');

  const htmlWithInlineNonce = {
    headers: { 'Content-Type': 'text/html' },
    body: '<html><body><script id="base-js" nonce="INLINE_NONCE_99"></script></body></html>',
  };
  const outSnow = runSrLoader(snowLoader, htmlWithInlineNonce);
  assert.ok(outSnow.body.includes('data-agy-sr-snow="1" nonce="INLINE_NONCE_99"'));
  assert.ok(/\/snow\.min\.js\?particles=christmas&theme=christmas&autoApply=0&lang=en&v=[a-f0-9]{16}/.test(outSnow.body));

  // Non-HTML gRPC and JSON must pass through untouched
  assert.equal(
    JSON.stringify(runSrLoader(snowLoader, { headers: { 'Content-Type': 'application/grpc-web+proto' }, body: 'bin' })),
    '{}'
  );
  assert.equal(
    JSON.stringify(runSrLoader(elLoader, { headers: { 'Content-Type': 'application/json' }, body: '{}' })),
    '{}'
  );
});

// 9. v4.1 Agent /theme schema parser, Christmas theme, i18n, and Cross-Mode Surface Harmonizer in both userscripts
await test('v4.1 Agent /theme parser, XSS sanitization, Christmas theme, i18n, fade-bar removal, and Cross-Mode Harmonizer work in both userscripts', () => {
  const targets = [
    {
      rel: 'userscript/gemini-chan-elements.user.js',
      key: '__AGY_GEMINI_ELEMENTS_V1__',
      expectedVersion: '2.1.1-beta.12',
      setThemeMethod: 'setTheme',
    },
    {
      rel: 'userscript/antigravity-remote-snow.user.js',
      key: '__AGY_REMOTE_SNOW_FX_V1__',
      expectedVersion: '4.1.1-beta.12',
      setThemeMethod: 'setElementTheme',
    },
  ];

  const validJson = JSON.stringify({
    $agyTheme: 1,
    id: 'Kyoto Matcha!',
    label: 'Kyoto Matcha',
    mode: 'light',
    particles: 'sakura',
    seeds: {
      background: '#f3f7ee',
      foreground: '#1f2d22',
      primary: '#4d7c43',
      sidebar: '#e8f0e1',
      card: '#ffffff',
    },
    palette: {
      brand: '#4d7c43',
      accent: '#84a955',
      secondary: '#d97706',
      spectrum: ['#4d7c43', '#84a955', '#e5a93c'],
    },
    wallpaper: {
      preset: 'none',
      bgEffect: 'sakura',
      chatEffect: 'orbitals',
      opacity: 0.88,
    },
    elementCard: {
      num: '32',
      symbol: 'Mt',
      name: 'MATCHA',
    },
  });

  const fencedJson = '```json\n' + validJson + '\n```';

  const maliciousJson = JSON.stringify({
    $agyTheme: 1,
    id: 'xss-probe',
    label: 'XSS Probe\nLine2',
    mode: 'dark',
    particles: 'javascript:alert(1)',
    seeds: {
      background: 'red; background:url(javascript:alert(1))',
      foreground: 'expression(alert(1))',
      primary: 'url(https://evil.example/x.svg)',
      card: 'rgb(18, 22, 32)',
    },
    palette: {
      brand: '#22d3ee',
      accent: 'rgba(167, 139, 250, 0.9)',
      spectrum: ['red; --hack:1', '#22d3ee'],
    },
    wallpaper: {
      preset: '../../etc/passwd',
      bgEffect: 'exec_shell',
      chatEffect: 'invalid_fx',
      opacity: 99,
    },
  });

  for (const t of targets) {
    const { ctx, win, storage } = createMockDomSandbox();

    // Seed mock Light host nodes (white sidebar + nested sidebar inner, dark text, white gradient fade bar, vibrant button, multimodal iframes, chat turns)
    const mockSidebar = win.document.createElement('aside');
    mockSidebar.getBoundingClientRect = () => ({ left: 0, top: 0, right: 260, bottom: 800, width: 260, height: 800 });
    const mockSidebarInner = win.document.createElement('nav');
    mockSidebar.appendChild(mockSidebarInner);
    mockSidebarInner.getBoundingClientRect = () => ({ left: 0, top: 44, right: 260, bottom: 760, width: 260, height: 716 });
    const mockHeading = win.document.createElement('h2');
    mockHeading.textContent = 'Automations';
    mockHeading.getBoundingClientRect = () => ({ left: 300, top: 80, right: 520, bottom: 112, width: 220, height: 32 });
    const mockVibrantBtn = win.document.createElement('button');
    mockVibrantBtn.getBoundingClientRect = () => ({ left: 300, top: 140, right: 420, bottom: 176, width: 120, height: 36 });
    const mockFadeOverlay = win.document.createElement('div');
    mockFadeOverlay.getBoundingClientRect = () => ({ left: 260, top: 640, right: 1280, bottom: 710, width: 1020, height: 70 });
    const mockStickyBar = win.document.createElement('div');
    mockStickyBar.className = 'sticky top-0 project-group-header';
    mockStickyBar.getBoundingClientRect = () => ({ left: 0, top: 200, right: 1280, bottom: 244, width: 1280, height: 44 });
    const mockPluginsStickyHeader = win.document.createElement('div');
    mockPluginsStickyHeader.className = 'sticky top-0 plugins-header';
    mockPluginsStickyHeader.getBoundingClientRect = () => ({ left: 260, top: 56, right: 1260, bottom: 168, width: 1000, height: 112 });
    const mockSettingsBackdrop = win.document.createElement('div');
    mockSettingsBackdrop.setAttribute('role', 'dialog');
    mockSettingsBackdrop.className = 'fixed inset-0 settings-modal-overlay';
    mockSettingsBackdrop.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1280, bottom: 800, width: 1280, height: 800 });
    const mockSettingsWindow = win.document.createElement('div');
    mockSettingsWindow.setAttribute('role', 'dialog');
    mockSettingsWindow.className = 'rounded-2xl settings-dialog-card';
    mockSettingsWindow.getBoundingClientRect = () => ({ left: 230, top: 70, right: 1050, bottom: 730, width: 820, height: 660 });
    const mockSpinnerSvg = win.document.createElement('svg');
    mockSpinnerSvg.className = 'animate-spin';
    mockSpinnerSvg.getBoundingClientRect = () => ({ left: 320, top: 260, right: 336, bottom: 276, width: 16, height: 16 });
    const mockSpinnerDot = win.document.createElement('span');
    mockSpinnerDot.className = 'animate-pulse';
    mockSpinnerDot.getBoundingClientRect = () => ({ left: 322, top: 290, right: 325, bottom: 293, width: 3, height: 3 });
    const mockOffscreenBottomSheet = win.document.createElement('div');
    mockOffscreenBottomSheet.setAttribute('data-vaul-drawer', '');
    mockOffscreenBottomSheet.className = 'rounded-t-2xl bg-white';
    mockOffscreenBottomSheet.getBoundingClientRect = () => ({ left: 0, top: 860, right: 1280, bottom: 1320, width: 1280, height: 460 });
    const mockComposer = win.document.createElement('div');
    mockComposer.className = 'surface-composer';
    const mockVoiceActionBtn = win.document.createElement('button');
    mockVoiceActionBtn.className = 'rounded-full voice-dictation-btn';
    mockComposer.appendChild(mockVoiceActionBtn);
    mockVoiceActionBtn.getBoundingClientRect = () => ({ left: 1120, top: 730, right: 1156, bottom: 766, width: 36, height: 36 });
    const mockFloatingJumpBtn = win.document.createElement('button');
    mockFloatingJumpBtn.className = 'rounded-full scroll-to-bottom-btn';
    mockFloatingJumpBtn.getBoundingClientRect = () => ({ left: 640, top: 680, right: 676, bottom: 716, width: 36, height: 36 });
    const mockDarkBlueLink = win.document.createElement('a');
    mockDarkBlueLink.getBoundingClientRect = () => ({ left: 100, top: 300, right: 320, bottom: 320, width: 220, height: 20 });
    const mockDiffGreen = win.document.createElement('span');
    mockDiffGreen.getBoundingClientRect = () => ({ left: 100, top: 340, right: 160, bottom: 360, width: 60, height: 20 });
    const mockOklchSidebarItem = win.document.createElement('a');
    mockSidebar.appendChild(mockOklchSidebarItem);
    mockOklchSidebarItem.getBoundingClientRect = () => ({ left: 12, top: 120, right: 240, bottom: 152, width: 228, height: 32 });
    const mockOklchActivePill = win.document.createElement('a');
    mockSidebar.appendChild(mockOklchActivePill);
    mockOklchActivePill.getBoundingClientRect = () => ({ left: 12, top: 160, right: 240, bottom: 194, width: 228, height: 34 });

    // Mock multimodal iframes: 1 sandboxed cross-origin iframe + 1 same-origin piano widget iframe
    const mockSandboxedIframe = win.document.createElement('iframe');
    Object.defineProperty(mockSandboxedIframe, 'contentDocument', {
      get() {
        throw new Error('SecurityError: cross-origin');
      },
    });
    const mockSameOriginIframe = win.document.createElement('iframe');
    const mockIframeTitle = win.document.createElement('div');
    const mockIframePianoKey = win.document.createElement('button');
    mockIframePianoKey.className = 'piano-key white-key';
    const mockIframeHead = win.document.createElement('head');
    const mockIframeDoc = {
      nodeType: 9,
      head: mockIframeHead,
      documentElement: mockIframeHead,
      body: {
        querySelectorAll: () => [mockIframeTitle, mockIframePianoKey],
      },
      createElement: (tag) => win.document.createElement(tag),
      getElementById: (id) => mockIframeHead.children.find((c) => c.id === id) || null,
    };
    mockSameOriginIframe.contentDocument = mockIframeDoc;
    mockSameOriginIframe.contentWindow = {
      getComputedStyle: (el) => {
        if (el === mockIframeTitle) return { backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(15, 23, 42)' };
        if (el === mockIframePianoKey) return { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(15, 23, 42)' };
        return { backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(15, 23, 42)' };
      },
    };

    // Mock Native IntersectionObserver to test asymmetric top preload boost + upper-exit latch
    const nativeIOInstances = [];
    win.IntersectionObserver = function MockNativeIO(cb, opts) {
      this._cb = cb;
      this._opts = opts || {};
      this.root = (opts && opts.root) || null;
      this.rootMargin = (opts && opts.rootMargin) || '0px 0px 0px 0px';
      this.thresholds = [0];
      this.observed = [];
      this.observe = (el) => this.observed.push(el);
      this.unobserve = (el) => {
        this.observed = this.observed.filter((x) => x !== el);
      };
      this.disconnect = () => {
        this.observed = [];
      };
      this.takeRecords = () => [];
      nativeIOInstances.push(this);
    };

    const mockNodes = [
      mockSidebar,
      mockSidebarInner,
      mockHeading,
      mockVibrantBtn,
      mockFadeOverlay,
      mockStickyBar,
      mockPluginsStickyHeader,
      mockSettingsBackdrop,
      mockSettingsWindow,
      mockSpinnerSvg,
      mockSpinnerDot,
      mockVoiceActionBtn,
      mockFloatingJumpBtn,
      mockDarkBlueLink,
      mockDiffGreen,
      mockOklchSidebarItem,
      mockOklchActivePill,
    ];
    win.document.body.appendChild(mockComposer);
    win.document.querySelectorAll = (sel) => {
      if (typeof sel === 'string' && sel.includes('.surface-composer')) return [mockComposer];
      return [];
    };
    win.document.body.querySelectorAll = (sel) => {
      if (sel === 'iframe') return [mockSandboxedIframe, mockSameOriginIframe];
      if (typeof sel === 'string' && (sel.includes('agent-embed') || sel.includes('img') || sel.includes('svg'))) {
        if (sel === 'iframe') return [mockSandboxedIframe, mockSameOriginIframe];
        if (!sel.includes('header')) return [];
      }
      return mockNodes;
    };
    win.getComputedStyle = (el) => {
      if (el === mockSidebar || el === mockSidebarInner) {
        return { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(18, 20, 26)', borderTopWidth: '1px', borderTopColor: 'rgb(228, 232, 240)' };
      }
      if (el === mockHeading) {
        return { backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(15, 18, 24)', borderTopWidth: '0px' };
      }
      if (el === mockVibrantBtn) {
        return { backgroundColor: 'rgb(59, 113, 220)', color: 'rgb(255, 255, 255)', borderTopWidth: '0px' };
      }
      if (el === mockFadeOverlay) {
        return {
          backgroundColor: 'rgba(0, 0, 0, 0)',
          backgroundImage: 'linear-gradient(to top, rgb(255, 255, 255), rgba(255, 255, 255, 0))',
          pointerEvents: 'none',
          color: 'rgb(18, 20, 26)',
          borderTopWidth: '0px',
        };
      }
      if (el === mockStickyBar) {
        return {
          backgroundColor: 'rgb(10, 10, 14)',
          position: 'sticky',
          color: 'rgb(240, 242, 248)',
          borderTopWidth: '0px',
        };
      }
      if (el === mockPluginsStickyHeader) {
        return {
          backgroundColor: 'rgb(255, 255, 255)',
          position: 'sticky',
          color: 'rgb(18, 20, 26)',
          borderTopWidth: '0px',
        };
      }
      if (el === mockSettingsBackdrop || el === mockSettingsWindow) {
        return {
          backgroundColor: 'rgb(255, 255, 255)',
          color: 'rgb(18, 20, 26)',
          borderTopWidth: '1px',
          borderTopColor: 'rgb(228, 232, 240)',
        };
      }
      if (el === mockSpinnerSvg) {
        return {
          backgroundColor: 'rgba(0, 0, 0, 0)',
          color: 'rgb(220, 226, 234)',
          animationName: 'spin',
          borderTopWidth: '0px',
        };
      }
      if (el === mockSpinnerDot) {
        return {
          backgroundColor: 'rgb(220, 226, 234)',
          color: 'rgb(220, 226, 234)',
          animationName: 'pulse',
          borderTopWidth: '0px',
        };
      }
      if (el === mockOffscreenBottomSheet) {
        return {
          backgroundColor: 'rgb(255, 255, 255)',
          color: 'rgb(18, 20, 26)',
          borderTopLeftRadius: '18px',
          borderTopWidth: '0px',
        };
      }
      if (el === mockVoiceActionBtn) {
        return {
          backgroundColor: 'rgb(18, 20, 26)',
          color: 'rgb(255, 255, 255)',
          borderTopLeftRadius: '9999px',
          borderTopWidth: '0px',
        };
      }
      if (el === mockFloatingJumpBtn) {
        return {
          backgroundColor: 'rgb(255, 255, 255)',
          color: 'rgb(18, 20, 26)',
          borderTopLeftRadius: '9999px',
          borderTopWidth: '1px',
          borderTopColor: 'rgb(220, 226, 234)',
        };
      }
      if (el === mockDarkBlueLink) {
        return {
          backgroundColor: 'rgba(0, 0, 0, 0)',
          color: 'rgb(29, 78, 216)',
          borderTopWidth: '0px',
        };
      }
      if (el === mockDiffGreen) {
        return {
          backgroundColor: 'rgba(0, 0, 0, 0)',
          color: 'rgb(74, 222, 128)',
          borderTopWidth: '0px',
        };
      }
      if (el === mockOklchSidebarItem) {
        return {
          backgroundColor: 'rgba(0, 0, 0, 0)',
          color: 'oklch(0.37 0.013 258.338)',
          borderTopWidth: '0px',
        };
      }
      if (el === mockOklchActivePill) {
        return {
          backgroundColor: 'oklch(0.967 0.003 264.542)',
          color: 'color(srgb 0.12 0.14 0.18)',
          borderTopWidth: '0px',
        };
      }
      return { backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(18, 20, 26)', borderTopLeftRadius: '16px', borderTopWidth: '0px' };
    };

    const code = fs.readFileSync(path.join(rootDir, t.rel), 'utf8');
    assert.ok(code.includes('max-width: none !important;'), `${t.rel} must set max-width: none !important on backdrop img to defeat Tailwind img clamp`);
    assert.ok(code.includes('.agy-el-scrim'), `${t.rel} must include dynamic chat reading scrim`);
    assert.ok(code.includes('[data-vaul-drawer]'), `${t.rel} must include instant zero-flash mobile bottom-sheet CSS`);
    assert.equal(code.includes("'transitionend'"), false, `${t.rel} must never bind global transitionend (causes CSS color oscillation flicker)`);
    vm.runInContext(code, ctx, { filename: t.rel });

    const api = win[t.key];
    assert.ok(api, `${t.rel} should expose window.${t.key}`);
    assert.equal(api.version, t.expectedVersion);

    // Top-right Beta Build Badge must appear on beta builds and be omitted on stable builds
    const betaBadge = win.document.body.children.find((n) => n && n.id === 'agy-beta-badge');
    if (/(?:beta|alpha|rc)/i.test(t.expectedVersion)) {
      assert.ok(betaBadge, `${t.rel} should render top-right #agy-beta-badge on beta builds`);
      assert.equal(betaBadge.textContent, 'v' + t.expectedVersion);
    } else {
      assert.equal(betaBadge, undefined, `${t.rel} must not render #agy-beta-badge on stable builds`);
    }

    // Astronomical Solar Sunrise/Sunset verification (Tokyo Dec 27 winter & June 21 summer)
    const tokyoNoonWinter = api.getSolarSchedule(new Date(2026, 11, 27, 11, 56, 0), 'Asia/Tokyo', 540);
    assert.equal(tokyoNoonWinter.isDay, true, 'Tokyo 11:56 on Dec 27 must be daytime');
    assert.ok(tokyoNoonWinter.sunriseMin >= 395 && tokyoNoonWinter.sunriseMin <= 425, `Tokyo Dec 27 sunrise ~06:49, got ${tokyoNoonWinter.sunriseText}`);
    assert.ok(tokyoNoonWinter.sunsetMin >= 980 && tokyoNoonWinter.sunsetMin <= 1010, `Tokyo Dec 27 sunset ~16:35, got ${tokyoNoonWinter.sunsetText}`);

    const tokyoEveningWinter = api.getSolarSchedule(new Date(2026, 11, 27, 17, 15, 0), 'Asia/Tokyo', 540);
    assert.equal(tokyoEveningWinter.isDay, false, 'Tokyo 17:15 on Dec 27 must be nighttime (after sunset)');

    const tokyoEveningSummer = api.getSolarSchedule(new Date(2026, 5, 21, 18, 15, 0), 'Asia/Tokyo', 540);
    assert.equal(tokyoEveningSummer.isDay, true, 'Tokyo 18:15 on June 21 must still be daytime (summer sunset ~19:00)');

    // Non-theme JSON must be rejected
    assert.equal(api.parseAgentTheme('{"hello":"world","count":42}'), null);
    assert.equal(api.parseAgentTheme('not json at all'), null);

    // Valid & fenced JSON should normalize cleanly
    const parsed = api.parseAgentTheme(fencedJson);
    assert.ok(parsed, `${t.rel} should parse fenced $agyTheme JSON`);
    assert.equal(parsed.key, 'custom:kyoto-matcha');
    assert.equal(parsed.mode, 'light');
    assert.equal(parsed.particles, 'sakura');
    assert.equal(parsed.seeds.background, '#f3f7ee');
    assert.equal(parsed.wallpapers.bgEffect, 'sakura');
    assert.equal(parsed.wallpapers.chatEffect, 'orbitals');
    assert.ok(parsed.palette.cardGlass.startsWith('rgba('));

    // Malicious CSS/XSS payloads must be stripped and replaced with safe defaults
    const safe = api.parseAgentTheme(maliciousJson);
    assert.ok(safe, `${t.rel} should sanitize malicious $agyTheme JSON safely`);
    assert.equal(safe.seeds.background.includes('url('), false);
    assert.equal(safe.seeds.background.includes(';'), false);
    assert.equal(safe.seeds.foreground.includes('expression'), false);
    assert.equal(safe.seeds.primary.includes('http'), false);
    assert.equal(safe.seeds.card, 'rgb(18, 22, 32)');
    assert.equal(safe.palette.brand, '#22d3ee');
    assert.equal(safe.palette.spectrum.includes('--hack'), false);
    assert.equal(safe.wallpapers.preset, 'none');
    assert.equal(safe.wallpapers.bgEffect, 'aurora');
    assert.equal(safe.wallpapers.chatEffect, 'orbitals');
    assert.equal(safe.wallpapers.homeOpacity, 1);
    assert.equal(safe.particles, 'auto');
    assert.equal(safe.label.includes('\n'), false);

    // Built-in Christmas theme + bilingual switcher + Cross-Mode Harmonizer + sidebar de-stacking + multimodal + anti-fold
    api[t.setThemeMethod]('christmas');
    assert.equal(win.document.documentElement.getAttribute('data-agy-element'), 'christmas');
    assert.equal(win.document.documentElement.getAttribute('data-agy-element-mode'), 'dark');
    assert.equal(mockSidebar.getAttribute('data-agy-el-surface'), 'sidebar', `${t.rel} should harmonize white sidebar under dark Christmas theme`);
    assert.equal(mockSidebarInner.getAttribute('data-agy-el-surface'), 'sidebar-inner', `${t.rel} must de-stack nested sidebar inner containers so wallpaper shines through`);
    const sidebarGlassVal = win.document.documentElement.style.getPropertyValue('--agy-el-sidebar-glass');
    assert.ok(sidebarGlassVal && sidebarGlassVal.includes('0.10'), `${t.rel} dark sidebar glass alpha should be translucent (0.10), got ${sidebarGlassVal}`);
    assert.equal(mockFloatingJumpBtn.getAttribute('data-agy-el-surface'), 'card', `${t.rel} must harmonize floating circular white scroll-jump button outside composer`);
    assert.equal(mockHeading.getAttribute('data-agy-el-ink'), 'primary', `${t.rel} should rescue dark text under dark Christmas theme`);
    assert.equal(mockVibrantBtn.getAttribute('data-agy-el-surface'), null, `${t.rel} must preserve vibrant accent button background`);
    assert.equal(mockFadeOverlay.getAttribute('data-agy-el-surface'), 'fade', `${t.rel} must neutralize opaque white scroll-edge gradient bars`);
    assert.equal(mockStickyBar.getAttribute('data-agy-el-surface'), 'row-glass', `${t.rel} must soften opaque sticky/project headers into translucent row-glass`);
    assert.equal(mockPluginsStickyHeader.getAttribute('data-agy-el-surface'), 'page-header', `${t.rel} must keep top Plugins/Remote Control sticky header transparent at scrollTop=0`);
    assert.equal(mockSettingsBackdrop.getAttribute('data-agy-el-surface'), 'modal-backdrop', `${t.rel} must keep full-viewport Settings overlay transparent so wallpaper shows`);
    assert.equal(mockSettingsWindow.getAttribute('data-agy-el-surface'), 'dialog-card', `${t.rel} must render centered Settings dialog as frosted dialog-card`);
    assert.equal(mockSpinnerSvg.getAttribute('data-agy-el-accent'), 'spinner-svg', `${t.rel} must boost running animated SVG spinner visibility with theme brand color`);
    assert.equal(mockSpinnerDot.getAttribute('data-agy-el-accent'), 'spinner-dot', `${t.rel} must boost tiny animated running dot indicators with theme brand color`);
    assert.equal(mockDarkBlueLink.getAttribute('data-agy-el-ink'), 'link', `${t.rel} must rescue dark blue links/inline-code on dark themes`);
    assert.equal(mockDiffGreen.getAttribute('data-agy-el-ink'), null, `${t.rel} must preserve readable green diff counts (+212)`);
    assert.equal(mockOklchSidebarItem.getAttribute('data-agy-el-ink'), 'primary', `${t.rel} must parse oklch() sidebar text and rescue dark-on-dark items`);
    assert.equal(mockOklchActivePill.getAttribute('data-agy-el-surface'), 'active-pill', `${t.rel} must parse oklch() white active sidebar pill and retheme it`);
    assert.equal(mockOklchActivePill.getAttribute('data-agy-el-ink'), 'primary', `${t.rel} must parse color(srgb) text inside active sidebar pill`);

    // Multimodal iframe adaptation: sandboxed cross-origin gets readable light plate; same-origin injects style & preserves piano keys
    assert.equal(mockSandboxedIframe.getAttribute('data-agy-el-media'), 'embed-light-plate', `${t.rel} must give cross-origin light iframe a readable frosted plate on dark theme`);
    assert.equal(mockSameOriginIframe.getAttribute('data-agy-el-media'), 'embed-adapted', `${t.rel} must adapt accessible same-origin iframe directly`);
    assert.ok(mockIframeDoc.getElementById('agy-el-embed-style'), `${t.rel} must inject theme stylesheet into accessible iframe`);
    assert.equal(mockIframeTitle.getAttribute('data-agy-emb-ink'), 'primary', `${t.rel} must rescue dark text inside accessible iframe`);
    assert.equal(mockIframePianoKey.getAttribute('data-agy-emb-ctrl'), null, `${t.rel} must preserve piano keys inside interactive music widget`);

    // Surgical Bottom-Trim Lock: fast-path native bypass, unmodified rootMargin, bottom-trim lock, and Jump-to-Top safety
    assert.equal(win.document.documentElement.getAttribute('data-agy-antifold'), null, `${t.rel} must NOT set data-agy-antifold override`);
    const afStats0 = api.getAntiFoldStats();
    assert.equal(afStats0.ioWrapped, true, `${t.rel} should install surgical bottom-trim lock wrapper`);
    assert.equal(afStats0.mode, 'surgical-bottom-trim-lock');

    // Invariant 1: Non-pagination observers (<200px margin) return a direct unmodified native observer
    let nonPagCalls = 0;
    const watchedBefore = afStats0.watchedPaginationCount;
    const nonPagObs = new win.IntersectionObserver(
      () => {
        nonPagCalls++;
      },
      { rootMargin: '120px' }
    );
    assert.equal(nonPagObs.rootMargin, '120px', `${t.rel} must leave <200px observer rootMargin untouched`);
    assert.equal(api.getAntiFoldStats().watchedPaginationCount, watchedBefore, `${t.rel} must bypass wrapper for <200px observers`);
    nonPagObs._cb([{ target: mockHeading, isIntersecting: false }], nonPagObs);
    assert.equal(nonPagCalls, 1, `${t.rel} non-pagination observer callback must run 100% natively`);

    // Invariant 2: Pagination observers (>=200px) keep 100% unmodified rootMargin (NEVER inflated!)
    const mockScroller = win.document.createElement('div');
    mockScroller.setAttribute('data-testid', 'autoscroll-viewport');
    mockScroller.clientHeight = 900;
    mockScroller.scrollHeight = 4200;
    mockScroller.scrollTop = 3300;
    const mockChatList = win.document.createElement('div');
    mockChatList.scrollHeight = 4200;
    mockChatList.offsetHeight = 4200;
    const mockTopSentinel = win.document.createElement('div');
    mockTopSentinel.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 1, width: 800, height: 1 });
    const mockTurnsWrapper = win.document.createElement('div');
    mockTurnsWrapper.scrollHeight = 4000;
    mockTurnsWrapper.offsetHeight = 4000;
    const mockOlderTurn = win.document.createElement('div');
    mockOlderTurn.textContent = 'Earlier conversation message from twenty minutes ago.';
    mockOlderTurn.scrollHeight = 180;
    mockOlderTurn.offsetHeight = 180;
    mockOlderTurn.getBoundingClientRect = () => ({ left: 0, top: 100, right: 800, bottom: 280, width: 800, height: 180 });
    const mockTailTurn = win.document.createElement('div');
    mockTailTurn.textContent = 'Latest assistant message right at the bottom of the chat.';
    mockTailTurn.scrollHeight = 160;
    mockTailTurn.offsetHeight = 160;
    mockTailTurn.getBoundingClientRect = () => ({ left: 0, top: 3800, right: 800, bottom: 3960, width: 800, height: 160 });
    mockTurnsWrapper.appendChild(mockOlderTurn);
    mockTurnsWrapper.appendChild(mockTailTurn);
    const mockBotSentinel = win.document.createElement('div');
    mockBotSentinel.getBoundingClientRect = () => ({ left: 0, top: 4000, right: 800, bottom: 4001, width: 800, height: 1 });
    const mockBottomSpacer = win.document.createElement('div');
    mockBottomSpacer.scrollHeight = 48;
    mockBottomSpacer.offsetHeight = 48;
    mockBottomSpacer.getBoundingClientRect = () => ({ left: 0, top: 4001, right: 800, bottom: 4049, width: 800, height: 48 });
    mockChatList.appendChild(mockTopSentinel);
    mockChatList.appendChild(mockTurnsWrapper);
    mockChatList.appendChild(mockBotSentinel);
    mockChatList.appendChild(mockBottomSpacer);
    mockScroller.appendChild(mockChatList);
    win.document.body.appendChild(mockScroller);

    const pagEvents = [];
    const pagObs = new win.IntersectionObserver(
      (entries) => {
        for (const en of entries) pagEvents.push({ target: en.target, isIntersecting: en.isIntersecting });
      },
      { root: mockScroller, rootMargin: '600px 0px' }
    );
    assert.equal(pagObs.rootMargin, '600px 0px', `${t.rel} must NEVER inflate pagination observer rootMargin`);

    // Initial bottom sentinel intersection passes through and locks latest leaf turn
    pagObs._cb([{ target: mockBotSentinel, isIntersecting: true }], pagObs);
    assert.equal(pagEvents.length, 1, `${t.rel} initial bottom sentinel event must pass through`);
    assert.equal(api.getAntiFoldStats().tailLocked, true, `${t.rel} should lock latest bottom leaf turn`);

    // Invariant 3: Top sentinel load-older ALWAYS passes through (true & false) and marks hasExpandedOlder
    pagObs._cb([{ target: mockTopSentinel, isIntersecting: true }], pagObs);
    pagObs._cb([{ target: mockTopSentinel, isIntersecting: false }], pagObs);
    assert.equal(pagEvents.length, 3, `${t.rel} top sentinel true/false must always pass through untouched`);
    assert.equal(api.getAntiFoldStats().hasExpandedOlder, true);

    // Returning to bottom while tailTurn is still mounted: bottom-trim MUST be suppressed!
    pagObs._cb([{ target: mockBotSentinel, isIntersecting: true }], pagObs);
    assert.equal(pagEvents.length, 3, `${t.rel} must suppress bottom trim when returning to bottom with loaded upper history`);
    assert.equal(api.getAntiFoldStats().botSuppressedCount, 1);

    // Bottom sentinel exiting (isIntersecting: false) must NEVER be suppressed
    pagObs._cb([{ target: mockBotSentinel, isIntersecting: false }], pagObs);
    assert.equal(pagEvents.length, 4, `${t.rel} bottom sentinel exit must never be suppressed`);

    // Invariant 4: Jump-to-Top evicts tailTurn -> bottom sentinel MUST pass straight through (zero blank screen!)
    mockTailTurn.remove();
    const mockTopOnlyTurn = win.document.createElement('div');
    mockTopOnlyTurn.textContent = 'Very first turn at the top of the conversation.';
    mockTopOnlyTurn.scrollHeight = 140;
    mockTopOnlyTurn.offsetHeight = 140;
    mockTopOnlyTurn.getBoundingClientRect = () => ({ left: 0, top: 20, right: 800, bottom: 160, width: 800, height: 140 });
    mockTurnsWrapper.appendChild(mockTopOnlyTurn);
    pagObs._cb([{ target: mockBotSentinel, isIntersecting: true }], pagObs);
    assert.equal(pagEvents.length, 5, `${t.rel} must pass bottom sentinel through after Jump-to-Top evicts tail turn`);
    mockScroller.remove();

    // Multi-tab floating popover click regression test (catches missing helpers like clamp on Tab 2!)
    const walkNodes = (root, out = []) => {
      if (!root || typeof root !== 'object') return out;
      out.push(root);
      if (Array.isArray(root.children)) {
        for (const ch of root.children) walkNodes(ch, out);
      }
      return out;
    };
    const findNodesByClass = (root, cls) =>
      walkNodes(root).filter((n) => typeof n.className === 'string' && n.className.split(/\s+/).includes(cls));
    const triggerBtn =
      walkNodes(win.document.body).find(
        (n) => n.id === 'agy-el-fab' || (typeof n.className === 'string' && n.className.split(/\s+/).includes('agy-us-ctrl-btn'))
      ) || null;
    assert.ok(triggerBtn, `${t.rel} must mount popover trigger button`);
    triggerBtn.click();
    const popClass = t.key === '__AGY_REMOTE_SNOW_FX_V1__' ? 'agy-us-popover' : 'agy-el-popover';
    const tabClass = t.key === '__AGY_REMOTE_SNOW_FX_V1__' ? 'agy-us-tab' : 'agy-el-tab';
    const eqClass = t.key === '__AGY_REMOTE_SNOW_FX_V1__' ? 'agy-us-dot-eq' : 'agy-el-dot-eq';
    let activePop = findNodesByClass(win.document.body, popClass)[0];
    assert.ok(activePop, `${t.rel} must open popover on trigger click`);
    const initialTabs = findNodesByClass(activePop, tabClass);
    assert.ok(initialTabs.length >= 2, `${t.rel} popover must render at least 2 tabs`);
    // Click Tab 2 (FX / Options), verify popover stays open and renders 16-column dot-matrix equalizer
    initialTabs[1].click();
    activePop = findNodesByClass(win.document.body, popClass)[0];
    assert.ok(activePop, `${t.rel} popover must stay open when switching to Tab 2 (no crash!)`);
    const eqNodes = findNodesByClass(activePop, eqClass);
    assert.equal(eqNodes.length, 1, `${t.rel} Tab 2 must render dot-matrix equalizer`);
    assert.equal(eqNodes[0].children.length, 16, `${t.rel} dot-matrix equalizer must have 16 columns`);
    // Click Tab 3 (Pet) if present, then switch back to Tab 1 (Theme) and close/reopen cleanly
    const tab2Tabs = findNodesByClass(activePop, tabClass);
    if (tab2Tabs.length >= 3) {
      tab2Tabs[2].click();
      activePop = findNodesByClass(win.document.body, popClass)[0];
      assert.ok(activePop, `${t.rel} popover must stay open when switching to Tab 3`);
    }
    const backTabs = findNodesByClass(activePop, tabClass);
    backTabs[0].click();
    activePop = findNodesByClass(win.document.body, popClass)[0];
    assert.ok(activePop, `${t.rel} popover must switch back to Tab 1 cleanly`);
    // Close via trigger button and verify reopening works
    triggerBtn.click();
    assert.equal(findNodesByClass(win.document.body, popClass).length, 0, `${t.rel} popover must close on second trigger click`);
    triggerBtn.click();
    assert.equal(findNodesByClass(win.document.body, popClass).length, 1, `${t.rel} popover must reopen cleanly after switching tabs`);
    triggerBtn.click();

    // Same-theme idempotency: repeat rescan MUST NOT strip/re-add attributes (prevents center logo & button flicker!)
    let strippedDuringSameTheme = false;
    const origRemoveAttr = mockHeading.removeAttribute.bind(mockHeading);
    mockHeading.removeAttribute = (k) => {
      if (k === 'data-agy-el-ink') strippedDuringSameTheme = true;
      return origRemoveAttr(k);
    };
    (api.reconcile || api.refresh)();
    assert.equal(strippedDuringSameTheme, false, `${t.rel} must NOT strip data-agy-el-ink during same-theme rescan`);
    mockHeading.removeAttribute = origRemoveAttr;

    // Circular solid black Voice/Dictation button inside composer must remain intact under Light Helium theme (no gray washout!)
    api[t.setThemeMethod]('helium');
    assert.equal(
      mockVoiceActionBtn.getAttribute('data-agy-el-surface'),
      null,
      `${t.rel} must preserve solid circular Voice/Dictation action button inside composer on light Helium theme`
    );
    assert.equal(
      mockVoiceActionBtn.getAttribute('data-agy-el-ink'),
      null,
      `${t.rel} must preserve crisp white icon ink on solid circular Voice/Dictation action button`
    );
    api[t.setThemeMethod]('christmas');

    // Zero-flash synchronous pre-paint harmonization of offscreen sliding mobile bottom sheet
    api.harmonizeAddedNodes([{ addedNodes: [mockOffscreenBottomSheet] }]);
    assert.equal(
      mockOffscreenBottomSheet.getAttribute('data-agy-el-surface'),
      'popover',
      `${t.rel} must immediately harmonize offscreen slide-up mobile bottom sheets before first paint`
    );

    api.setLang('en');
    assert.equal(api.getLang(), 'en');
    api.setLang('zh');
    assert.equal(api.getLang(), 'zh');

    // Applying custom theme persists into shared localStorage library
    assert.equal(api.applyAgentThemeJson(validJson), true);
    assert.equal(api.listCustomThemes().length, 1);
    assert.ok(storage.get('agy_custom_agent_themes_v1'));

    // Cleanup on destroy removes all harmonized surface/ink/border/accent/media/antifold tags & beta badge
    api.destroy();
    assert.equal(mockSidebar.getAttribute('data-agy-el-surface'), null);
    assert.equal(mockSidebarInner.getAttribute('data-agy-el-surface'), null);
    assert.equal(mockHeading.getAttribute('data-agy-el-ink'), null);
    assert.equal(mockFadeOverlay.getAttribute('data-agy-el-surface'), null);
    assert.equal(mockSpinnerSvg.getAttribute('data-agy-el-accent'), null);
    assert.equal(mockSandboxedIframe.getAttribute('data-agy-el-media'), null);
    assert.equal(win.document.documentElement.getAttribute('data-agy-antifold'), null);
    assert.equal(win.document.body.children.some((n) => n && n.id === 'agy-beta-badge'), false);
  }
});

// 10. Optional live upstream SVG proxy test (enabled unless OFFLINE=1)
if (process.env.OFFLINE !== '1') {
  await test('All 9 upstream /themes/*.svg assets proxy with CORS and valid SVG', async () => {
    const names = [
      'home-carbon.svg',
      'chat-carbon.svg',
      'chatcol-carbon.svg',
      'home-neon.svg',
      'chat-neon.svg',
      'chatcol-neon.svg',
      'home-helium.svg',
      'chat-helium.svg',
      'chatcol-helium.svg',
    ];
    for (const name of names) {
      const r = await get('/themes/' + name);
      assert.equal(r.status, 200, `${name} should return 200`);
      assert.equal(r.headers.get('Content-Type'), 'image/svg+xml; charset=utf-8');
      assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://antigravity.google.com');
      const txt = await r.text();
      assert.ok(txt.includes('<svg'), `${name} should contain <svg`);
    }
  });
}

console.log(`\nAll ${passed} test suites passed!`);
