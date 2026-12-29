"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Gada } from "@/components/gada";
import { useLanguage } from "@/components/language-provider";
import { Medal, placeMetal } from "@/components/medal";
import { MorningPaper } from "@/components/paper";
import { Poster } from "@/components/poster";
import { Face, OnPodium } from "@/components/wrestler";
import type { Messages } from "@/i18n/en";
import { getBoard, suggestName } from "@/lib/api";
import { timeLeft, type Board, type BoardRow } from "@/match/tournament";
import { deviceId, join, leave, sendScores } from "@/match/use-tournament";

const MAX_NAME = 20;
const NAME_PROBLEMS = ["nameLength", "nameLetters", "nameRude", "nameTaken", "nameUnchecked"] as const;

const main = "press flex min-h-15 w-full items-center justify-center rounded-[20px] bg-clay px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white disabled:opacity-60";
const quiet = "min-h-11 px-2 font-bold text-green underline underline-offset-4";

export default function TournamentPage() {
  const { t } = useLanguage();
  const [board, setBoard] = useState<Board | "loading" | "closed">("loading");
  const [visit, setVisit] = useState(0);
  const [view, setView] = useState<"all" | "today">("all");
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    let gone = false;
    sendScores()
      .then(() => getBoard(deviceId()))
      .then(
        (next) => !gone && setBoard(next ?? "closed"),
        () => !gone && setBoard("closed"),
      );
    return () => {
      gone = true;
    };
  }, [visit]);

  const refresh = () => {
    setRenaming(false);
    setVisit((n) => n + 1);
  };

  if (board === "loading" || board === "closed") {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <Poster title={t("tournament")} className="bg-clay pb-8">
          <Gada className={`mx-auto mt-6 h-28 w-28 ${board === "loading" ? "swing" : "opacity-50"}`} />
        </Poster>
        <div role="status" className="my-auto flex flex-col items-center gap-3 px-2 py-6 text-center">
          <p className="text-xl leading-snug font-bold">{t(board === "closed" ? "boardClosed" : "boardLoading")}</p>
          {board === "closed" && (
            <button
              type="button"
              className={quiet}
              onClick={() => {
                setBoard("loading");
                refresh();
              }}
            >
              {t("tryAgain")}
            </button>
          )}
        </div>
        <BackLink />
      </div>
    );
  }

  const rows = board[view];
  const mine = rows.find(({ me }) => me);
  const rest = rows.filter(({ rank }) => rank > 3 && rank <= 10);
  // On the first day of a new tournament the board is empty, so the last one's winners come first.
  const champions = board.champions.length > 0 && (
    <section className="rounded-[22px] border border-line px-4 py-3">
      <h2 className="font-extrabold">{t("lastTop")}</h2>
      <ol className="mt-1 divide-y divide-line">
        {board.champions.map((row) => (
          <li key={row.rank} className="flex items-center gap-3 py-2 leading-tight">
            <Medal metal={placeMetal(row.rank)} place={row.rank} className="h-9 w-9 shrink-0" />
            <span className="min-w-0 flex-1 font-bold">{row.name}</span>
            <span className="text-muted tabular-nums">{row.points}</span>
          </li>
        ))}
      </ol>
    </section>
  );
  return (
    <div className="flex flex-1 flex-col gap-3.5">
      <MorningPaper />
      <Poster
        title={t("tournament")}
        note={
          <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.95rem] leading-tight font-bold text-ink">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-none stroke-clay" strokeWidth="2.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            {t("endsIn", timeLeft(board.secondsLeft))}
          </p>
        }
        className="bg-clay"
      >
        <div role="group" aria-label={t("tournament")} className="mx-auto mt-4 grid w-full max-w-72 grid-cols-2 rounded-full bg-black/25 p-1">
          {(["all", "today"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={`min-h-11 rounded-full px-2 py-1 text-[0.95rem] leading-tight font-bold ${view === key ? "bg-white text-ink" : "text-white"}`}
            >
              {t(key === "all" ? "allDays" : "today")}
            </button>
          ))}
        </div>
        {!rows.length && (
          <p className="mt-5 px-6 text-center text-[1.3rem] leading-snug font-extrabold">{t(view === "all" ? "boardEmpty" : "todayEmpty")}</p>
        )}
        <Podium key={view} rows={rows} />
      </Poster>

      {!board.all.length && champions}

      {board.name && !renaming ? (
        <section className="flex flex-col gap-2">
          {mine ? (
            <MyPlace row={mine} above={rows[rows.indexOf(mine) - 1]} />
          ) : (
            <p className="px-2 text-center leading-snug font-bold">{t("playToEnter", { name: board.name })}</p>
          )}
          <Link href="/match" className={main}>
            {t("startMatch")}
          </Link>
        </section>
      ) : (
        <NameForm current={renaming ? board.name : null} onDone={refresh} />
      )}

      {rest.length > 0 && (
        <ol start={4} className="flex flex-col gap-1.5">
          {rest.map((row) => (
            <li
              key={row.rank}
              aria-current={row.me || undefined}
              className={`flex items-center gap-3 rounded-[20px] py-2 pr-4 pl-2.5 ${row.me ? "bg-green text-white" : "bg-white"}`}
            >
              <Medal metal={placeMetal(row.rank)} place={row.rank} className="h-10 w-10 shrink-0" />
              <Face name={row.name} className="h-11 w-11 shrink-0" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-extrabold">{row.name}</span>
                <span className={`text-sm ${row.me ? "" : "text-muted"}`}>{t("cleanReps", { n: row.clean })}</span>
              </span>
              <span className="score shrink-0 text-[1.3rem]">{row.points}</span>
            </li>
          ))}
        </ol>
      )}

      {board.all.length > 0 && champions}

      {board.name && !renaming && <Manage onRename={() => setRenaming(true)} onLeft={refresh} />}
      <p className="text-center text-sm leading-snug text-muted">{t("casualBoard")}</p>
      <BackLink />
    </div>
  );
}

function BackLink() {
  const { t } = useLanguage();
  return (
    <Link href="/today" className="mt-auto flex min-h-11 shrink-0 items-center justify-center text-green">
      {t("backToToday")}
    </Link>
  );
}

/** Second, first and third place, as on a real podium. Free spots stay open instead of showing made-up players. */
function Podium({ rows }: { rows: BoardRow[] }) {
  const { t } = useLanguage();
  const steps = [
    { place: 2, height: "min-h-28", figure: "h-28" },
    { place: 1, height: "min-h-36", figure: "h-36" },
    { place: 3, height: "min-h-24", figure: "h-28" },
  ];
  return (
    <ol className="relative mt-4 -mb-px flex items-end justify-center gap-1.5">
      {rows.some(({ me, rank }) => me && rank <= 3) && <Confetti />}
      {steps.map(({ place, height, figure }, index) => {
        const row = rows.find(({ rank }) => rank === place);
        return (
          <li key={place} className={`flex min-w-0 flex-1 flex-col items-center ${place === 1 ? "order-2" : place === 2 ? "order-1" : "order-3"}`}>
            {row ? (
              <span className="stand flex justify-center" style={{ animationDelay: `${0.5 - index * 0.15}s` }}>
                <OnPodium name={row.name} champion={place === 1} className={figure} />
              </span>
            ) : (
              <span aria-hidden className="mb-2 flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-white/60 text-2xl font-extrabold">
                ?
              </span>
            )}
            <div className={`flex w-full flex-col items-center rounded-t-[18px] px-1.5 pt-2 pb-3 text-center text-ink ${height} ${row?.me ? "bg-[#cfe3d6]" : "bg-mitti"}`}>
              <Medal metal={placeMetal(place)} place={place} className="h-11 w-11 shrink-0" />
              {row ? (
                <>
                  <p className="mt-1 text-[0.92rem] leading-tight font-extrabold">{row.name}</p>
                  {row.me && <p className="text-sm leading-tight font-bold text-green">{t("you")}</p>}
                  <p className="score mt-1 text-[1.35rem] text-clay">{row.points}</p>
                </>
              ) : (
                <p className="mt-1 text-sm leading-tight font-bold text-muted">{t("openSpot")}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Confetti() {
  return (
    <svg viewBox="0 0 358 230" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
      {[24, 78, 131, 190, 246, 301, 340].map((x, i) => (
        <rect key={x} className="fall" x={x} y={(i * 7) % 20} width="7" height="12" fill={["#F0B441", "#FFFFFF", "#BFD3C4"][i % 3]} style={{ animationDelay: `${(i * 0.7) % 2.4}s` }} />
      ))}
    </svg>
  );
}

function MyPlace({ row, above }: { row: BoardRow; above?: BoardRow }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-3 rounded-[24px] bg-green py-3 pr-4 pl-3 text-white">
      <span className="relative shrink-0">
        <Face name={row.name} className="h-16 w-16" />
        <Medal metal={placeMetal(row.rank)} place={row.rank} className="absolute -right-2.5 -bottom-2 h-10 w-10" />
      </span>
      <div className="min-w-0 flex-1 pl-2 leading-tight">
        <p className="text-[1.15rem] font-extrabold">{row.name}</p>
        <p className="mt-0.5 text-[0.95rem]">
          {above ? t("toPlace", { n: above.points - row.points + 10, rank: above.rank }) : t("leading")}
        </p>
      </div>
      <p className="score shrink-0 text-[1.8rem]">{row.points}</p>
    </div>
  );
}

function NameForm({ current, onDone }: { current: string | null; onDone: () => void }) {
  const { t } = useLanguage();
  const [name, setName] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof Messages | null>(null);

  const reroll = () => suggestName().then(setName, () => setProblem("nameFailed"));

  useEffect(() => {
    if (current) return;
    let gone = false;
    // Without a suggestion the player can still type a name.
    suggestName().then((suggested) => !gone && setName((typed) => typed || suggested), () => {});
    return () => {
      gone = true;
    };
  }, [current]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await join(name);
      onDone();
    } catch (error) {
      setProblem(NAME_PROBLEMS.find((key) => error instanceof Error && error.message === key) ?? "nameFailed");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5 rounded-[24px] bg-white px-4 py-4">
      <div className="flex items-center gap-3">
        <Face name={name} className="h-14 w-14 shrink-0" />
        <label htmlFor="name" className="text-[1.25rem] leading-tight font-extrabold">
          {t("yourName")}
        </label>
      </div>
      <div className="flex gap-2">
        <input
          id="name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setProblem(null);
          }}
          maxLength={MAX_NAME}
          autoComplete="off"
          aria-describedby="name-note"
          aria-invalid={problem ? true : undefined}
          className="min-h-12 min-w-0 flex-1 rounded-[15px] border-2 border-line bg-mitti px-3 text-[1.1rem] font-bold"
        />
        <button
          type="button"
          onClick={() => {
            setProblem(null);
            void reroll();
          }}
          aria-label={t("newName")}
          title={t("newName")}
          className="press flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-sand"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden className="fill-none stroke-ink" strokeWidth="2" strokeLinejoin="round">
            <rect x="4" y="4" width="16" height="16" rx="4" />
            {[[8.5, 8.5], [15.5, 8.5], [12, 12], [8.5, 15.5], [15.5, 15.5]].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="0.8" className="fill-ink" />
            ))}
          </svg>
        </button>
      </div>
      {problem && (
        <p role="alert" className="leading-snug font-bold text-clay">
          {t(problem)}
        </p>
      )}
      <p id="name-note" className="text-sm leading-snug text-muted">
        {t("namePublic")}
      </p>
      <button type="submit" disabled={busy || !name.trim()} className={main}>
        {t(busy ? "nameChecking" : current ? "saveName" : "joinTournament")}
      </button>
      {current ? (
        <button type="button" onClick={onDone} className={quiet}>
          {t("cancel")}
        </button>
      ) : (
        <p className="text-sm leading-snug text-muted">{t("whatIsSent")}</p>
      )}
    </form>
  );
}

function Manage({ onRename, onLeft }: { onRename: () => void; onLeft: () => void }) {
  const { t } = useLanguage();
  const [state, setState] = useState<"idle" | "sure" | "busy" | "failed">("idle");

  if (state === "idle") {
    return (
      <div className="flex flex-wrap justify-center gap-x-4">
        <button type="button" className={quiet} onClick={onRename}>
          {t("changeName")}
        </button>
        <button type="button" className={quiet} onClick={() => setState("sure")}>
          {t("leaveTournament")}
        </button>
      </div>
    );
  }
  return (
    <div className="rounded-[18px] border-2 border-clay px-4 py-3 text-center">
      <p role="status" className="leading-snug font-bold">
        {t(state === "failed" ? "leaveFailed" : "leaveSure")}
      </p>
      <div className="flex flex-wrap justify-center gap-x-4">
        <button
          type="button"
          disabled={state === "busy"}
          className="min-h-11 px-2 font-extrabold text-clay underline underline-offset-4 disabled:opacity-60"
          onClick={() => {
            setState("busy");
            leave().then(onLeft, () => setState("failed"));
          }}
        >
          {t("leaveTournament")}
        </button>
        <button type="button" className={quiet} onClick={() => setState("idle")}>
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}
