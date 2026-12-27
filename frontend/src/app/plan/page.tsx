"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Athlete } from "@/components/athlete";
import { useLanguage } from "@/components/language-provider";
import { Clock, OwnMaker } from "@/components/own-maker";
import { PageTitle } from "@/components/top-bar";
import { useExerciseName } from "@/components/use-exercise-name";
import { readPlanPhoto } from "@/lib/api";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { MAX_ROUNDS } from "@/match/changes";
import { amounts, countSets, fromPaper, newItem, planDays, type PaperRow, type PlanItem } from "@/match/plan";
import { removeOwn, useOwn } from "@/match/use-own";
import { savePlan, usePlan } from "@/match/use-plan";
import { minutesOf, roundsOf, WORKOUTS } from "@/match/workouts";
import { isOwn, LIBRARY, type Exercise } from "@/tracking/exercises";
import { isTimed } from "@/tracking/moves";

type View =
  /** The plan being used or put together. With neither, the choice of workouts. */
  | { step: "start" }
  | { step: "choose" }
  | { step: "reading"; photo: string }
  | { step: "trouble"; message: "planFailed" | "planEmpty" }
  | { step: "review"; rows: PaperRow[]; day?: string; items: PlanItem[] };

const main = "press flex min-h-15 w-full shrink-0 items-center justify-center gap-2.5 rounded-[20px] px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted";
const plain = "press min-h-13 w-full shrink-0 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold";

/** Choose a workout: a ready-made one, one read from a photo, or one put together here. It is then played as the next matches. */
export default function PlanPage() {
  const { t } = useLanguage();
  const nameOf = useExerciseName();
  const own = useOwn();
  const router = useRouter();
  const saved = usePlan();
  const [view, setView] = useState<View>({ step: "start" });
  const [draft, setDraft] = useState<PlanItem[] | null>(null);
  const [making, setMaking] = useState(false);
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

  function open(items: readonly PlanItem[]) {
    setDraft([...items]);
    setView({ step: "start" });
    scrollTo(0, 0);
  }

  function use(items: PlanItem[] | null) {
    savePlan(items);
    router.push("/today");
  }

  const reviewing = view.step === "review";
  const items = reviewing ? view.items : (draft ?? saved);
  const setItems = (next: PlanItem[]) => (reviewing ? setView({ ...view, items: next }) : setDraft(next));
  const days = reviewing ? planDays(view.rows) : [];
  const others = reviewing ? fromPaper(view.rows, view.day).others : [];
  const editing = items !== null && (reviewing || view.step === "start");
  const choosing = !editing && view.step !== "reading";
  const full = countSets(items ?? []) >= MAX_ROUNDS;
  const add = (exercise: Exercise) => {
    if (items && !full && !items.some((item) => item.exercise === exercise)) setItems([...items, newItem(exercise)]);
  };

  /** Also takes it out of the workout in use, where only its number would be left. */
  function forget(exercise: Exercise) {
    if (!isOwn(exercise)) return;
    removeOwn(exercise);
    const without = (list: PlanItem[]) => list.filter((item) => item.exercise !== exercise);
    if (items) setItems(without(items));
    if (saved?.some((item) => item.exercise === exercise)) savePlan(without(saved).length ? without(saved) : null);
  }

  const choose = (first: boolean) => (
    <button type="button" onClick={() => inputRef.current?.click()} className={first ? `${plain} flex items-center justify-center gap-2` : plain}>
      {first && <CameraIcon />}
      {t(first ? "planPhoto" : "planOther")}
    </button>
  );

  if (making) {
    return (
      <div className="flex flex-1 flex-col gap-3.5 pb-4">
        <PageTitle title={t("ownExercise")} />
        <OwnMaker
          onCancel={() => setMaking(false)}
          onDone={(exercise) => {
            add(exercise);
            setMaking(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3.5 pb-4">
      <PageTitle title={t("planTitle")} />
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

      {view.step === "reading" && (
        <div aria-live="polite" className="ground flex min-h-64 flex-1 flex-col items-center justify-center gap-4 rounded-[28px] p-5 text-center">
          <div className="relative overflow-hidden rounded-[14px] bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element -- a photo that exists only on this device */}
            <img src={view.photo} alt="" className="max-h-[38dvh] max-w-full" />
            <span aria-hidden className="scan absolute inset-x-0 top-0 h-1.5 bg-clay" />
          </div>
          <p className="text-[1.3rem] leading-snug font-extrabold">{t("planReading")}</p>
        </div>
      )}

      {choosing && (
        <>
          {view.step === "trouble" && (
            <p role="alert" className="rounded-[22px] bg-white px-[18px] py-4 text-[1.15rem] leading-snug font-extrabold text-clay">
              {t(view.message)}
            </p>
          )}
          <h2 className="text-[1.2rem] leading-tight font-extrabold">{t("planReady")}</h2>
          <ul className="flex flex-col gap-2.5">
            {WORKOUTS.map(({ id, figure, items: ready }) => {
              const rounds = roundsOf(ready);
              return (
                <li key={id}>
                  <button type="button" data-testid={`workout-${id}`} onClick={() => open(ready)} className="press flex w-full items-center gap-3 rounded-[22px] bg-white py-2 pr-4 pl-2 text-left">
                    <span className="ground w-24 shrink-0 rounded-[18px] p-1">
                      <Athlete exercise={figure} className="h-20 w-full" />
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block text-[1.2rem] font-extrabold">{t(id)}</span>
                      <span className="mt-0.5 block text-[0.9rem] font-bold text-green">{t("roundsAndMinutes", { rounds: rounds.length, minutes: minutesOf(rounds) })}</span>
                      <span className="mt-1 block text-[0.9rem] leading-snug text-muted">{ready.map(({ exercise }) => nameOf(exercise)).join(", ")}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <h2 className="mt-1 text-[1.2rem] leading-tight font-extrabold">{t("planMake")}</h2>
        </>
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

          {items.length === 0 && reviewing && <p className="rounded-[22px] bg-white px-[18px] py-4 text-[1.15rem] leading-snug font-bold">{t("planNone")}</p>}
          <ul className="flex flex-col gap-2.5">
            {items.map((item) => {
              const { low, high, step } = amounts(item.exercise);
              const change = (part: Partial<PlanItem>) => setItems(items.map((other) => (other === item ? { ...item, ...part } : other)));
              return (
                <li key={item.exercise} data-testid="plan-item" className="rounded-[22px] bg-white px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h2 className="min-w-0 flex-1 text-[1.2rem] leading-tight font-extrabold">{nameOf(item.exercise)}</h2>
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
                    <Stepper label={t(isTimed(item.exercise) ? "seconds" : "reps")} value={item.reps} low={low} high={high} step={step} onChange={(reps) => change({ reps })} />
                  </div>
                </li>
              );
            })}
          </ul>

          {full ? (
            <p className="text-sm leading-snug text-muted">{t("planLimit", { n: MAX_ROUNDS })}</p>
          ) : (
            <section>
              <h2 className="text-[1.2rem] leading-tight font-extrabold">{t("planLibrary")}</h2>
              <ul className="mt-2 grid grid-cols-3 gap-2">
                {[...own.map(({ id }) => id), ...LIBRARY]
                  .filter((exercise) => !items.some((item) => item.exercise === exercise))
                  .map((exercise) => (
                    <li key={exercise} className="flex flex-col rounded-[18px] bg-white">
                      <button type="button" data-testid={`add-${exercise}`} onClick={() => add(exercise)} className="press flex w-full flex-1 flex-col items-center gap-1 px-1.5 pt-1.5 pb-2.5 text-center text-[0.9rem] leading-tight font-bold">
                        {isOwn(exercise) && isTimed(exercise) ? <Clock /> : <Athlete exercise={exercise} className="h-20 w-full" />}
                        <span className="max-w-full wrap-break-word">{nameOf(exercise)}</span>
                        {isTimed(exercise) && <span className="text-xs font-bold text-clay">{t("timer")}</span>}
                      </button>
                      {isOwn(exercise) && (
                        <button type="button" onClick={() => forget(exercise)} aria-label={`${t("remove")}: ${nameOf(exercise)}`} className="press min-h-11 text-[0.85rem] font-bold text-clay underline underline-offset-4">
                          {t("remove")}
                        </button>
                      )}
                    </li>
                  ))}
                <li>
                  <button type="button" data-testid="make-own" onClick={() => setMaking(true)} className="press flex h-full min-h-28 w-full flex-col items-center justify-center gap-1 rounded-[18px] border-2 border-dashed border-green px-1.5 py-2 text-center text-[0.9rem] leading-tight font-extrabold text-green">
                    <span aria-hidden className="text-4xl leading-none">
                      +
                    </span>
                    {t("ownExercise")}
                  </button>
                </li>
              </ul>
            </section>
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
            {reviewing && choose(false)}
            <button type="button" onClick={() => setView({ step: "choose" })} className={plain}>
              {t("planSwitch")}
            </button>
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
          <>
            <button type="button" data-testid="pick-own" onClick={() => open([])} className={`${main} bg-green`}>
              {t("planPick")}
            </button>
            {choose(true)}
            <p className="text-center text-[0.9rem] leading-snug">{t("planIntro")}</p>
          </>
        )}
        {(!editing || reviewing) && <p className="text-center text-[0.82rem] leading-snug text-muted">{t("planPrivacy")}</p>}
        <Link href="/today" className="grid min-h-11 place-items-center font-bold text-green underline underline-offset-4">
          {t("backToToday")}
        </Link>
      </div>
    </div>
  );
}

function Stepper({ label, value, low, high, step = 1, onChange }: { label: string; value: number; low: number; high: number; step?: number; onChange: (value: number) => void }) {
  const { t } = useLanguage();
  const button = "press grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-sand text-2xl leading-none font-extrabold disabled:opacity-40";
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm leading-tight text-muted">{label}</p>
      <div className="mt-1 flex items-center justify-between gap-1">
        <button type="button" disabled={value <= low} onClick={() => onChange(Math.max(low, value - step))} aria-label={t("less")} className={button}>
          −
        </button>
        <span aria-live="polite" className="text-[1.6rem] leading-none font-extrabold tabular-nums">
          {value}
        </span>
        <button type="button" disabled={value >= high} onClick={() => onChange(Math.min(high, value + step))} aria-label={t("more")} className={button}>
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
