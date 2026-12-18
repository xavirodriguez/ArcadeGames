import { useState, useEffect } from "react";
import { I18nService, Locale } from "../services/I18nService";
import { en } from "../locales/en";
import { es } from "../locales/es";

const translations = { en, es };

/**
 * Dictionary type matching the runtime locale structure (see `src/locales/en.ts`).
 * Sections such as `menu`, `daily`, `common` are flat `Record<string, string>`;
 * nested sections such as `mutators`, `missions`, `campaign.poc` contain objects
 * with `name`/`description` (or similar) fields. Using `typeof en` keeps the type
 * aligned with the actual locale shape so consumers can access
 * `t.menu[sanitizedGameKey]`, `t.mutators[id].name`, `t.common.back`, etc. without
 * `as any` casts.
 */
export type TranslationDict = typeof en & Record<string, Record<string, string> | undefined>;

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
    t,
    locale,
    toggleLanguage: () => I18nService.toggleLocale(),
    setLanguage: (l: Locale) => I18nService.setLocale(l),
  };
}
