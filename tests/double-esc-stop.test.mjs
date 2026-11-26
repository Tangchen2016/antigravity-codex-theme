/**
 * tests/double-esc-stop.test.mjs — Double-Esc to Stop & Native Tiling Splitter CSS Tests
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function createGuardsHarness({ stopButtons = [], overlays = [], initialNow = 1000 } = {}) {
  let nowMs = initialNow;
  let nextTimerId = 1;
  const timers = new Map();
  const winListeners = new Map();
  const docElements = [];
  const attrs = new Map();

  const makeEl = (tag) => {
    const elAttrs = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      id: '',
      hidden: false,
      textContent: '',
      style: {},
      setAttribute(k, v) { elAttrs.set(k, String(v)); },
      getAttribute(k) { return elAttrs.has(k) ? elAttrs.get(k) : null; },
      removeAttribute(k) { elAttrs.delete(k); },
      getBoundingClientRect: () => ({ left: 100, top: 700, width: 200, height: 40 }),
      closest: () => null,
      remove() {
        const idx = docElements.indexOf(el);
        if (idx !== -1) docElements.splice(idx, 1);
      }
    };
    return el;
  };

  const headEl = {
    appendChild(el) {
      docElements.push(el);
      return el;
    }
  };
  const bodyEl = {
    classList: { contains: () => false },
    style: { removeProperty() {} },
    appendChild(el) {
      docElements.push(el);
      return el;
    }
  };

  const fakeDocument = {
    head: headEl,
    body: bodyEl,
    activeElement: null,
    documentElement: {
      style: { colorScheme: 'light', removeProperty() {} },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      removeAttribute: (k) => attrs.delete(k)
    },
    getElementById(id) {
      return docElements.find((el) => el.id === id) || null;
    },
    createElement: makeEl,
    getElementsByTagName: (t) => (t === 'head' ? [headEl] : []),
    querySelector: (sel) => {
      if (sel.includes('data-ag-has-suggestion')) return null;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel.includes('input-cancel-button')) return stopButtons;
      if (sel.includes('[role="dialog"]')) return overlays;
      return [];
    },
    createTreeWalker: () => ({ nextNode: () => false }),
    addEventListener() {},
    removeEventListener() {}
  };

  class FakeDate extends Date {
    constructor(...args) {
      if (args.length === 0) super(nowMs);
      else super(...args);
    }
    static now() {
      return nowMs;
    }
  }

  const fakeWindow = {
    Date: FakeDate,
    location: { pathname: '/c/11111111-1111-4111-8111-111111111111', href: 'https://127.0.0.1/c/11111111-1111-4111-8111-111111111111', search: '', protocol: 'https:' },
    navigator: { platform: 'MacIntel', onLine: true },
    innerWidth: 1280,
    innerHeight: 800,
    history: { pushState() {}, replaceState() {} },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener() {},
    setTimeout(fn) {
      const id = nextTimerId++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: () => 1
  };
  fakeWindow.window = fakeWindow;
  fakeWindow.top = fakeWindow;
  fakeWindow.parent = fakeWindow;
  fakeWindow.document = fakeDocument;
  fakeWindow.localStorage = { getItem: () => null, setItem() {} };
  fakeWindow.Storage = { prototype: fakeWindow.localStorage };
  fakeWindow.NodeFilter = { SHOW_ELEMENT: 1, SHOW_TEXT: 4 };

  const runtimeDir = path.join(ROOT_DIR, 'core', 'runtime');
  const code = ['00-head.js', '10-guards.js', '90-tail.js']
    .map((n) => fs.readFileSync(path.join(runtimeDir, n), 'utf8'))
    .join('\n');

  const sandbox = {
    ...fakeWindow,
    __AG_BOOT_PAYLOAD__: {
      version: '1.3.4-test',
      platform: 'darwin',
      enabled: true,
      preset: 'codex-pure-white',
      cssText: '',
      customCss: '',
      themeVars: {},
      i18nDict: {},
      modules: { theme: false, i18n: false, metrics: false, deadlockHealer: true, zoomShortcuts: true },
      selectors: {},
      userConfig: {},
      customJs: ''
    }
  };
  sandbox.window = sandbox;
  sandbox.top = sandbox;
  sandbox.parent = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`const __AG_BOOT_PAYLOAD__ = globalThis.__AG_BOOT_PAYLOAD__;\n${code}`, sandbox);

  const dispatchWinEvent = (type, ev) => {
    const list = winListeners.get(type) || [];
    for (const fn of list) fn(ev);
  };

  return {
    sandbox,
    fakeDocument,
    setNow(ms) { nowMs = ms; },
    advance(ms) { nowMs += ms; },
    pressKey(key, extra = {}) {
      let prevented = false;
      let stopped = false;
      dispatchWinEvent('keydown', {
        key,
        isComposing: false,
        repeat: false,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        defaultPrevented: false,
        preventDefault() { prevented = true; },
        stopPropagation() { stopped = true; },
        ...extra
      });
      return { prevented, stopped };
    },
    getHint() {
      return fakeDocument.getElementById('ag-double-esc-hint');
    }
  };
}

function makeStopButton({ pane = null, disabled = false, width = 28, height = 28 } = {}) {
  let clicks = 0;
  const btn = {
    disabled,
    hidden: false,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: 600, top: 880, width, height }),
    closest: () => null,
    click() { clicks += 1; },
    getClicks: () => clicks
  };
  if (pane) pane.attachStopButton(btn);
  return btn;
}

test('Double-Esc arms on first Esc with hint and clicks stop on second Esc within 900ms', () => {
  const stopBtn = makeStopButton();
  const h = createGuardsHarness({ stopButtons: [stopBtn], initialNow: 10_000 });

  const first = h.pressKey('Escape');
  assert.equal(first.prevented, false);
  assert.equal(stopBtn.getClicks(), 0);
  assert.equal(h.getHint()?.hidden, false);
  assert.equal(h.getHint()?.textContent, '再按一次 Esc 停止生成');

  h.advance(350);
  const second = h.pressKey('Escape');
  assert.equal(second.prevented, true);
  assert.equal(second.stopped, true);
  assert.equal(stopBtn.getClicks(), 1);
  assert.equal(h.getHint()?.hidden, true);
});

test('Double-Esc ignores second Esc after >900ms window or after intervening non-Esc key', () => {
  const stopBtn = makeStopButton();
  const h = createGuardsHarness({ stopButtons: [stopBtn], initialNow: 20_000 });

  h.pressKey('Escape');
  assert.equal(h.getHint()?.hidden, false);

  h.advance(950);
  h.pressKey('Escape');
  assert.equal(stopBtn.getClicks(), 0, 'Expired >900ms second Esc should only re-arm');
  assert.equal(h.getHint()?.hidden, false);

  h.advance(100);
  h.pressKey('a');
  assert.equal(h.getHint()?.hidden, true, 'Typing another key should disarm');

  h.advance(100);
  h.pressKey('Escape');
  assert.equal(stopBtn.getClicks(), 0, 'Esc after disarming must not trigger stop');
});

test('Open dialog/menu overlay blocks Double-Esc arming and stopping', () => {
  const stopBtn = makeStopButton();
  const dialog = {
    hidden: false,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: 200, top: 100, width: 400, height: 300 })
  };
  const h = createGuardsHarness({ stopButtons: [stopBtn], overlays: [dialog], initialNow: 30_000 });

  h.pressKey('Escape');
  h.advance(200);
  h.pressKey('Escape');
  assert.equal(stopBtn.getClicks(), 0);
  assert.equal(h.getHint(), null);
});

test('Multi-pane running selects the focused/active pane stop button', () => {
  const makePane = () => {
    const owned = new Set();
    return {
      attachStopButton(b) { owned.add(b); },
      contains(b) { return owned.has(b); },
      closest(sel) { return sel.includes('data-pane-id') ? this : null; }
    };
  };
  const pane1 = makePane();
  const pane2 = makePane();
  const stop1 = makeStopButton({ pane: pane1 });
  const stop2 = makeStopButton({ pane: pane2 });

  const h = createGuardsHarness({ stopButtons: [stop1, stop2], initialNow: 40_000 });
  h.fakeDocument.activeElement = {
    closest: (sel) => (sel.includes('data-pane-id') ? pane2 : null)
  };

  h.pressKey('Escape');
  h.advance(200);
  h.pressKey('Escape');

  assert.equal(stop1.getClicks(), 0);
  assert.equal(stop2.getClicks(), 1);
});

test('00-base.css restores visible 1px tiling splitter lines while keeping outer shell flat', () => {
  const baseCss = fs.readFileSync(path.join(ROOT_DIR, 'core', 'styles', '00-base.css'), 'utf8');
  assert.match(baseCss, /\[data-testid="tiling-splitter"\]\s*\{[^}]*--card-edge:\s*var\(--border/s);
  assert.match(baseCss, /\[data-testid="tiling-splitter"\]\[data-axis="horizontal"\]::before\s*\{[^}]*width:\s*1px/s);
  assert.match(baseCss, /\[data-testid="tiling-splitter"\]\[data-axis="vertical"\]::before\s*\{[^}]*height:\s*1px/s);
});
