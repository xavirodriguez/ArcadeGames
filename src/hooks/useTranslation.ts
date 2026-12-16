import { useState, useEffect } from "react";
import { I18nService, Locale } from "../services/I18nService";
import { en } from "../locales/en";
import { es } from "../locales/es";

const translations = { en, es };

/**
 * Dictionary type with indexable sections. Each section (e.g. `menu`, `blindstation`,
 * `adventure`) is a `Record<string, string>` so consumers can look up dynamic keys
 * (`t.menu[sanitizedGameKey]`, `t.blindstation[key]`) without `as any` casts.
 */
export type TranslationDict = Record<string, Record<string, string> | undefined>;

/**
 * Hook to access translations and locale management.
 */
export function useTranslation() {
  const [locale, setLocale] = useState<Locale>(I18nService.getLocale());

  useEffect(() => {
    return I18nService.subscribe(setLocale);
  }, []);

  const t = (translations[locale] || translations["en"] || en) as unknown as TranslationDict;

  return {
    t: t as TranslationDict,
    locale,
    toggleLanguage: () => I18nService.toggleLocale(),
    setLanguage: (l: Locale) => I18nService.setLocale(l),
  };
}
