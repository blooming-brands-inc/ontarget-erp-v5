/**
 * DOM bootstrap for mocha.
 *
 * The only test in this repo renders a React component, so the runner needs a
 * DOM before mocha loads a test file. Without this the component test fails on
 * `document is not defined`, which is why it has never actually run.
 *
 * Loaded with `--require`, so it must not import anything from the app, and its
 * own import of @testing-library/react is deliberately absent: RTL registers its
 * cleanup against the global `afterEach` on import, and that hook does not exist
 * yet when `--require` files are loaded. It registers when the test file imports
 * RTL instead, which happens inside the running suite.
 */

import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});

const jsdom = dom.window as unknown as Record<string, unknown>;

// jsdom implements no layout engine, so these are absent entirely. Radix
// primitives and testing-library both reach for them.
jsdom.matchMedia ??= (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
});

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

jsdom.ResizeObserver ??= Observer;
jsdom.IntersectionObserver ??= Observer;

/**
 * Node defines several of these as read-only globals (`navigator` on Node 21+,
 * `performance`, `fetch`), so a plain assignment throws. defineProperty replaces
 * them without fighting the built-in descriptor.
 */
function expose(key: string, value: unknown): void {
  Object.defineProperty(globalThis, key, {
    value,
    writable: true,
    configurable: true,
  });
}

// Bind to the jsdom window: the unbound method throws when called from another
// realm.
expose("window", dom.window);
expose("document", dom.window.document);
expose("getComputedStyle", dom.window.getComputedStyle.bind(dom.window));

/**
 * Web classes that Node *also* defines, where jsdom's version must win.
 *
 * Node ships `Event`, `CustomEvent`, `Blob` and friends from undici. Leaving
 * them in place looks harmless until a library constructs `new Event(...)` and
 * hands it to `element.dispatchEvent()`, which rejects it: "parameter 1 is not
 * of type 'Event'" — two realms, two class identities. Radix's dismissable and
 * focus-scope layers do exactly that on mount, so a dialog either fails to
 * render or fires an AggregateError out of React's effects.
 */
for (const key of [
  "Event",
  "CustomEvent",
  "EventTarget",
  "MessageEvent",
  "Blob",
  "File",
  "FileList",
  "FormData",
  "DOMException",
]) {
  try {
    expose(key, jsdom[key]);
  } catch {
    // Not present in this jsdom build; the generic copy below may still cover it.
  }
}

/**
 * Copy everything else jsdom provides instead of hand-listing constructors.
 * A fixed list was already wrong once — `NodeFilter`, which Radix's focus scope
 * needs, was missing — and the failure mode is a runtime ReferenceError deep in
 * a dependency. Anything Node already owns is left alone so the DOM cannot
 * clobber `fetch`, `crypto`, `performance` or the timers.
 */
let copied = 0;
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (key === "window" || key === "document") continue;
  if (key in globalThis) continue;
  try {
    expose(key, jsdom[key]);
    copied += 1;
  } catch {
    // Some window properties are accessors that throw on a detached call; they
    // are not needed to render a component.
  }
}

if (copied === 0) {
  throw new Error(
    "jsdom bootstrap copied no globals; the DOM is not actually installed.",
  );
}
