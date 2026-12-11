import "server-only";
import { cookies } from "next/headers";
import { reportLanguageCookie, reportLanguageOf, translator, uiLanguageCookie, uiLanguageOf } from "./locale";

export async function getLocale() {
  const store = await cookies();
  const language = uiLanguageOf(store.get(uiLanguageCookie)?.value);
  return {
    language,
    reportLanguage: reportLanguageOf(store.get(reportLanguageCookie)?.value),
    t: translator(language),
  };
}
