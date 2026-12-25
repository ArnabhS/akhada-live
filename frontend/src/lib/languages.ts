// The backend keeps the matching Bulbul voices in backend/languages.py.
export const LANGUAGES = [
  { code: "hi-IN", nativeName: "हिन्दी" },
  { code: "bn-IN", nativeName: "বাংলা" },
  { code: "ta-IN", nativeName: "தமிழ்" },
  { code: "te-IN", nativeName: "తెలుగు" },
  { code: "mr-IN", nativeName: "मराठी" },
  { code: "gu-IN", nativeName: "ગુજરાતી" },
  { code: "kn-IN", nativeName: "ಕನ್ನಡ" },
  { code: "ml-IN", nativeName: "മലയാളം" },
  { code: "pa-IN", nativeName: "ਪੰਜਾਬੀ" },
  { code: "od-IN", nativeName: "ଓଡ଼ିଆ" },
  { code: "en-IN", nativeName: "English" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export function findLanguage(code: unknown) {
  return LANGUAGES.find((language) => language.code === code);
}

/** Sarvam calls Odia `od`; the web standard is `or`. */
export function webLanguage(code: LanguageCode): string {
  return code.replace(/^od/, "or");
}
