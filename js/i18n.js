/**
 * HerSafe i18n
 *
 * - Applies translations to [data-i18n], [data-i18n-placeholder],
 *   [data-i18n-aria-label] and [data-i18n-title].
 * - Sets lang/dir immediately (before first paint) so there is no
 *   LTR/RTL flash.
 * - Watches the DOM, so anything injected later (nav, drawer, footer,
 *   API-rendered lists) is translated automatically.
 * - Fires "hersafe:i18n-ready" on first load AND on every language
 *   change. Page scripts that render data listen to this event instead
 *   of DOMContentLoaded, so they always render in the right language and
 *   re-render when the language is switched.
 */
(function () {
  const SUPPORTED = ["en", "ar"];
  const RTL_LANGS = ["ar"];
  const STORAGE_KEY = "hersafe:lang";
  const cache = {};
  let observer = null;
  let applying = false;

  function baseUrl() {
    const script = document.currentScript || document.querySelector('script[src*="i18n.js"]');
    const src = script ? script.getAttribute("src") || "" : "js/i18n.js";
    const a = document.createElement("a");
    a.href = src;
    return a.href.replace(/js\/i18n\.js.*$/, "");
  }
  const BASE = baseUrl();

  function get(obj, path) {
    return path.split(".").reduce((acc, key) => (acc && typeof acc === "object" && key in acc ? acc[key] : null), obj);
  }

  function safeStorage(fn) {
    try { return fn(); } catch (_) { return null; }
  }

  function detectLang() {
    const stored = safeStorage(() => localStorage.getItem(STORAGE_KEY));
    if (stored && SUPPORTED.includes(stored)) return stored;
    return "ar"; // HerSafe serves Egypt — Arabic by default.
  }

  function setDirection(lang) {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL_LANGS.includes(lang) ? "rtl" : "ltr";
  }

  // Set direction right now, before the body is parsed.
  setDirection(detectLang());

  async function loadDict(lang) {
    if (cache[lang]) return cache[lang];
    const res = await fetch(BASE + "translations/" + lang + ".json");
    if (!res.ok) throw new Error("Failed to load translations for " + lang);
    cache[lang] = await res.json();
    return cache[lang];
  }

  function applyTo(root, dict) {
    if (!dict || !root || !root.querySelectorAll) return;
    const nodes = [];
    if (root.nodeType === 1 && root.matches("[data-i18n],[data-i18n-placeholder],[data-i18n-aria-label],[data-i18n-title]")) nodes.push(root);
    root.querySelectorAll("[data-i18n],[data-i18n-placeholder],[data-i18n-aria-label],[data-i18n-title]").forEach((n) => nodes.push(n));
    nodes.forEach((el) => {
      let v;
      if ((v = el.getAttribute("data-i18n")) && (v = get(dict, v)) != null) {
        if (el.textContent !== v) el.textContent = v;
      }
      if ((v = el.getAttribute("data-i18n-placeholder")) && (v = get(dict, v)) != null) el.setAttribute("placeholder", v);
      if ((v = el.getAttribute("data-i18n-aria-label")) && (v = get(dict, v)) != null) el.setAttribute("aria-label", v);
      if ((v = el.getAttribute("data-i18n-title")) && (v = get(dict, v)) != null) el.setAttribute("title", v);
    });
  }

  function applyDict(dict) {
    applying = true;
    try {
      applyTo(document, dict);
      const title = get(dict, "meta.title");
      const desc = get(dict, "meta.description");
      const pageKey = document.body && document.body.getAttribute("data-page");
      const pageTitle = pageKey ? get(dict, "meta.pages." + pageKey) : null;
      if (pageTitle) document.title = pageTitle;
      else if (title) document.title = title;
      if (desc) {
        const m = document.querySelector('meta[name="description"]');
        if (m) m.setAttribute("content", desc);
      }
      // Language button always shows the OTHER language.
      document.querySelectorAll("[data-action='toggle-lang']").forEach((btn) => {
        const label = get(dict, "common.language");
        if (label) btn.textContent = label;
        const aria = get(dict, "common.switch_language");
        if (aria) btn.setAttribute("aria-label", aria);
      });
    } finally {
      applying = false;
    }
  }

  function startObserver() {
    if (observer || !window.MutationObserver) return;
    observer = new MutationObserver((mutations) => {
      if (applying || !window.HERSAFE_DICT) return;
      applying = true;
      try {
        mutations.forEach((m) => {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === 1) applyTo(n, window.HERSAFE_DICT);
          });
        });
      } finally {
        applying = false;
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  let current = null;
  async function setLang(lang) {
    if (!SUPPORTED.includes(lang)) lang = "ar";
    current = lang;
    setDirection(lang);
    safeStorage(() => localStorage.setItem(STORAGE_KEY, lang));
    let dict = {};
    try {
      dict = await loadDict(lang);
    } catch (err) {
      console.error(err);
    }
    if (current !== lang) return; // a newer switch won the race
    window.HERSAFE_DICT = dict;
    window.HERSAFE_LANG = lang;
    applyDict(dict);
    startObserver();
    document.dispatchEvent(new CustomEvent("hersafe:i18n-ready", { detail: { lang, dict } }));
  }

  function t(path, fallback) {
    const v = window.HERSAFE_DICT ? get(window.HERSAFE_DICT, path) : null;
    if (typeof v === "string") return v;
    return fallback != null ? fallback : "";
  }

  function toggleLang() {
    setLang((document.documentElement.lang || "ar") === "en" ? "ar" : "en");
  }

  window.HerSafeI18n = { setLang, toggleLang, t, apply: (root) => applyTo(root || document, window.HERSAFE_DICT), SUPPORTED };

  function boot() {
    setLang(detectLang());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-action='toggle-lang']")) toggleLang();
  });
})();
