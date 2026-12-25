"use client";

import { createContext, use, useEffect, useSyncExternalStore } from "react";
import { translateKey, type MessageKey } from "@/i18n";
import { findLanguage, webLanguage, type LanguageCode } from "@/lib/languages";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";

const STORAGE_KEY = "akhada.language";
const DEFAULT_LANGUAGE: LanguageCode = "en-IN";

const LanguageContext = createContext<LanguageCode>(DEFAULT_LANGUAGE);

function currentLanguage(): LanguageCode {
  return findLanguage(readSetting(STORAGE_KEY))?.code ?? DEFAULT_LANGUAGE;
}

export function setLanguage(code: LanguageCode) {
  writeSetting(STORAGE_KEY, code);
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const language = useSyncExternalStore(
    subscribeToSettings,
    currentLanguage,
    () => DEFAULT_LANGUAGE,
  );

  useEffect(() => {
    document.documentElement.lang = webLanguage(language);
  }, [language]);

  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export function useLanguage() {
  const language = use(LanguageContext);
  return {
    language,
    t: (key: MessageKey, values?: Record<string, string | number>) =>
      translateKey(language, key, values),
  };
}
