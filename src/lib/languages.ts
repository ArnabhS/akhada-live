// Codes and voices checked against docs.sarvam.ai on 2026-12-25.
// Odia is `od-IN` on every endpoint we use (some realtime APIs want `or-IN`).
export const LANGUAGES = [
  { code: "hi-IN", name: "Hindi", nativeName: "हिन्दी", speaker: "ratan_hi_sports" },
  { code: "bn-IN", name: "Bengali", nativeName: "বাংলা", speaker: "arnab_bn_conversation" },
  { code: "ta-IN", name: "Tamil", nativeName: "தமிழ்", speaker: "aravind_ta_ads" },
  { code: "te-IN", name: "Telugu", nativeName: "తెలుగు", speaker: "kavitha_te_conversation" },
  { code: "mr-IN", name: "Marathi", nativeName: "मराठी", speaker: "nilesh_mr_conversation" },
  { code: "gu-IN", name: "Gujarati", nativeName: "ગુજરાતી", speaker: "bhavik_gu_conversation" },
  { code: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ", speaker: "chetan_kn_conversation" },
  { code: "ml-IN", name: "Malayalam", nativeName: "മലയാളം", speaker: "midhun_ml_companion" },
  { code: "pa-IN", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", speaker: "anand_pa_conversation" },
  { code: "od-IN", name: "Odia", nativeName: "ଓଡ଼ିଆ", speaker: "manas_or_customer" },
  { code: "en-IN", name: "English", nativeName: "English", speaker: "ashwin_en_sports_energetic" },
] as const;

export type Language = (typeof LANGUAGES)[number];
export type LanguageCode = Language["code"];

export function findLanguage(code: unknown): Language | undefined {
  return LANGUAGES.find((language) => language.code === code);
}
