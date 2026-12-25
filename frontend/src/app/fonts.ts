import {
  Anek_Bangla,
  Anek_Devanagari,
  Anek_Gujarati,
  Anek_Gurmukhi,
  Anek_Kannada,
  Anek_Latin,
  Anek_Malayalam,
  Anek_Odia,
  Anek_Tamil,
  Anek_Telugu,
} from "next/font/google";

// One type family drawn for every script we support. Only Latin is preloaded;
// the browser fetches the others when a page uses their characters.
const latin = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--anek-latin", adjustFontFallback: false });
const devanagari = Anek_Devanagari({ subsets: ["devanagari"], axes: ["wdth"], variable: "--anek-devanagari", preload: false, adjustFontFallback: false });
const bangla = Anek_Bangla({ subsets: ["bengali"], axes: ["wdth"], variable: "--anek-bangla", preload: false, adjustFontFallback: false });
const tamil = Anek_Tamil({ subsets: ["tamil"], axes: ["wdth"], variable: "--anek-tamil", preload: false, adjustFontFallback: false });
const telugu = Anek_Telugu({ subsets: ["telugu"], axes: ["wdth"], variable: "--anek-telugu", preload: false, adjustFontFallback: false });
const gujarati = Anek_Gujarati({ subsets: ["gujarati"], axes: ["wdth"], variable: "--anek-gujarati", preload: false, adjustFontFallback: false });
const kannada = Anek_Kannada({ subsets: ["kannada"], axes: ["wdth"], variable: "--anek-kannada", preload: false, adjustFontFallback: false });
const malayalam = Anek_Malayalam({ subsets: ["malayalam"], axes: ["wdth"], variable: "--anek-malayalam", preload: false, adjustFontFallback: false });
const gurmukhi = Anek_Gurmukhi({ subsets: ["gurmukhi"], axes: ["wdth"], variable: "--anek-gurmukhi", preload: false, adjustFontFallback: false });
const odia = Anek_Odia({ subsets: ["oriya"], axes: ["wdth"], variable: "--anek-odia", preload: false, adjustFontFallback: false });

export const fontVariables = [
  latin,
  devanagari,
  bangla,
  tamil,
  telugu,
  gujarati,
  kannada,
  malayalam,
  gurmukhi,
  odia,
]
  .map((font) => font.variable)
  .join(" ");
