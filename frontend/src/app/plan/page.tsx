"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { PageTitle } from "@/components/top-bar";
import { readPlanPhoto } from "@/lib/api";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { MAX_ROUNDS } from "@/match/changes";
import { countSets, EXERCISES, FEWEST_REPS, fromPaper, MOST_REPS, newItem, planDays, type PaperRow, type PlanItem } from "@/match/plan";
import { savePlan, usePlan } from "@/match/use-plan";

type View =
  | { step: "start" }
  | { step: "reading"; photo: string }
  | { step: "trouble"; message: "planFailed" | "planEmpty" }
  | { step: "review"; rows: PaperRow[]; day?: string; items: PlanItem[] };

const main = "press flex min-h-15 w-full shrink-0 items-center justify-center gap-2.5 rounded-[20px] px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted";
const plain = "press min-h-13 w-full shrink-0 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold";

/** The player's own workout plan: read from a photo, checked by the player, then played as the next matches. */
export default function PlanPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const saved = usePlan();
  const [view, setView] = useState<View>({ step: "start" });
  const [draft, setDraft] = useState<PlanItem[] | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => requestRef.current?.abort(), []);
  const photo = view.step === "reading" ? view.photo : "";
  useEffect(() => () => URL.revokeObjectURL(photo), [photo]);

  async function read(file: File) {
    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    setDraft(null);
    try {
      const small = await shrinkPhoto(file);
      if (request.signal.aborted) return;
      setView({ step: "reading", photo: URL.createObjectURL(small) });
      const rows = await readPlanPhoto(small, request.signal);
      if (request.signal.aborted) return;
      const day = planDays(rows)[0];
      setView(rows.length ? { step: "review", rows, day, items: fromPaper(rows, day).items } : { step: "trouble", message: "planEmpty" });
    } catch {
      if (!request.signal.aborted) setView({ step: "trouble", message: "planFailed" });
    }
  }

  function cancel() {
    requestRef.current?.abort();
    setView({ step: "start" });
  }

  function use(items: PlanItem[] | null) {
    savePlan(items);
    router.push("/");
  }

  const reviewing = view.step === "review";
  const items = reviewing ? view.items : (draft ?? saved);
  const setItems = (next: PlanItem[]) => (reviewing ? setView({ ...view, items: next }) : setDraft(next));
  const days = reviewing ? planDays(view.rows) : [];
  const others = reviewing ? fromPaper(view.rows, view.day).others : [];
  const editing = items !== null && (reviewing || view.step === "start");

  const choose = (first: boolean) => (
    <button type="button" onClick={() => inputRef.current?.click()} className={first ? `${main} bg-green` : plain}>
      {first && <CameraIcon />}
      {t(first ? "planPhoto" : "planOther")}
    </button>
  );

  return (
    <div className="flex flex-1 flex-col gap-3.5 pb-4">
      <PageTitle title={t("planTitle")} note={editing ? undefined : t("planIntro")} />
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        data-testid="plan-photo"
        onChange={({ target }) => {
          const file = target.files?.[0];
          // Cleared, so that the same photo can be chosen again.
          target.value = "";
          if (file) void read(file);
        }}
      />

      {!editing && (
        <div aria-live="polite" className="ground flex min-h-64 flex-1 flex-col items-center justify-center gap-4 rounded-[28px] p-5 text-center">
          {view.step === "reading" ? (
            <>
              <div className="relative overflow-hidden rounded-[14px] bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element -- a photo that exists only on this device */}
                <img src={view.photo} alt="" className="max-h-[38dvh] max-w-full" />
                <span aria-hidden className="scan absolute inset-x-0 top-0 h-1.5 bg-clay" />
              </div>
              <p className="text-[1.3rem] leading-snug font-extrabold">{t("planReading")}</p>
            </>
          ) : (
            <>
              <Page />
              {view.step === "trouble" && (
                <p role="alert" className="text-[1.2rem] leading-snug font-extrabold">
                  {t(view.message)}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {editing && (
        <>
          {days.length > 0 && reviewing && (
            <div role="group" aria-label={t("planDay")}>
              <p className="font-extrabold">{t("planDay")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {days.map((day) => (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={day === view.day}
                    onClick={() => setView({ ...view, day, items: fromPaper(view.rows, day).items })}
                    className={`min-h-11 rounded-[14px] px-4 py-1.5 leading-tight font-bold break-words ${day === view.day ? "bg-green text-white" : "bg-sand"}`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          )}

          {items.length === 0 && <p className="rounded-[22px] bg-white px-[18px] py-4 text-[1.15rem] leading-snug font-bold">{t("planNone")}</p>}
          <ul className="flex flex-col gap-2.5">
            {items.map((item) => {
              const change = (part: Partial<PlanItem>) => setItems(items.map((other) => (other === item ? { ...item, ...part } : other)));
              return (
                <li key={item.exercise} data-testid="plan-item" className="rounded-[22px] bg-white px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h2 className="min-w-0 flex-1 text-[1.2rem] leading-tight font-extrabold">{t(item.exercise)}</h2>
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((other) => other !== item))}
                      className="press -mr-2 min-h-11 shrink-0 px-2 font-bold text-clay"
                    >
                      {t("remove")}
                    </button>
                  </div>
                  <div className="mt-1 grid grid-cols-2 gap-3">
                    <Stepper label={t("sets")} value={item.sets} low={1} high={item.sets + MAX_ROUNDS - countSets(items)} onChange={(sets) => change({ sets })} />
                    <Stepper label={t("reps")} value={item.reps} low={FEWEST_REPS} high={MOST_REPS} onChange={(reps) => change({ reps })} />
                  </div>
                </li>
              );
            })}
          </ul>

          {countSets(items) >= MAX_ROUNDS ? (
            <p className="text-sm leading-snug text-muted">{t("planLimit", { n: MAX_ROUNDS })}</p>
          ) : (
            items.length < EXERCISES.length && (
              <div className="flex flex-wrap gap-2">
                {EXERCISES.filter((exercise) => !items.some((item) => item.exercise === exercise)).map((exercise) => (
                  <button
                    key={exercise}
                    type="button"
                    onClick={() => setItems([...items, newItem(exercise)])}
                    className="press min-h-11 rounded-[14px] border border-line px-3.5 py-1.5 leading-tight font-bold"
                  >
                    + {t(exercise)}
                  </button>
                ))}
              </div>
            )
          )}

          {others.length > 0 && (
            <section className="rounded-[22px] border border-line px-4 py-3">
              <h2 className="leading-tight font-extrabold">{t("planCant")}</h2>
              <p className="mt-1 leading-snug break-words text-muted">{others.join(", ")}</p>
            </section>
          )}
        </>
      )}

      <div className="mt-auto flex flex-col gap-2.5">
        {editing ? (
          <>
            <button type="button" disabled={!items.length} onClick={() => use(items)} data-testid="use-plan" className={`${main} bg-clay`}>
              {t("planUse")}
            </button>
            {choose(false)}
            {saved && !reviewing && (
              <button type="button" onClick={() => use(null)} className="min-h-11 font-bold text-clay underline underline-offset-4">
                {t("planStop")}
              </button>
            )}
          </>
        ) : view.step === "reading" ? (
          <button type="button" onClick={cancel} className={plain}>
            {t("cancel")}
          </button>
        ) : (
          choose(true)
        )}
        <p className="text-center text-[0.82rem] leading-snug text-muted">{t("planPrivacy")}</p>
        <Link href="/" className="grid min-h-11 place-items-center font-bold text-green underline underline-offset-4">
          {t("backToToday")}
        </Link>
      </div>
    </div>
  );
}

function Stepper({ label, value, low, high, onChange }: { label: string; value: number; low: number; high: number; onChange: (value: number) => void }) {
  const { t } = useLanguage();
  const button = "press grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-sand text-2xl leading-none font-extrabold disabled:opacity-40";
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm leading-tight text-muted">{label}</p>
      <div className="mt-1 flex items-center justify-between gap-1">
        <button type="button" disabled={value <= low} onClick={() => onChange(value - 1)} aria-label={t("less")} className={button}>
          −
        </button>
        <span aria-live="polite" className="text-[1.6rem] leading-none font-extrabold tabular-nums">
          {value}
        </span>
        <button type="button" disabled={value >= high} onClick={() => onChange(value + 1)} aria-label={t("more")} className={button}>
          +
        </button>
      </div>
    </div>
  );
}

function CameraIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-none stroke-current" strokeWidth="2.2" strokeLinejoin="round">
      <path d="M4 7h3.5L9 4.5h6L16.5 7H20a1.5 1.5 0 011.5 1.5v9A1.5 1.5 0 0120 19H4a1.5 1.5 0 01-1.5-1.5v-9A1.5 1.5 0 014 7z" />
      <circle cx="12" cy="13" r="3.6" />
    </svg>
  );
}

/** A coach's handwritten page: a figure and tally marks for each exercise. */
function Page() {
  return (
    <svg viewBox="0 0 200 220" aria-hidden className="h-52">
      <g transform="rotate(-4 100 110)">
        <rect x="28" y="14" width="144" height="194" rx="10" className="fill-white stroke-line" strokeWidth="2" />
        <path d="M46 44h70" className="stroke-clay" strokeWidth="9" strokeLinecap="round" />
        {[82, 124, 166].map((y, row) => (
          <g key={y} className="fill-none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="56" cy={y - 12} r="5" className="fill-ink" />
            <path d={[`M56 ${y - 5}v10l-9 5M56 ${y + 5}l7 9M56 ${y - 1}h13`, `M56 ${y - 5}v11l-8 11M56 ${y + 6}l8 11M56 ${y}l-10-11M56 ${y}l10-11`, `M56 ${y - 5}v11l-3 11M56 ${y + 6}l3 11M56 ${y}l-5-14M56 ${y}l5-14`][row]} className="stroke-ink" />
            <path d={`M90 ${y - 12}v20M102 ${y - 12}v20M114 ${y - 12}v20${row === 1 ? "" : `M126 ${y - 12}v20M84 ${y + 6}L132 ${y - 10}`}`} className="stroke-green" />
          </g>
        ))}
      </g>
    </svg>
  );
}
