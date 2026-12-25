import type { LanguageCode } from "@/lib/languages";
import { bn } from "./bn";
import { en, type Messages } from "./en";
import { gu } from "./gu";
import { hi } from "./hi";
import { kn } from "./kn";
import { ml } from "./ml";
import { mr } from "./mr";
import { od } from "./od";
import { pa } from "./pa";
import { ta } from "./ta";
import { te } from "./te";

const MESSAGES: Record<LanguageCode, Messages> = {
  "hi-IN": hi,
  "bn-IN": bn,
  "ta-IN": ta,
  "te-IN": te,
  "mr-IN": mr,
  "gu-IN": gu,
  "kn-IN": kn,
  "ml-IN": ml,
  "pa-IN": pa,
  "od-IN": od,
  "en-IN": en,
};

export type MessageKey = keyof Messages;

/** Looks up a string and fills in its `{name}` placeholders. */
export function translateKey(
  language: LanguageCode,
  key: MessageKey,
  values: Record<string, string | number> = {},
): string {
  return MESSAGES[language][key].replace(/\{(\w+)\}/g, (whole, name) =>
    name in values ? String(values[name]) : whole,
  );
}
