"use client";

import { Pause, Play, Volume2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Athlete } from "@/components/athlete";
import { LanguagePicker } from "@/components/language-picker";
import { setLanguage, useLanguage } from "@/components/language-provider";
import { Logo } from "@/components/logo";
import { LANGUAGES, webLanguage, type LanguageCode } from "@/lib/languages";
import { HERO_LINES } from "@/match/hero-lines";

const VIDEO = "https://youtu.be/8-jNmiPL1Qw";
const REP_MS = 2400; // one squat of the figure
const REPS_PER_LINE = 2;
const REPS_SHOWN = 10;

export default function HeroPage() {
  const { language, t } = useLanguage();
  const { rep, calling, playing, hear } = useCalls(language);
  const line = HERO_LINES[calling];

  // On a phone the row is wider than the screen, so it follows the language that is calling.
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const name = row.current?.querySelector<HTMLElement>("[data-calling]");
    if (row.current && name) row.current.scrollTo({ left: name.offsetLeft - (row.current.clientWidth - name.offsetWidth) / 2, behavior: "smooth" });
  }, [calling]);

  return (
    <main className="relative flex min-h-dvh flex-col overflow-clip bg-clay text-mitti">
      <div aria-hidden className="absolute inset-0 bg-[repeating-conic-gradient(from_0deg_at_50%_58%,rgb(255_255_255/0.07)_0_9deg,transparent_9deg_18deg)] lg:bg-[repeating-conic-gradient(from_0deg_at_73%_48%,rgb(255_255_255/0.07)_0_9deg,transparent_9deg_18deg)]" />

      <div className="relative mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-5 lg:px-10">
        <header className="flex items-center gap-2.5 pt-4 lg:pt-7">
          <Logo className="h-10 w-10 shrink-0 rounded-[12px] ring-2 ring-mitti/70" />
          <p className="mr-auto text-[1.3rem] leading-none font-extrabold whitespace-nowrap [font-stretch:115%]">AKHADA LIVE</p>
          <LanguagePicker />
        </header>

        <div className="grid flex-1 content-center items-center gap-x-12 gap-y-4 py-4 lg:grid-cols-[1.05fr_1fr]">
          <div className="max-lg:text-center">
            <h1 className="headline text-[clamp(2.1rem,9.6vw,3.2rem)] text-balance not-lang-en:text-[clamp(1.75rem,7.6vw,2.6rem)] lg:text-[clamp(3.5rem,6.4vw,5.6rem)] lg:not-lang-en:text-[clamp(2.8rem,4.6vw,4rem)]">
              {t("heroTitle")}
            </h1>
            <p className="mx-auto mt-2 max-w-[34rem] leading-snug text-pretty lg:mx-0 lg:mt-5 lg:text-[1.3rem]">{t("heroNote")}</p>
            <Actions className="mt-8 max-lg:hidden" />
          </div>

          <div className="relative mx-auto w-full max-w-[30rem]">
            <div className="relative mx-auto aspect-square w-[clamp(11rem,34dvh,27rem)] rounded-full bg-[radial-gradient(circle_at_50%_20%,#FBF1E1,#EFDCBC_75%)] lg:w-[min(100%,58dvh)]">
              <Athlete exercise="squats" className="absolute inset-x-[4%] top-[8%] h-[76%] w-[92%]" />
              <p key={rep} aria-hidden className="score rep-landed absolute top-[17%] left-[17%] text-[clamp(3rem,9dvh,6.5rem)] text-green">
                {rep}
              </p>
            </div>
            <div className="relative -mt-[clamp(2rem,6dvh,4rem)] flex min-h-[5rem] sm:min-h-[5.6rem] items-center gap-3 rounded-[24px] bg-white p-3.5 pl-5 text-ink shadow-[0_14px_40px_rgb(43_22_8/0.28)]">
              <p key={calling} lang={webLanguage(calling)} className="rise min-w-0 flex-1 text-left text-[1.15rem] leading-snug font-bold lg:text-[1.35rem]" data-testid="hero-line">
                {line.text}
              </p>
              <button
                type="button"
                onClick={hear}
                aria-pressed={playing}
                className="press flex min-h-12 shrink-0 items-center gap-2 rounded-[16px] bg-green px-4 font-extrabold text-white max-sm:rounded-full max-sm:px-3.5"
              >
                {playing ? <Pause aria-hidden size={19} /> : <Volume2 aria-hidden size={19} />}
                <span className="max-sm:sr-only">{t("hearIt")}</span>
              </button>
            </div>
          </div>

          <Actions className="lg:hidden" />
        </div>

        <ul ref={row} className="relative -mx-5 flex gap-1 overflow-x-auto px-5 pb-4 [scrollbar-width:none] lg:mx-0 lg:justify-between lg:px-0 lg:pb-7">
          {LANGUAGES.map(({ code, nativeName }) => (
            <li key={code} data-calling={code === calling || undefined} className="shrink-0">
              <button
                type="button"
                lang={webLanguage(code)}
                aria-pressed={code === language}
                onClick={() => setLanguage(code)}
                className={`min-h-11 rounded-full px-3.5 font-bold transition-colors ${code === calling ? "bg-mitti text-clay" : "text-mitti"}`}
              >
                {nativeName}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

function Actions({ className }: { className: string }) {
  const { t } = useLanguage();
  return (
    <div className={className}>
      <div className="flex flex-col gap-2.5 lg:flex-row lg:gap-3.5">
        <Link href="/today" className="press flex min-h-15 items-center justify-center rounded-[22px] bg-mitti px-8 text-center text-[1.45rem] leading-tight font-extrabold text-clay not-lang-en:text-[1.2rem]">
          {t("tryNow")}
        </Link>
        <Link href="/match?sample=1" className="press flex min-h-13 items-center justify-center rounded-[22px] border-2 border-mitti/70 px-6 py-2 text-center text-[1.05rem] leading-tight font-bold not-lang-en:text-base">
          {t("sampleWatch")}
        </Link>
      </div>
      <a href={VIDEO} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4 max-lg:flex max-lg:justify-center lg:mt-3">
        <Play aria-hidden size={16} className="fill-current" />
        {t("watchVideo")}
      </a>
    </div>
  );
}

/** Counts along with the figure and lets each language call a few reps, starting with the player's own. */
function useCalls(language: LanguageCode) {
  const start = { from: language, reps: 0, turn: 0 };
  const [at, setAt] = useState(start);
  if (at.from !== language) setAt(start);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      // The line stays while its voice is playing.
      setAt(({ from, reps, turn }) => ({ from, reps: reps + 1, turn: !playing && (reps + 1) % REPS_PER_LINE === 0 ? turn + 1 : turn }));
    }, REP_MS);
    return () => clearInterval(timer);
  }, [playing]);

  // Changing the language, or leaving the page, stops the voice.
  useEffect(() => () => audio.current?.pause(), [language]);

  const first = LANGUAGES.findIndex(({ code }) => code === at.from);
  const calling = LANGUAGES[(first + at.turn) % LANGUAGES.length].code;

  function hear() {
    if (playing) return audio.current?.pause();
    const voice = new Audio(`/lines/${calling}/${HERO_LINES[calling].file}`);
    audio.current = voice;
    voice.onpause = () => setPlaying(false); // also when it ends
    setPlaying(true);
    voice.play().catch(() => setPlaying(false));
  }

  return { rep: (at.reps % REPS_SHOWN) + 1, calling, playing, hear };
}
