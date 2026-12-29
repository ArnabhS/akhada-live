"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { Athlete } from "@/components/athlete";
import { CommentaryCard } from "@/components/commentary-card";
import { useLanguage } from "@/components/language-provider";
import { Logo } from "@/components/logo";
import { PageTitle } from "@/components/top-bar";
import { FriendFigure } from "@/components/friend-figure";
import { Face } from "@/components/wrestler";
import { askUmpire } from "@/lib/api";
import { barWidth, DUEL_SECONDS, result, toExercise, type Player } from "@/match/duel";
import { Umpire } from "@/match/umpire";
import { savedSeat, useDuel } from "@/match/use-duel";
import { useCommentator } from "@/match/use-commentator";
import { keepRun, useGhost, useRuns } from "@/match/use-ghost";
import type { Check } from "@/tracking/exercises";
import type { Rep } from "@/tracking/rep-counter";
import { useCamera } from "@/tracking/use-camera";
import { loadTracker, useTracker } from "@/tracking/use-tracker";

// Standing in view this long means ready, so nobody has to walk back to the phone.
const STEADY_MS = 1500;

const main = "press flex min-h-15 w-full shrink-0 items-center justify-center rounded-[20px] px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted";
const plain = "press min-h-13 w-full shrink-0 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold";

export default function DuelLivePage() {
  return (
    <Suspense>
      <Duel />
    </Suspense>
  );
}

const never = () => () => {};

/** A 60-second race against a friend with their own camera, or against a ghost. */
function Duel() {
  const { language, t } = useLanguage();
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("room");
  const exercise = toExercise(params.get("new"));
  const ghost = toExercise(params.get("ghost"));
  const best = useRuns()[ghost ?? "squats"];
  // Opening a link asks first. Someone who already has a seat goes straight back to it.
  const seated = useSyncExternalStore(never, () => savedSeat(code) !== null, () => false);
  const [accepted, setAccepted] = useState(false);

  const commentator = useCommentator(language, ghost ? [ghost] : []);
  const { videoRef, state: camera, start: startCamera } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Width over height of the camera picture.
  const [shape, setShape] = useState(0.75);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  // This player's reps in this race, and the second each one landed. `clean` is null until the umpire has decided.
  const [reps, setReps] = useState<{ clean: boolean | null; at: number }[]>([]);
  // What went wrong in the last rep. Always a new list, so the same mistake twice shows red twice.
  const [wrong, setWrong] = useState<Check[]>([]);
  const fault = wrong[0] ?? null;
  const [umpire, setUmpire] = useState(() => new Umpire());
  const [now, setNow] = useState(0);

  const live = useDuel({
    join: ghost ? null : exercise ? { exercise } : code && (accepted || seated) ? { room: code } : null,
    language,
    // The address becomes the link, so a reload comes back to this duel.
    onSeat: (seat) => {
      setAccepted(true);
      if (seat !== code) router.replace(`/duel/live?room=${seat}`);
    },
    onLine: (line) => void commentator.reply(line),
  });
  const ghostRace = useGhost({
    exercise: ghost,
    pending: reps.some(({ clean }) => clean === null),
    names: { you: t("you"), self: t("yourBest"), chhotu: t("chhotu") },
    say: (moment, urgent) => void commentator.say(moment, urgent),
  });
  const duel = ghost ? ghostRace : live;
  const { room, end } = duel;
  const phase = room?.phase;
  const rival = room?.rival;

  const { seen, inView, failed: trackerFailed } = useTracker({
    video: videoRef,
    canvas: canvasRef,
    exercise: room?.exercise ?? "squats",
    running: camera === "on" && !loading && !end && (phase === "ready" || phase === "countdown" || phase === "live"),
    onRep: handleRep,
    onBody: duel.pose,
    whole: room?.exercise === "pushups",
    bar: phase !== "live" ? undefined : room?.exercise === "pushups" ? "low" : "half",
    wrong,
  });

  function handleRep({ faults: found, closeCall: close }: Rep) {
    if (phase !== "live") return;
    // Once the umpire has let enough close calls through, a close miss is a miss like any other.
    const closeCall = umpire.isDone ? null : close;
    const faults = close && !closeCall ? [close.check] : found;
    const n = reps.length + 1;
    const settle = (clean: boolean, found: Check[]) => {
      setReps((all) => all.map((rep, i) => (i === n - 1 ? { ...rep, clean } : rep)));
      setWrong(found);
      duel.rep(n, clean, found[0] ?? null);
    };
    const at = Math.max(0, Math.min(DUEL_SECONDS, DUEL_SECONDS - (room!.endsAt - Date.now()) / 1000));
    setReps([...reps, { at, clean: closeCall ? null : faults.length === 0 }]);
    if (!closeCall) return settle(faults.length === 0, faults);
    umpire.rule(() => askUmpire({ ...closeCall, exercise: room!.exercise, rep: n })).then(
      (verdict) => settle(!!verdict?.clean, verdict?.clean ? [] : [closeCall.check]),
      () => settle(false, [closeCall.check]),
    );
  }

  const waitingForMe = phase === "ready" && !!room && !room.you.ready && camera === "on" && !loading;
  const sayReady = useEffectEvent(() => duel.ready());
  useEffect(() => {
    if (!waitingForMe || !seen) return;
    const timer = setTimeout(() => sayReady(), STEADY_MS);
    return () => clearTimeout(timer);
  }, [waitingForMe, seen]);

  // The best run of any race becomes the ghost to beat.
  const keep = useEffectEvent(() => room && keepRun(room.exercise, reps.filter(({ clean }) => clean).map(({ at }) => at)));
  useEffect(() => {
    if (phase === "over") keep();
  }, [phase]);

  // A new race starts from nothing.
  const [racePhase, setRacePhase] = useState(phase);
  if (phase !== racePhase) {
    setRacePhase(phase);
    if (phase === "countdown" || phase === "ready") {
      setReps([]);
      setWrong([]);
      setUmpire(new Umpire());
    }
  }

  const timed = phase === "countdown" || phase === "live";
  useEffect(() => {
    if (!timed) return;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 200);
    const first = setTimeout(tick, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [timed]);
  const left = room && timed && now ? Math.max(0, Math.min(60, Math.ceil((room.endsAt - now) / 1000))) : 0;

  async function turnOn() {
    commentator.unlock();
    setLoadFailed(false);
    setLoading(true);
    const loaded = loadTracker().then(
      () => true,
      () => false,
    );
    await startCamera();
    setLoadFailed(!(await loaded));
    setLoading(false);
  }

  function leave() {
    commentator.stop();
    duel.leave();
    router.push("/duel");
  }

  const link = () => `${location.origin}/duel/live?room=${room?.code}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  async function share() {
    if (typeof navigator.share !== "function") return copy();
    try {
      await navigator.share({ text: t("duelInviteText"), url: link() });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  }

  if (end || (!exercise && !code && !ghost)) {
    const message = end === "full" ? "duelFull" : end === "busy" ? "duelBusy" : end === "left" ? "duelLeft" : "duelGone";
    return (
      <Notice title={t("duelTitle")} text={t(message)}>
        <Link href="/duel" className={`${main} bg-clay`}>
          {t("newDuel")}
        </Link>
      </Notice>
    );
  }

  if (code && !room && !accepted && !seated) {
    return (
      <Notice title={t("duelTitle")} text={t("duelInvited")} note={t("duelPrivacy")}>
        <button
          type="button"
          data-testid="join"
          onClick={() => {
            commentator.unlock();
            setAccepted(true);
          }}
          className={`${main} bg-clay`}
        >
          {t("joinDuel")}
        </button>
      </Notice>
    );
  }

  if (!room) return <Notice title={t("duelTitle")} text={t("duelConnecting")} />;

  if (!rival) {
    return (
      <Notice title={t("duelTitle")} text={t("duelWaiting")} note={t("duelPrivacy")} name={room.you.name} offline={!duel.online}>
        <button type="button" onClick={share} data-testid="send-link" className={`${main} bg-green`}>
          {t("duelSend")}
        </button>
        <button type="button" onClick={copy} className={plain}>
          {t(copied ? "linkCopied" : "copyLink")}
        </button>
        <button type="button" onClick={leave} className="min-h-11 font-bold text-clay underline underline-offset-4">
          {t("leaveDuel")}
        </button>
      </Notice>
    );
  }

  const outcome = phase === "over" ? result(room) : null;
  // The count on this phone is ahead of the server for a moment, and stays right while the connection is down.
  const mine = outcome ? room.you.clean : Math.max(room.you.clean, reps.filter(({ clean }) => clean).length);
  const problem =
    camera === "denied" ? "cameraDenied" : camera === "unavailable" ? "cameraUnavailable" : loadFailed || trackerFailed ? "trackerFailed" : null;
  const outcomeText =
    outcome === "draw"
      ? t("duelDraw")
      : rival.ghost === "self"
        ? t(outcome === "won" ? "ghostWon" : "ghostLost")
        : t(outcome === "won" ? "beatRival" : "lostTo", { name: rival.name });
  const rematch = room.you.again
    ? t("rematchWait", { name: rival.name })
    : !ghost
      ? t("rematch")
      : best
        ? t("raceBest", { n: best.length })
        : t("raceGhost", { name: t("chhotu") });
  const needsCamera = !outcome && (camera !== "on" || loading || !!problem);
  const outOfView = room.exercise === "pushups" ? "sideOn" : "stepBack";
  const lying = room.exercise === "pushups";
  const racing = phase === "live" || phase === "counting";
  const lineUp = !seen && !room.you.ready ? t(outOfView) : room.you.ready ? t("duelReady", { name: rival.name }) : t("holdStill");

  // One line under both halves, as half a phone is too narrow for a sentence.
  const status = needsCamera
    ? null
    : phase === "ready"
      ? lineUp
      : phase === "counting"
        ? t("checkingLast")
        : phase !== "live"
          ? null
          : !inView
            ? t(outOfView)
            : fault
              ? t(`advice_${fault}`)
              : null;

  return (
    <div className="flex flex-1 flex-col gap-3 pt-4 pb-3">
      <header className="flex items-center gap-3">
        <h1 className="min-w-0 flex-1 text-xl leading-tight font-extrabold uppercase">{t(room.exercise)}</h1>
        <button type="button" onClick={leave} className="press min-h-11 shrink-0 rounded-[14px] bg-sand px-4 font-bold">
          {t("leaveDuel")}
        </button>
      </header>

      {(!duel.online || !rival.online) && (
        <p role="status" className="rounded-[14px] bg-ink px-4 py-2 leading-snug font-bold text-white">
          {duel.online ? t("friendOffline", { name: rival.name }) : t("reconnecting")}
        </p>
      )}

      <div className="relative min-h-80 flex-1">
        <div className={`absolute inset-0 grid gap-2 ${lying ? "grid-rows-2" : "grid-cols-2"}`}>
          <Half player={room.you} clean={mine} other={rival.clean} label={ghost ? undefined : t("you")} mine lying={lying} racing={racing}>
            {/* An upright picture is shown whole. A wide one loses its sides, but keeps room for open arms. */}
            <div className="absolute inset-x-0 bottom-0 max-h-full w-full overflow-hidden" style={lying ? { height: "100%" } : { aspectRatio: Math.min(0.75, shape) }}>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                onResize={({ currentTarget: { videoWidth, videoHeight } }) => videoHeight && setShape(videoWidth / videoHeight)}
                className={`absolute inset-0 h-full w-full -scale-x-100 ${lying ? "object-contain" : "object-cover"} ${camera === "on" ? "" : "invisible"}`}
              />
              <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full ${needsCamera || outcome ? "invisible" : ""}`} />
            </div>
            {phase === "live" && fault && !needsCamera && (
              <p
                key={reps.filter(({ clean }) => clean === false).length}
                data-testid="not-counted"
                className="rep-landed absolute inset-x-1 bottom-2 mx-auto w-fit rounded-[14px] bg-clay px-1.5 py-1.5 text-center text-[0.88rem] leading-tight font-extrabold text-white"
              >
                {t("repNotCounted")}
              </p>
            )}
          </Half>
          <Half player={rival} clean={rival.clean} other={mine} lying={lying} racing={racing}>
            <FriendFigure exercise={room.exercise} figure={duel.figure} label={rival.name} />
          </Half>
        </div>

        {racing && !needsCamera && (
          <p
            role="timer"
            className={`score absolute grid h-17 w-17 place-items-center rounded-full border-4 border-mitti pt-1 text-[2.2rem] text-white ${left <= 10 ? "bg-clay" : "bg-ink"} ${
              lying ? "top-1/2 right-3 -translate-y-1/2" : "top-12 left-1/2 -translate-x-1/2"
            }`}
          >
            {phase === "live" ? left : 0}
          </p>
        )}

        {needsCamera && (
          <div className="ground absolute inset-0 flex flex-col rounded-[22px] p-4 text-center">
            {problem ? (
              <p role="alert" className="my-auto text-xl leading-snug font-bold">
                {t(problem)}
              </p>
            ) : (
              <>
                <Athlete exercise={room.exercise} className="min-h-0 w-full flex-1" />
                <p className="mt-2 leading-snug font-bold">{t(room.exercise === "pushups" ? "sideOn" : "cameraIntro")}</p>
              </>
            )}
            <p className="mt-1 text-sm leading-snug text-muted">{t(ghost ? "cameraPrivacy" : "duelPrivacy")}</p>
            <button type="button" onClick={turnOn} disabled={loading} data-testid="start-camera" className={`${main} mt-3 bg-green`}>
              {loading ? t(camera === "starting" ? "cameraStarting" : "loadingTracker") : t(problem ? "tryAgain" : "turnOnCamera")}
            </button>
          </div>
        )}

        {phase === "countdown" && !needsCamera && (
          <div className="absolute inset-0 grid place-content-center gap-2 rounded-[22px] bg-mitti/80 text-center">
            <p className="text-[1.7rem] font-extrabold">{t("getSet")}</p>
            <p key={left} className="score rep-landed text-[9rem] text-clay">
              {left || ""}
            </p>
          </div>
        )}

        {outcome && (
          <div className="ground absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[22px] p-5 text-center" data-testid="result">
            <PlayerFace player={outcome === "lost" ? rival : room.you} className="aspect-square h-28 min-h-0" />
            <p className="headline text-[2.2rem]">
              {outcomeText}
            </p>
            {rival.again && !room.you.again && <p className="text-[1.1rem] leading-snug font-bold text-green">{t("rematchAsked", { name: rival.name })}</p>}
            <button type="button" onClick={duel.again} disabled={room.you.again} data-testid="rematch" className={`${main} bg-clay`}>
              {rematch}
            </button>
          </div>
        )}
      </div>

      {racing && !status && !needsCamera && <p className="grid min-h-15 shrink-0 place-items-center text-center leading-tight text-muted">{t("cleanRepsLabel")}</p>}
      {status && (
        <p
          role="status"
          className={`grid min-h-15 shrink-0 place-items-center rounded-[18px] px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold ${
            phase === "ready" ? "bg-white" : phase === "live" && inView ? "bg-clay text-white" : "bg-ink text-white"
          }`}
        >
          {status}
        </p>
      )}

      <CommentaryCard
        line={commentator.line}
        failed={commentator.failed}
        speaking={commentator.speaking}
        muted={commentator.muted}
        onToggleMuted={commentator.toggleMuted}
      />
    </div>
  );
}

/** Your own best run has your face, faded like a ghost. */
function PlayerFace({ player, className }: { player: Player; className: string }) {
  const { t } = useLanguage();
  const name = player.ghost === "self" ? t("you") : (player.ghost ?? player.name);
  return <Face name={name} className={`${className} ${player.ghost === "self" ? "opacity-50" : ""}`} />;
}

/** One player's half of the screen: the name, with a bar that grows as they score, the clean reps, and the player. */
function Half({
  player,
  clean,
  other,
  label,
  mine = false,
  lying,
  racing,
  children,
}: {
  player: Player;
  clean: number;
  other: number;
  label?: string;
  mine?: boolean;
  lying: boolean;
  racing: boolean;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={player.name} className="ground relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[22px]">
      <div className="relative shrink-0 overflow-hidden bg-sand">
        <div aria-hidden className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${mine ? "bg-clay" : "bg-green"}`} style={{ width: barWidth(clean, other) }} />
        <div className="relative flex min-h-11 items-center gap-1.5 p-1">
          <PlayerFace player={player} className="h-8 w-8 shrink-0" />
          <p className="min-w-0 rounded-[10px] bg-white px-2 py-0.5 text-[0.9rem] leading-tight font-extrabold break-words">
            {player.name}
            {label && <span className="font-medium text-muted"> ({label})</span>}
          </p>
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        {children}
        {racing && (
          <p
            key={clean}
            data-testid={mine ? "my-clean" : "their-clean"}
            className={`score absolute top-2 rounded-[18px] bg-mitti/85 px-3 pt-2 pb-1 text-[3.6rem] ${mine || lying ? "left-2" : "right-2"} ${mine ? "text-clay" : "text-green"} ${clean ? "rep-landed" : ""}`}
          >
            {clean}
          </p>
        )}
      </div>
    </section>
  );
}

/** A whole screen with one message, before or after a race. */
function Notice({ title, text, note, name, offline, children }: { title: string; text: string; note?: string; name?: string; offline?: boolean; children?: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-1 flex-col gap-3.5 pb-4">
      <PageTitle title={title} />
      <div aria-live="polite" className="ground flex min-h-56 flex-1 flex-col items-center justify-center gap-4 rounded-[28px] p-5 text-center">
        {!name && <Logo swing className="h-28 w-28" />}
        {name && (
          <>
            <Face name={name} className="h-32 w-32" />
            <p className="text-[1.05rem] leading-snug font-bold">{t("youAre", { name })}</p>
          </>
        )}
        <p className="text-[1.5rem] leading-snug font-extrabold">{offline ? t("reconnecting") : text}</p>
      </div>
      {children}
      {note && <p className="text-center text-[0.82rem] leading-snug text-muted">{note}</p>}
    </div>
  );
}
