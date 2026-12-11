"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { translator, uiLanguageCookie, type UiLanguage } from "../lib/locale";

const LocaleContext = createContext<{ language: UiLanguage; t: ReturnType<typeof translator>; changeLanguage: (language: UiLanguage) => void } | null>(null);

export function LocaleProvider({ initialLanguage, children }: { initialLanguage: UiLanguage; children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage);
  function changeLanguage(next: UiLanguage) {
    document.cookie = `${uiLanguageCookie}=${next}; Path=/; Max-Age=31536000; SameSite=Strict`;
    document.documentElement.lang = next === "en" ? "en" : "zh-CN";
    setLanguage(next);
  }
  const t = useMemo(() => translator(language), [language]);
  return <LocaleContext.Provider value={{ language, t, changeLanguage }}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error("LocaleProvider is required");
  return locale;
}
