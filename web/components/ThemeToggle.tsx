"use client";

import { useLocale } from "./LocaleProvider";

export function ThemeToggle() {
  const { t } = useLocale();
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("signalweb-theme", next);
    } catch {
      /* storage can be disabled; the session still switches */
    }
  }

  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={t("切换深浅色", "Toggle color theme")}>
      <span className="theme-toggle__to-dark">{t("深色", "Dark")}</span>
      <span className="theme-toggle__to-light">{t("浅色", "Light")}</span>
    </button>
  );
}

