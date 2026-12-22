import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

export function loadScripts(files, globals = {}) {
  const context = createContext({ crypto: globalThis.crypto, ...globals });
  for (const filename of files) {
    const source = readFileSync(new URL(`../../${filename}`, import.meta.url), "utf8");
    runInContext(source, context, { filename });
  }
  return context.WebTraceTimer;
}

function eventTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
      if (!listeners.get(type)?.size) listeners.delete(type);
    },
    emit(type, details = {}) {
      for (const fn of [...(listeners.get(type) ?? [])]) {
        fn({ type, target: this, preventDefault() {}, stopPropagation() {}, ...details });
      }
    },
  };
}

export function createPage() {
  const shadows = new Map();
  function element(tag) {
    const captured = new Set();
    return {
      ...eventTarget(), tagName: tag.toUpperCase(), parentNode: null, children: [],
      style: { setProperty(key, value) { this[key] = value; } },
      offsetWidth: 180, offsetHeight: 112,
      getBoundingClientRect() { return { left: parseFloat(this.style.left), top: parseFloat(this.style.top) }; },
      attachShadow({ mode }) {
        const root = element("shadow");
        if (mode === "closed") shadows.set(this, root);
        return root;
      },
      append(...nodes) {
        for (const node of nodes) {
          node.remove();
          this.children.push(node);
          node.parentNode = this;
        }
      },
      remove() {
        if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
        this.parentNode = null;
      },
      setPointerCapture(id) { captured.add(id); },
      hasPointerCapture(id) { return captured.has(id); },
      releasePointerCapture(id) { captured.delete(id); },
    };
  }
  const document = { ...eventTarget(), createElement: element, documentElement: element("html"), hidden: false, fullscreenElement: null };
  const window = { ...eventTarget(), innerWidth: 1000, innerHeight: 600, CSSStyleSheet: class { replaceSync() {} } };
  function texts(node = document.documentElement) {
    if (node.textContent) return [node.textContent];
    return (shadows.get(node) ?? node).children.flatMap(texts);
  }
  return { document, window, texts, hosts: document.documentElement.children };
}

export function runContent(respond) {
  const page = createPage();
  const calls = [];
  const timers = new Map();
  const listeners = [];
  const logs = [];
  let now = 0;
  let nextId = 0;
  const { content_scripts: [entry] } = JSON.parse(readFileSync(new URL("../../manifest.json", import.meta.url)));
  const log = (...args) => logs.push(args);
  const runtime = {
    id: "test-extension",
    onMessage: { addListener: fn => listeners.push(fn) },
    async sendMessage(message) {
      calls.push(structuredClone(message));
      return respond(message, now);
    },
  };
  loadScripts(entry.js, {
    chrome: { runtime }, window: page.window, document: page.document,
    console: { log, warn: log, error: log },
    Date: class extends Date { static now() { return now; } },
    setInterval(fn, ms) {
      timers.set(++nextId, { fn, ms });
      return nextId;
    },
    clearInterval(id) { timers.delete(id); },
  });
  return {
    ...page, calls, logs,
    intervals: () => [...timers.values()].map(t => t.ms).sort((a, b) => a - b),
    tick(at) {
      now = at;
      for (const { fn, ms } of [...timers.values()]) if (at % ms === 0) fn();
    },
    deliver(type, id = runtime.id) {
      let response;
      for (const listener of listeners) {
        listener({ type }, { id }, reply => { response = reply; });
      }
      return response;
    },
  };
}

export function pointer(host, type, x, y, overrides = {}) {
  host.emit(type, { clientX: x, clientY: y, pointerId: 1, button: 0, isPrimary: true, isTrusted: true, ...overrides });
}
