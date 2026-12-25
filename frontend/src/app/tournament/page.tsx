"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Gada } from "@/components/gada";
import { useLanguage } from "@/components/language-provider";
import { PageTitle } from "@/components/top-bar";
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
  const [view, setView] = useState<"week" | "today">("week");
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
        <PageTitle title={t("tournament")} />
        <div role="status" className="my-auto flex flex-col items-center gap-5 py-8 text-center">
          <Gada className="h-24 w-24 text-bar" />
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
  return (
    <div className="flex flex-1 flex-col gap-3.5">
      <PageTitle title={t("tournament")} note={t("endsIn", timeLeft(board.secondsLeft))} />

      <div role="group" aria-label={t("tournament")} className="grid grid-cols-2 gap-1.5 rounded-[20px] bg-sand p-1.5">
        {(["week", "today"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className={`min-h-11 rounded-[15px] px-2 py-1 leading-tight font-bold ${view === key ? "bg-white" : ""}`}
          >
            {t(key === "week" ? "thisWeek" : "today")}
          </button>
        ))}
      </div>

      {rows.length ? (
        <ol className="flex flex-col">
          {rows.map((row, index) => (
            <Row key={row.rank} row={row} gap={index > 0 && row.rank > rows[index - 1].rank + 1} />
          ))}
        </ol>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-[28px] bg-panel px-5 py-8 text-center">
          <Gada className="h-20 w-20 text-clay" />
          <p className="text-xl leading-snug font-bold">{t(view === "week" ? "boardEmpty" : "todayEmpty")}</p>
        </div>
      )}

      {board.name && !renaming ? (
        <section className="flex flex-col gap-2">
          <p className="text-center leading-snug font-bold">
            {t(board.week.some(({ me }) => me) ? "playingAs" : "playToEnter", { name: board.name })}
          </p>
          <Link href="/match" className={main}>
            {t("startMatch")}
          </Link>
          <Manage onRename={() => setRenaming(true)} onLeft={refresh} />
        </section>
      ) : (
        <NameForm current={renaming ? board.name : null} onDone={refresh} />
      )}

      {board.champions.length > 0 && (
        <section className="rounded-[22px] border border-line px-4 py-3">
          <h2 className="font-extrabold">{t("lastWeek")}</h2>
          <ol className="mt-1 divide-y divide-line">
            {board.champions.map((row) => (
              <li key={row.rank} className="flex items-baseline gap-3 py-2 leading-tight">
                <span className="w-4 font-extrabold text-clay">{row.rank}</span>
                <span className="min-w-0 flex-1 font-bold">{row.name}</span>
                <span className="text-muted tabular-nums">{row.points}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <p className="text-center text-sm leading-snug text-muted">{t("casualBoard")}</p>
      <BackLink />
    </div>
  );
}

function BackLink() {
  const { t } = useLanguage();
  return (
    <Link href="/" className="mt-auto flex min-h-11 shrink-0 items-center justify-center text-green">
      {t("backToToday")}
    </Link>
  );
}

function Row({ row, gap }: { row: BoardRow; gap: boolean }) {
  const { t } = useLanguage();
  const first = row.rank === 1;
  const look = first
    ? "mb-2 rounded-[22px] bg-clay py-3.5 text-white"
    : row.me
      ? "my-1 rounded-[18px] bg-green py-2.5 text-white"
      : "border-b border-line py-2.5";
  return (
    <li className={`flex items-center gap-3 px-4 ${look} ${gap ? "mt-4" : ""}`} aria-current={row.me || undefined}>
      <span className={`score w-8 shrink-0 ${first ? "text-[2.4rem]" : "text-[1.5rem]"}`}>{row.rank}</span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className={`block font-extrabold ${first ? "text-[1.3rem]" : "text-[1.05rem]"}`}>{row.name}</span>
        <span className={`text-sm ${first || row.me ? "" : "text-muted"}`}>
          {row.me ? `${t("you")}, ` : ""}
          {t("cleanReps", { n: row.clean })}
        </span>
      </span>
      {first && <Gada className="h-8 w-8 shrink-0" />}
      <span className="score shrink-0 text-[1.4rem]">{row.points}</span>
    </li>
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
    <form onSubmit={submit} className="flex flex-col gap-2.5 rounded-[22px] bg-white px-4 py-4">
      <label htmlFor="name" className="text-[1.15rem] leading-tight font-extrabold">
        {t("yourName")}
      </label>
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
