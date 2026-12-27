import type { LanguageCode } from "../lib/languages";

/** One prepared line per language, copied from `public/lines/`, so the first page shows it with nothing to load. */
export const HERO_LINES: Record<LanguageCode, { text: string; file: string }> = {
  "hi-IN": { text: "वाह, तुमने वो rep एकदम साफ किया!", file: "clean-f13c423f.m4a" },
  "bn-IN": { text: "সাবাশ, তোমার ফর্মটা বেশ ক্লিন ছিল!", file: "clean-65f651fd.m4a" },
  "ta-IN": { text: "அருமை, அந்த rep சுத்தமா முடிஞ்சது!", file: "clean-1b13f021.m4a" },
  "te-IN": { text: "అద్భుతం, ఆ రెప్ చాలా నీట్ గా ఎండ్ అయింది!", file: "clean-12832f6e.m4a" },
  "mr-IN": { text: "अरे वा, तुझी ती शेवटची rep एकदम clean झाली!", file: "clean-3095f13c.m4a" },
  "gu-IN": { text: "વાહ, તમારો છેલ્લો rep એકદમ clean હતો!", file: "clean-61592557.m4a" },
  "kn-IN": { text: "ವಾವ್, ಕ್ಲೀನ್ ರೆಪ್, ನಿನ್ನ ಎನರ್ಜಿ ಭರ್ಜರಿ!", file: "clean-f15e99b4.m4a" },
  "ml-IN": { text: "ഗംഭീരമായ rep ആയിരുന്നു അത് നീ തീർത്തത്!", file: "clean-f929a037.m4a" },
  "pa-IN": { text: "ਵਾਹ! ਤੁਹਾਡਾ ਪਿਛਲਾ rep ਬਿਲਕੁਲ ਸਾਫ਼ ਸੀ!", file: "clean-32b001ef.m4a" },
  "od-IN": { text: "ଆରେ, ଏଇ ରିପ୍ ପୁରା ସଫା ଥିଲା!", file: "clean-b63bec4f.m4a" },
  "en-IN": { text: "Superb work, you nailed that rep!", file: "clean-b6d5647c.m4a" },
};
