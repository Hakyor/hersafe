/**
 * HerSafe header controls guarantee.
 * Every page gets the same header controls (theme + language) in the same
 * order, even if its hand-written HTML omitted them.
 */
(function () {
  function makeBtn(html) {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = html.trim();
    return wrapper.firstElementChild;
  }

  function run() {
    document.querySelectorAll(".header-actions").forEach((actions) => {
      const toggle = actions.querySelector(".nav-toggle");
      let theme = actions.querySelector("[data-action='toggle-theme']");
      let lang = actions.querySelector("[data-action='toggle-lang']");

      if (!theme) {
        theme = makeBtn(`<button class="icon-btn" data-action="toggle-theme" aria-label="Toggle dark mode"><span data-theme-icon></span></button>`);
        actions.insertBefore(theme, toggle || null);
      }
      if (!lang) {
        lang = makeBtn(`<button type="button" class="lang-btn" data-action="toggle-lang">العربية</button>`);
        actions.insertBefore(lang, toggle || null);
      }
      lang.classList.remove("icon-btn");
      lang.classList.add("lang-btn");
      lang.removeAttribute("data-i18n"); // label is managed by i18n.js (always the OTHER language)

      // Consistent order: [auth] [lang] [theme] [menu]
      actions.insertBefore(lang, theme);
      if (toggle) actions.appendChild(toggle);
    });

    if (window.HerSafeI18n) HerSafeI18n.apply(document);
    if (window.HERSAFE_DICT) {
      const label = HerSafeI18n.t("common.language");
      document.querySelectorAll("[data-action='toggle-lang']").forEach((b) => { if (label) b.textContent = label; });
    }
    if (window.HerSafeTheme) window.HerSafeTheme.apply(window.HerSafeTheme.detect());
  }

  document.addEventListener("DOMContentLoaded", run);
})();
