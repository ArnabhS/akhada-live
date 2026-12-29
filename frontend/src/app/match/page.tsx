"use client";

import { Check as CheckIcon, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useRef, useState } from "react";
import { AskDrona } from "@/components/ask-drona";
import { Athlete } from "@/components/athlete";
import { BREAK_SECONDS, DronaPanel, type Choice } from "@/components/drona-panel";
import { Cheers } from "@/components/cheers";
import { LetWatch } from "@/components/let-watch";
import { DiaryOffer } from "@/components/diary-offer";
import { SampleDrill } from "@/components/drill-offer";
import { PressCard } from "@/components/press-card";
import { CommentaryCard } from "@/components/commentary-card";
import { EyeCard } from "@/components/eye-card";
import { FormPicture } from "@/components/form-picture";
import { useLanguage } from "@/components/language-provider";
import { LanguageRow } from "@/components/language-picker";
import { NoteCard } from "@/components/note-card";
import { ScoreCard } from "@/components/score-card";
import { PageTitle } from "@/components/top-bar";
import { askUmpire } from "@/lib/api";
import { clap, unlockClap } from "@/lib/clap";
import { preparedLine } from "@/match/bank";
import { applyChange, MAX_ROUNDS } from "@/match/changes";
import { COMBO_AT, tally } from "@/match/combo";
import { isOpen } from "@/match/diary";
import { mistakesOf } from "@/match/drill";
import { nextRounds, topFault, type Match, type Round, type RoundResult } from "@/match/history";
import { findRival, rivalFinal, rivalNow } from "@/match/rivals";
import type { Cheer } from "@/match/stadium";
import { useCheers } from "@/match/use-cheers";
import { Umpire } from "@/match/umpire";
import { useShow } from "@/match/use-show";
import { useCommentator, type SpokenCheer } from "@/match/use-commentator";
import { useDemoSetting } from "@/match/use-demo-setting";
import { useLatestNote, useNextRounds } from "@/match/use-diary";
import { saveMatch, useMatches } from "@/match/use-matches";
import { sendScores } from "@/match/use-tournament";
import { useExerciseName } from "@/components/use-exercise-name";
import type { BuiltIn, Check, Exercise } from "@/tracking/exercises";
import { measured, noticed, slipping, type Seen, type Slip } from "@/tracking/eye";
import { isTimed, moveOf } from "@/tracking/moves";
import type { Rep } from "@/tracking/rep-counter";
import { SAMPLE_ROUNDS, samplePeak, sampleRest } from "@/tracking/sample";
import { useCamera } from "@/tracking/use-camera";
import { loadTracker, useTracker } from "@/tracking/use-tracker";

const REST_SECONDS = 15;
const SAMPLE_REST_SECONDS = 4;
// Long enough to hear what Drona noticed.
const SAMPLE_NOTICED_SECONDS = 8;
// The demo lasts until the commentator has explained the move, within these limits.
const DEMO_SECONDS = { least: 6, most: 18 };
// After a correct practice rep the round starts by itself, as the player may be far from the phone.
const CONTINUE_SECONDS = 5;
// A spoken cheer that has waited this long is old news.
const CHEER_WAITS_MS = 15_000;
// Tapping is free and quick, so only some taps are said aloud. The commentary needs its turn.
const TAP_SAID_MS = 12_000;
// How long the player has to carry on before Drona ends the set, and the reps that mean they are.
const SLIP_SECONDS = 9;
const SLIP_REPS = 2;
// Time to get into position before a hold is timed.
const GET_READY_SECONDS = 5;

/**
 * Each round goes demo (watch the move), together (practise with the figure until one rep
 * has the right form), then playing. Only reps in `playing` count.
 */
type Phase = "ready" | "loading" | "demo" | "together" | "playing" | "rest" | "done";
/** `clean` is null while the umpire is deciding. */
type ScoredRep = Seen & { faults: Check[] };
/** Drona thinks the set should end here. It ends by itself unless the player goes on. `rep` is when he said so. */
type Slipped = { why: Slip; from: number; to: number; rep: number; left: number };
type Ruling = { rep: number } & (
  | { state: "checking" | "failed" }
  | { state: "decided"; clean: boolean; percent: number }
);

const cleanCount = (reps: ScoredRep[]) => reps.filter((rep) => rep.clean).length;

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

const checksOf = (exercise: Exercise): readonly Check[] => {
  const move = moveOf(exercise);
  return move.timed ? [] : move.checks;
};

/** What Drona saw in a round the camera counted. */
const seenIn = (exercise: Exercise, reps: Seen[]) => {
  const move = moveOf(exercise);
  return move.timed ? {} : { noticed: noticed(move, reps) ?? undefined, measured: measured(move, reps) ?? undefined };
};

function toResult(round: Round, reps: ScoredRep[], held: number): RoundResult {
  if (isTimed(round.exercise)) return { ...round, reps: 0, clean: 0, faults: {}, held };
  const faults: RoundResult["faults"] = {};
  for (const check of reps.flatMap((rep) => rep.faults)) faults[check] = (faults[check] ?? 0) + 1;
  return { ...round, reps: reps.length, clean: cleanCount(reps), faults, ...seenIn(round.exercise, reps) };
}

export default function MatchPage() {
  return (
    <Suspense>
      <AnyMatch />
    </Suspense>
  );
}

/** `?sample=1` plays a sample match without a camera. Each one starts fresh, and so does a real match after it. */
function AnyMatch() {
  const sample = useSearchParams().has("sample");
  const [times, setTimes] = useState(0);
  return <LiveMatch key={`${sample}-${times}`} sample={sample} onAgain={() => setTimes(times + 1)} />;
}

function LiveMatch({ sample, onAgain }: { sample: boolean; onAgain: () => void }) {
  const { language, t } = useLanguage();
  const nameOf = useExerciseName();
  const router = useRouter();
  const matches = useMatches();
  const { videoRef, state: camera, start: startCamera } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stoppedRef = useRef(false);

  const [phase, setPhase] = useState<Phase>("ready");
  const [plan, setPlan] = useState<Round[] | null>(null);
  const [scored, setScored] = useState<ScoredRep[][]>(() => Array.from({ length: MAX_ROUNDS }, () => []));
  // Seconds done in each round that runs on a timer. Below zero while the player gets into position.
  const [held, setHeld] = useState<number[]>(() => Array(MAX_ROUNDS).fill(0));
  const [roundIndex, setRoundIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [restLeft, setRestLeft] = useState(REST_SECONDS);
  const [demoFor, setDemoFor] = useState(0);
  const [demoSetting, setDemoOn] = useDemoSetting();
  const demoOn = demoSetting && !sample;
  // What was wrong with the latest practice rep. Empty means the form was right.
  const [practice, setPractice] = useState<Check[] | null>(null);
  const [continueIn, setContinueIn] = useState(CONTINUE_SECONDS);
  const [ruling, setRuling] = useState<Ruling | null>(null);
  const [umpire] = useState(() => new Umpire());
  const [loadFailed, setLoadFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  // The umpire's ruling can arrive while the player is talking to Drona. It is shown, not called.
  const askingRef = useRef(false);
  // A rest the player asked for, in the middle of a round rather than before the next one.
  const [midway, setMidway] = useState(false);
  // The fault Drona has stepped in to fix, and the ones already handled in this round.
  const [fixing, setFixing] = useState<Check | null>(null);
  const [handled, setHandled] = useState<Check[]>([]);

  // Drona offers to end a set at most once a round.
  const [slip, setSlip] = useState<Slipped | null>(null);
  const [slipped, setSlipped] = useState(false);

  // Pain came up in this match, so Drona offers no drill after it.
  const [hurt, setHurt] = useState(false);
  // They stopped for a while and went on. The reporter may ask about it.
  const [comeback, setComeback] = useState(false);

  const ownRounds = useNextRounds();
  const note = useLatestNote();
  // The player answers Drona's offer before the camera goes on.
  const offered = !sample && phase === "ready" && isOpen(note);
  // `?vs=` names a rival from the ladder. Locked ones are ignored.
  const rival = findRival(useSearchParams().get("vs"), matches);
  // A rival can only be raced on reps, so a plan of nothing but holds gives way to the usual match.
  const planned: Round[] = sample ? SAMPLE_ROUNDS : rival && ownRounds.every(({ exercise }) => isTimed(exercise)) ? nextRounds(matches) : ownRounds;
  const rounds = plan ?? planned;
  // Friends watching, if the player lets them. Their spoken cheers wait here for a quiet moment.
  const { cheers, add: addCheer } = useCheers();
  const [spokenCheer, setSpokenCheer] = useState<SpokenCheer | null>(null);
  const tapSaidRef = useRef(-TAP_SAID_MS);
  const show = useShow({ language, onCheer: hearCheer });
  const commentator = useCommentator(language, rounds.map(({ exercise }) => exercise), show.said);
  const round = rounds[roundIndex];
  const reps = scored[roundIndex];
  const timed = isTimed(round.exercise);
  const doneIn = (index: number) => (isTimed(rounds[index].exercise) ? Math.max(0, held[index]) : scored[index].length);
  const anyCounted = rounds.some(({ exercise }) => !isTimed(exercise));
  // A round that was swapped away counts only for the reps that were done, so the rival gains nothing by it.
  const totalTarget = rounds.reduce((sum, item, i) => sum + (isTimed(item.exercise) ? 0 : i < roundIndex ? scored[i].length : item.target), 0);
  // The rival rests during holds too.
  const raceSeconds = seconds - held.reduce((sum, time) => sum + Math.max(0, time), 0);
  // Between rounds, the round to talk about is the next one.
  const upNext = phase === "rest" && !midway ? roundIndex + 1 : roundIndex;
  // Nothing to show on the form chips until the umpire has ruled.
  const lastRep = reps.at(-1)?.clean === null ? undefined : reps.at(-1);
  const practiced = practice?.length === 0;
  // What the demo is about: the mistake to fix, or the one the drill is for.
  const focus = fixing ?? (round.drill && checksOf(round.exercise).includes(round.drill) ? round.drill : null);
  const { view } = moveOf(round.exercise);
  const outOfView = view === "floor" ? "sideOn" : "stepBack";
  const moving = phase === "together" || phase === "playing";
  const tracking = moving && !timed && !paused && !asking && (sample || camera === "on");
  const { inView, failed: trackerFailed } = useTracker({
    video: videoRef,
    canvas: canvasRef,
    exercise: round.exercise,
    running: tracking,
    onRep: handleRep,
    onBody: show.pose,
    // In practice the figure to follow is on the right.
    bar: phase === "together" ? "left" : "right",
    wrong: phase === "together" ? practice ?? undefined : lastRep?.faults,
    // In practice the sample player always gets it right.
    samplePeak: sample
      ? () => (slip ? sampleRest(round.exercise as BuiltIn) : samplePeak(round.exercise as BuiltIn, phase === "playing" ? reps.length : Infinity))
      : undefined,
  });
  const cameraLost = camera === "denied" || camera === "unavailable";
  const problem = timed && plan
    ? null
    : camera === "denied"
      ? t("cameraDenied")
      : camera === "unavailable"
        ? t("cameraUnavailable")
        : loadFailed || trackerFailed
          ? t("trackerFailed")
          : null;

  /** Both sides' clean reps in the whole match, for the commentator. */
  const race = (player: number, over = false) =>
    rival
      ? { id: rival.id, player, clean: over ? rivalFinal(rival, totalTarget) : rivalNow(rival, totalTarget, raceSeconds) }
      : undefined;

  function hearCheer(cheer: Cheer) {
    addCheer(cheer);
    // The microphone may be on while the player talks to Drona.
    if (askingRef.current) return;
    const from = t(`who_${cheer.who}`);
    if (!("tap" in cheer)) {
      if (cheer.id) setSpokenCheer({ id: cheer.id, text: `${from}: ${cheer.text}` });
      return;
    }
    clap();
    const now = performance.now();
    if (cheer.tap === "clap" || now - tapSaidRef.current < TAP_SAID_MS) return;
    tapSaidRef.current = now;
    const text = `${from}: ${t(`cheer_${cheer.tap}`)}`;
    // A cheer in a friend's own words goes first.
    void preparedLine(language, `cheer-${cheer.tap}`).then((ready) => ready && setSpokenCheer((waiting) => waiting ?? { clip: ready.clip, text }));
  }

  async function begin() {
    commentator.unlock();
    unlockClap();
    if (sample) {
      setPlan(rounds);
      return startRound(0, rounds);
    }
    setLoadFailed(false);
    // A workout of holds needs no camera.
    if (!anyCounted) {
      setPlan(rounds);
      return startRound(roundIndex, rounds);
    }
    setPhase("loading");
    // Ask for the camera and fetch the rep counter at the same time.
    const loaded = loadTracker().then(
      () => true,
      () => false,
    );
    const cameraOn = camera === "on" || (await startCamera());
    const ready = await loaded;
    if (!cameraOn || !ready) {
      setLoadFailed(!ready);
      setPhase("ready");
      return;
    }
    setPlan(rounds);
    startRound(roundIndex, rounds);
  }

  function startRound(index: number, from: Round[]) {
    setRoundIndex(index);
    setRuling(null);
    setMidway(false);
    setFixing(null);
    setHandled([]);
    setSlip(null);
    setSlipped(false);
    // Another set of the same exercise needs no second demo.
    if (!demoOn || from[index - 1]?.exercise === from[index].exercise) return startCounting(index, from);
    setPaused(false);
    setPractice(null);
    setContinueIn(CONTINUE_SECONDS);
    setDemoFor(0);
    setPhase("demo");
    const { exercise, target, drill } = from[index];
    // Before a drill, Drona explains the mistake rather than the whole exercise.
    const faults = drill && checksOf(exercise).includes(drill) ? [drill] : [];
    void commentator.say(
      { kind: "start", demo: true, exercise, target, rep: 0, clean: 0, faults, combo: 0 },
      true,
    );
  }

  /** Starts counting: after a correct practice rep, or when the player skips the demo. */
  function startCounting(index = roundIndex, from = rounds) {
    setPaused(false);
    setPhase("playing");
    const { exercise, target } = from[index];
    if (isTimed(exercise)) setHeld((all) => all.map((time, i) => (i === index ? -GET_READY_SECONDS : time)));
    // The rival is introduced once, before the first round.
    const intro = index === 0 ? race(0) : undefined;
    void commentator.say(
      { kind: "start", exercise, target, rep: 0, clean: 0, faults: [], combo: 0, rival: intro },
      true,
    );
  }

  /** Back to counting where the round was left. */
  function resumeRound() {
    setPaused(false);
    setMidway(false);
    setFixing(null);
    setPhase("playing");
  }
  const goOn = () => (fixing ? resumeRound() : startCounting());

  /** The same mistake twice in a row: stop the count, show the right position and ask for one practice rep. */
  function stepIn(check: Check) {
    setFixing(check);
    setHandled([...handled, check]);
    setPractice(null);
    setContinueIn(CONTINUE_SECONDS);
    setDemoFor(0);
    setPhase("demo");
    const { exercise, target } = round;
    void commentator.say(
      { kind: "start", demo: true, exercise, target, rep: 0, clean: 0, faults: [check], combo: 0 },
      true,
    );
  }

  function openDrona() {
    commentator.stop();
    askingRef.current = true;
    setAsking(true);
  }

  /** Makes the change agreed with Drona. "nothing" goes back to how things were. */
  function handleChoice(choice: Choice, hurts: boolean) {
    if (hurts) setHurt(true);
    if (paused && choice.action === "resume") setComeback(true);
    askingRef.current = false;
    setAsking(false);
    if (choice.action === "nothing") return;
    if (choice.action === "end") return finishEarly();
    setSlip(null);
    setPaused(choice.action === "pause");
    if (choice.action === "pause" || choice.action === "resume") return;
    if (choice.action === "rest") {
      if (phase === "rest") return setRestLeft(restLeft + BREAK_SECONDS);
      setMidway(true);
      setRestLeft(BREAK_SECONDS);
      return setPhase("rest");
    }
    const { rounds: next, index, restart } = applyChange(rounds, upNext, doneIn(upNext), choice);
    setPlan(next);
    setScored(next.map((_, i) => scored[i] ?? []));
    setHeld(next.map((_, i) => held[i] ?? 0));
    // The first exercise the camera counts may have been added just now.
    if (!sample && camera === "off" && next.some(({ exercise }) => !isTimed(exercise))) void startCamera();
    // During a rest between rounds, the new round simply starts when the rest is over.
    if (restart && upNext === roundIndex) startRound(index, next);
  }

  function togglePause() {
    if (paused) setComeback(true);
    setPaused(!paused);
  }

  function endRest() {
    if (midway) setComeback(true);
    if (!midway) startRound(roundIndex + 1, rounds);
    else if (doneIn(roundIndex) || fixing || !demoOn) resumeRound();
    else startRound(roundIndex, rounds);
  }

  /** A close call passes: the camera could be wrong, and practice scores nothing. */
  function handlePractice(faults: Check[]) {
    if (practiced) return;
    setPractice(faults);
    if (!faults.length) return;
    const { exercise, target } = round;
    void commentator.say({ kind: "start", demo: true, exercise, target, rep: 0, clean: 0, faults, combo: 0 });
  }

  function handleRep({ faults: found, closeCall: close, ...trace }: Rep) {
    if (phase === "together") return handlePractice(found);
    if (reps.length >= round.target) return;
    // Once the umpire has let enough close calls through, a close miss is a miss like any other.
    const closeCall = umpire.isDone ? null : close;
    const faults = close && !closeCall ? [close.check] : found;
    const index = roundIndex;
    const { exercise, target } = round;
    const rep = reps.length + 1;
    const next = [...reps, { ...trace, clean: closeCall ? null : faults.length === 0, faults }];
    setScored(scored.map((list, i) => (i === index ? next : list)));

    const isRoundOver = rep >= target;
    const isLast = isRoundOver && index === rounds.length - 1;
    // The last round's shows on the scorecard, as the match is being closed then.
    const pattern = isRoundOver && !isLast && !hurt && !rival ? seenIn(exercise, next).noticed : undefined;
    // Two more reps are an answer too: the player is carrying on.
    if (slip && rep >= slip.rep + SLIP_REPS) setSlip(null);

    const announce = (clean: boolean, found: Check[]) => {
      if (stoppedRef.current || askingRef.current) return;
      const before = scored.flat();
      const { run } = tally([...before, { clean }]);
      const earlier = isLast ? cleanCount(scored.flat()) : cleanCount(reps);
      void commentator.say(
        {
          kind: isLast ? "matchOver" : isRoundOver ? "roundOver" : "rep",
          exercise,
          target,
          rep,
          clean: earlier + (clean ? 1 : 0),
          faults: isRoundOver ? [] : found,
          combo: clean || isRoundOver ? run : tally(before).run,
          rival: race(cleanCount(before) + (clean ? 1 : 0), isLast),
          eye: pattern,
        },
        // Reaching double points is worth interrupting for.
        isRoundOver || run === COMBO_AT,
      );
    };

    if (closeCall) {
      // The commentator waits for the ruling before calling this rep.
      setRuling({ rep, state: "checking" });
      const settle = (clean: boolean, result: Ruling | null) => {
        const found = clean ? [] : [closeCall.check];
        setScored((all) =>
          all.map((list, i) =>
            i === index ? list.map((item, j) => (j === rep - 1 ? { ...item, clean, faults: found } : item)) : list,
          ),
        );
        setRuling(result);
        announce(clean, found);
      };
      umpire.rule(() => askUmpire({ ...closeCall, exercise, rep })).then(
        (verdict) => settle(!!verdict?.clean, verdict && { rep, state: "decided", ...verdict }),
        () => settle(false, { rep, state: "failed" }),
      );
    } else {
      const repeated = faults.find((check) => lastRep?.faults.includes(check) && !handled.includes(check));
      // Never in a race: there the bad rep just does not score.
      if (repeated && !rival && !isRoundOver) return stepIn(repeated);
      const move = moveOf(exercise);
      const worse = !rival && !hurt && !slipped && target - rep >= SLIP_REPS && !move.timed && slipping(move, next);
      if (worse) {
        setSlip({ ...worse, rep, left: SLIP_SECONDS });
        setSlipped(true);
        return void commentator.say({ kind: "rep", exercise, target, rep, clean: cleanCount(next), faults: [], combo: 0, eye: worse.why }, true);
      }
      announce(faults.length === 0, faults);
    }

    if (isRoundOver) endRound(pattern && SAMPLE_NOTICED_SECONDS);
  }

  /** Ends the set where it is. The target becomes what was done, so stopping in time is no loss. */
  function stopSet() {
    setSlip(null);
    const isLast = roundIndex === rounds.length - 1;
    const rep = reps.length;
    setPlan(rounds.map((item, i) => (i === roundIndex ? { ...item, target: rep } : item)));
    const clean = cleanCount(isLast ? scored.flat() : reps);
    void commentator.say({ kind: isLast ? "matchOver" : "roundOver", exercise: round.exercise, target: rep, rep, clean, faults: [], combo: 0 }, true);
    endRound();
  }

  function endRound(sampleRestSeconds = SAMPLE_REST_SECONDS) {
    setSlip(null);
    if (roundIndex === rounds.length - 1) return setPhase("done");
    setRestLeft(sample ? sampleRestSeconds : REST_SECONDS);
    setPhase("rest");
  }

  /** One more second of a hold. */
  function holdOn() {
    const time = held[roundIndex] + 1;
    setHeld(held.map((value, i) => (i === roundIndex ? time : value)));
    const { exercise, target } = round;
    if (time < target) return;
    const isLast = roundIndex === rounds.length - 1;
    const clean = cleanCount(scored.flat());
    void commentator.say(
      { kind: isLast ? "matchOver" : "roundOver", exercise, target, rep: target, clean, faults: [], combo: 0, rival: race(clean, isLast) },
      true,
    );
    endRound();
  }

  // One clock for the match and the rests.
  const tick = useEffectEvent(() => {
    if (phase === "playing") {
      if (timed) holdOn();
      if (!timed || held[roundIndex] >= 0) setSeconds((value) => value + 1);
      if (slip && slip.left > 1) setSlip({ ...slip, left: slip.left - 1 });
      else if (slip) stopSet();
      return;
    }
    if (phase === "demo") {
      setDemoFor(demoFor + 1);
      const explained = demoFor >= DEMO_SECONDS.least && !commentator.speaking;
      if (!explained && demoFor < DEMO_SECONDS.most) return;
      // There is nothing to practise for a hold.
      if (timed) startCounting();
      else setPhase("together");
      return;
    }
    if (phase === "together") {
      if (!practiced) return;
      if (continueIn > 1) setContinueIn(continueIn - 1);
      else goOn();
      return;
    }
    if (phase !== "rest") return;
    if (restLeft > 1) setRestLeft(restLeft - 1);
    else endRest();
  });
  const ticking = tracking || ((phase === "rest" || phase === "demo" || (phase === "playing" && timed)) && !paused && !asking);
  useEffect(() => {
    stoppedRef.current = false;
    return () => {
      stoppedRef.current = true;
    };
  }, []);
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  // A cheer is said between two calls, never over Drona. One that finds no quiet moment is only seen.
  const sayCheer = useEffectEvent(() => {
    const calm = !asking && !paused && (phase === "playing" || phase === "rest" || phase === "done");
    if (spokenCheer && calm && commentator.interject(spokenCheer)) setSpokenCheer(null);
  });
  useEffect(() => {
    if (!spokenCheer) return;
    const timer = setInterval(sayCheer, 300);
    const late = setTimeout(() => setSpokenCheer(null), CHEER_WAITS_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(late);
    };
  }, [spokenCheer]);

  // Keep the phone awake while it is propped up.
  useEffect(() => {
    if (!ticking || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    // The browser drops it when the player looks at another app, so ask again when they are back.
    const stayAwake = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(
        (granted) => {
          if (over) void granted.release();
          else lock = granted;
        },
        () => {},
      );
    };
    stayAwake();
    document.addEventListener("visibilitychange", stayAwake);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", stayAwake);
      void lock?.release();
    };
  }, [ticking]);

  // Save once every close call is settled, then let the last line be heard.
  const settled = scored.flat().every((rep) => rep.clean !== null);
  const savedRef = useRef(false);
  function toMatch(at: string): Match {
    const { best, points } = tally(scored.flat());
    return {
      at,
      rounds: rounds.map((item, i) => toResult(item, scored[i], Math.max(0, held[i]))).filter((item) => item.reps > 0 || item.held),
      planned: rounds.length,
      points,
      bestCombo: best,
      hurt: hurt || undefined,
      comeback: comeback || undefined,
      rival: rival ? { id: rival.id, clean: rivalFinal(rival, totalTarget) } : undefined,
    };
  }
  const save = useEffectEvent(() => {
    if (savedRef.current) return;
    savedRef.current = true;
    const match = toMatch(new Date().toISOString());
    if (!match.rounds.length) return;
    saveMatch(match);
    void sendScores();
  });
  useEffect(() => {
    // The sample player's reps are nobody's, so they are never saved.
    if (sample || phase !== "done" || !settled) return;
    save();
    const timer = setTimeout(() => router.push("/scores"), 6000);
    return () => clearTimeout(timer);
  }, [sample, phase, settled, router]);

  function finishEarly() {
    stoppedRef.current = true;
    commentator.stop();
    setPhase("done");
  }

  const inMatch = phase !== "ready" && phase !== "loading";
  const canPause = moving || phase === "demo" || phase === "rest";
  const live = phase === "playing" && !paused && !problem;
  const { run } = tally(scored.flat());
  const doubled = run >= COMBO_AT;
  const seenPhase =
    phase === "ready" || phase === "loading" ? "ready" : phase === "done" ? "done" : paused || asking ? "paused" : phase === "together" ? "practice" : phase;
  const showNow = useEffectEvent(() =>
    show.update({
      phase: seenPhase,
      exercise: rounds[upNext].exercise,
      round: upNext + 1,
      rounds: rounds.length,
      target: rounds[upNext].target,
      reps: scored[upNext].length,
      clean: cleanCount(scored.flat()),
      combo: run,
      seconds,
      held: held[upNext],
    }),
  );
  useEffect(() => {
    showNow();
  });
  const broken = !!problem && (cameraLost || trackerFailed);

  const backIcon = (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden className="fill-none stroke-ink" strokeWidth="2.5" strokeLinecap="round">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
  const backStyle = "press grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-sand";

  if (sample && phase === "done" && settled) {
    const match = toMatch("");
    const fault = topFault(match);
    return (
      <div className="flex flex-1 flex-col gap-3.5 pb-4">
        <PageTitle title={t("sampleOver")} note={t("sampleNotSaved")} />
        <ScoreCard match={match} won={false} />
        <PressCard match={match} onOpen={commentator.stop} />
        <NoteCard title={t("dronaNote")}>{fault ? `${t(fault)}: ${t(`advice_${fault}`)}` : t("noFault")}</NoteCard>
        <EyeCard matches={[match]} />
        <SampleDrill mistakes={mistakesOf([match])} />
        <Link href="/match" data-testid="your-turn" className="press mt-auto flex min-h-16 shrink-0 items-center justify-center rounded-[20px] bg-clay px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white">
          {t("yourTurn")}
        </Link>
        <button type="button" onClick={onAgain} className="press min-h-13 shrink-0 rounded-[18px] border border-line bg-sand px-4 py-2 text-[1.05rem] leading-tight font-bold">
          {t("watchAgain")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3 pt-4">
      <header className="flex items-center gap-2.5">
        {canPause ? (
          // Leaving would lose the reps, so this pauses and offers to finish.
          <button type="button" onClick={() => setPaused(true)} aria-label={t("pause")} className={backStyle}>
            {backIcon}
          </button>
        ) : (
          <Link href={rival ? "/ladder" : "/today"} aria-label={t(rival ? "rivalLadder" : "backToToday")} className={backStyle}>
            {backIcon}
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl leading-tight font-extrabold uppercase wrap-break-word">{nameOf(round.exercise)}</h1>
          <p className="text-[0.82rem] leading-tight text-muted">
            {round.drill ? <span className="font-bold text-clay">{t("drillTitle")}</span> : t("round", { n: roundIndex + 1, total: rounds.length })}
          </p>
        </div>
        <p
          className={`flex h-9 shrink-0 items-center gap-2 rounded-[10px] px-3.5 font-extrabold uppercase tabular-nums ${
            live ? "bg-clay text-white" : "bg-sand"
          }`}
        >
          {live && <span aria-hidden className="dot h-2 w-2 rounded-full bg-white" />}
          {live && t(sample ? "sample" : "live")} {clock(seconds)}
        </p>
      </header>

      {rival && (
        <div className="flex shrink-0 gap-1.5 text-white" role="group" aria-label={t("fight", { name: t(rival.id) })}>
          <p className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[14px] bg-clay px-3.5 py-1.5 leading-tight font-extrabold">
            {t("you")} <span className="text-xl tabular-nums">{cleanCount(scored.flat())}</span>
          </p>
          <p className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[14px] bg-green px-3.5 py-1.5 leading-tight font-extrabold">
            {t(rival.id)}
            <span className="text-xl tabular-nums">
              {phase === "done" ? rivalFinal(rival, totalTarget) : rivalNow(rival, totalTarget, raceSeconds)}
            </span>
          </p>
        </div>
      )}

      <div className="ground relative min-h-72 flex-1 overflow-hidden rounded-[28px]">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${camera === "on" ? "" : "invisible"}`}
        />
        <canvas
          ref={canvasRef}
          aria-hidden
          className={`absolute inset-0 h-full w-full ${moving ? "" : "invisible"}`}
        />

        {offered && (
          <div className="ground absolute inset-0 flex flex-col overflow-y-auto p-3">
            <div className="my-auto">
              <DiaryOffer note={note} />
            </div>
          </div>
        )}

        {!inMatch && !offered && (
          <div className="ground absolute inset-0 flex flex-col p-4 text-center">
            {problem ? (
              <p role="alert" className="my-auto text-xl leading-snug font-bold">
                {problem}
              </p>
            ) : (
              <>
                <Athlete exercise={round.exercise} className="min-h-0 w-full flex-1" />
                {rival && (
                  <p className="mt-2 leading-snug font-bold text-clay">
                    {t("needMore", { name: t(rival.id), n: rivalFinal(rival, totalTarget) })}
                  </p>
                )}
                <p className="mt-2 text-lg leading-snug font-bold">{t(sample ? "sampleIntro" : anyCounted ? "cameraIntro" : "timerNote")}</p>
              </>
            )}
            <p className="mt-1 text-sm leading-snug text-muted">{t(sample ? "sampleNote" : "cameraPrivacy")}</p>
            <button
              type="button"
              onClick={begin}
              disabled={phase === "loading"}
              data-testid="start-camera"
              className="press mt-3 min-h-15 shrink-0 rounded-[20px] bg-green px-4 text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted"
            >
              {phase === "loading"
                ? t(camera === "starting" ? "cameraStarting" : "loadingTracker")
                : t(problem ? "tryAgain" : sample ? "sampleStart" : anyCounted ? "turnOnCamera" : "startMatch")}
            </button>
            {problem && (
              <Link href="/match?sample=1" className="press mt-2 flex min-h-13 shrink-0 items-center justify-center rounded-[18px] bg-white px-4 py-2 text-[1.05rem] leading-tight font-bold">
                {t("sampleWatch")}
              </Link>
            )}
          </div>
        )}

        {phase === "demo" && (
          <div className="ground absolute inset-0 flex flex-col gap-3 p-4 text-center">
            {fixing ? (
              <p className="text-[1.2rem] leading-tight font-extrabold text-clay">{t("dronaStepsIn")}</p>
            ) : (
              <p className="text-[0.82rem] font-extrabold text-clay uppercase">{t(round.drill ? "drillTitle" : "watchFirst")}</p>
            )}
            {!fixing && <PhoneTip exercise={round.exercise} />}
            {focus ? (
              <FormPicture check={focus} exercise={round.exercise} className="min-h-24 w-full flex-1" />
            ) : (
              <Athlete exercise={round.exercise} className="min-h-24 w-full flex-1" />
            )}
            {timed && <p className="leading-snug font-bold">{t("timerNote")}</p>}
            <ul className={`flex justify-center leading-snug font-bold empty:hidden ${view === "floor" ? "flex-wrap gap-x-4" : "flex-col gap-0.5"}`}>
              {(focus ? [focus] : checksOf(round.exercise)).map((check) => (
                // The phone tip already takes the room for whole sentences.
                <li key={check}>{t(view === "floor" && !fixing ? check : `advice_${check}`)}</li>
              ))}
            </ul>
          </div>
        )}

        {phase === "together" && (
          <>
            <div className="ground absolute top-3 right-3 w-[34%] rounded-[18px] border-2 border-green p-1.5">
              {fixing ? (
                <FormPicture check={fixing} exercise={round.exercise} className="w-full" />
              ) : (
                <Athlete exercise={round.exercise} className="w-full" />
              )}
            </div>
            <div
              role="status"
              className={`absolute inset-x-3 bottom-3 rounded-[22px] p-3 text-center leading-tight ${
                practiced ? "bg-green text-white" : practice && inView ? "bg-clay text-white" : "bg-mitti/90"
              }`}
            >
              <p className="text-[1.3rem] leading-tight font-extrabold">
                {t(practiced ? "practiceGood" : !inView ? outOfView : practice ? "practiceAgain" : "doWithMe")}
              </p>
              {!practiced && inView && (
                <p className="mt-1">{practice ? t(`advice_${practice[0]}`) : t("notCounted")}</p>
              )}
            </div>
          </>
        )}

        {phase === "playing" && timed && (
          <div className="ground absolute inset-0 flex flex-col p-4 text-center">
            <Athlete exercise={round.exercise} className="min-h-24 w-full flex-1" />
            {held[roundIndex] < 0 ? (
              <p className="text-[1.7rem] leading-tight font-extrabold">{t("getReady")}</p>
            ) : (
              <p className="leading-tight text-muted">{t("secondsLeft")}</p>
            )}
            <p data-testid="hold-left" className="score text-[6rem] text-green tabular-nums">
              {held[roundIndex] < 0 ? -held[roundIndex] : round.target - held[roundIndex]}
            </p>
            <p className="mt-1 text-sm leading-snug text-muted">{t("timerNote")}</p>
          </div>
        )}

        {phase === "playing" && !timed && (
          <>
            {/* The backing keeps the count readable over any room. */}
            <div className="absolute top-3 left-3 rounded-[22px] bg-mitti/85 px-4 pt-2.5 pb-2">
              <p
                key={reps.length}
                data-testid="rep-count"
                className={`score text-[6rem] text-green ${reps.length ? "rep-landed" : ""}`}
                aria-live="polite"
              >
                {reps.length}
              </p>
              <p className="text-[0.95rem] leading-tight">{t("ofReps", { n: round.target })}</p>
            </div>
            {run > 1 && cheers.length === 0 && (
              <div
                className={`absolute top-3 right-3 rounded-2xl px-3.5 py-2 text-center ${
                  doubled ? "pop bg-clay text-white" : "bg-sand"
                }`}
              >
                <p className="text-3xl leading-none font-extrabold">x{doubled ? 2 : 1}</p>
                <p className="mt-0.5 text-xs font-bold">{t("inARow", { n: run })}</p>
              </div>
            )}
            {!inView && !paused && !problem && (
              <p role="status" className="absolute inset-x-4 top-1/2 rounded-2xl bg-ink px-4 py-3 text-center text-lg leading-snug font-bold text-white">
                {t(outOfView)}
              </p>
            )}
            {slip && (
              <SlipCard slip={slip} reps={reps.length} onStop={stopSet} onGoOn={() => setSlip(null)} />
            )}
            <div className={`absolute inset-x-2.5 bottom-2.5 flex-col items-center gap-2 ${slip ? "hidden" : "flex"}`}>
              {ruling && (
                <p role="status" className="rounded-2xl bg-white px-3.5 py-2 text-center text-[0.95rem] leading-snug">
                  <span className="font-extrabold text-clay">{t("thirdUmpire")}: </span>
                  {ruling.state === "decided"
                    ? t(ruling.clean ? "repCounts" : "repNotClean", { n: ruling.rep, percent: ruling.percent })
                    : t(ruling.state === "checking" ? "umpireChecking" : "umpireFailed", { n: ruling.rep })}
                </p>
              )}
              <ul className="flex flex-wrap justify-center gap-2">
                {checksOf(round.exercise).map((check) => {
                  const fault = lastRep?.faults.includes(check);
                  const Icon = fault ? X : CheckIcon;
                  return (
                    <li
                      key={check}
                      className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm leading-tight font-bold ${
                        !lastRep ? "bg-sand" : fault ? "bg-clay text-white" : "bg-green text-white"
                      }`}
                    >
                      {t(check)}
                      {lastRep && <Icon aria-hidden size={15} strokeWidth={3.5} />}
                      {lastRep && <span className="sr-only">{t(fault ? "fix" : "good")}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}

        {phase === "rest" && (
          <div className="absolute inset-0 flex flex-col justify-end gap-3 bg-mitti/90 p-5">
            <p className="text-xl font-bold text-muted">{t("rest")}</p>
            <p className="score text-[7rem] text-green">{restLeft}</p>
            <p className="text-xl leading-snug font-extrabold">
              {midway ? nameOf(round.exercise) : t("nextUp", { name: nameOf(rounds[upNext].exercise) })}
            </p>
            {!sample && !midway && <PhoneTip exercise={rounds[upNext].exercise} />}
            <button
              type="button"
              onClick={endRest}
              className="press min-h-15 rounded-[20px] bg-green px-4 text-[1.2rem] font-extrabold text-white"
            >
              {t("skipRest")}
            </button>
          </div>
        )}

        {phase === "done" && (
          <div className="absolute inset-0 flex flex-col justify-end gap-2 bg-mitti/90 p-5">
            <p className="score text-[8rem] text-green">{anyCounted ? cleanCount(scored.flat()) : held.reduce((sum, time) => sum + Math.max(0, time), 0)}</p>
            <p className="text-2xl leading-snug font-extrabold">{t(anyCounted ? "cleanRepsLabel" : "secondsHeld")}</p>
          </div>
        )}

        {/* Only the newest, at the top, so the umpire's verdict stays readable. */}
        <Cheers cheers={cheers.slice(-1)} className="absolute top-3 right-3 max-w-[55%]" />

        {canPause && (paused || problem) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-mitti/90 p-5 text-center">
            <p role="status" className="text-2xl leading-snug font-extrabold">
              {problem ?? t("countPaused")}
            </p>
            <button
              type="button"
              onClick={finishEarly}
              className="press min-h-14 rounded-[20px] bg-green px-8 text-[1.15rem] font-extrabold text-white"
            >
              {t("finishMatch")}
            </button>
          </div>
        )}
      </div>

      <CommentaryCard
        line={commentator.line}
        failed={commentator.failed}
        speaking={commentator.speaking}
        muted={commentator.muted}
        onToggleMuted={commentator.toggleMuted}
      />
      {phase === "demo" || phase === "together" ? (
        <div className="flex shrink-0 gap-2.5">
          <button
            type="button"
            onClick={goOn}
            className="press min-h-13 min-w-0 flex-1 rounded-[18px] border border-line bg-sand px-3 text-[1.05rem] leading-tight font-bold"
          >
            {t("skip")}
          </button>
          {!timed && (
            <button
              type="button"
              onClick={goOn}
              disabled={!practiced}
              className="press min-h-13 min-w-0 flex-1 rounded-[18px] bg-green px-3 text-[1.05rem] leading-tight font-extrabold text-white disabled:bg-sand disabled:text-muted"
            >
              {t("continue")}
              {practiced && ` (${continueIn})`}
            </button>
          )}
        </div>
      ) : (
        <LanguageRow />
      )}
      {!offered && phase !== "done" && <LetWatch show={show} small={inMatch} />}
      {!inMatch && !sample && (
        <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-3 rounded-[18px] bg-white px-4 py-2 leading-tight font-bold">
          <span className="min-w-0 flex-1">{t("demoSetting")}</span>
          <input
            type="checkbox"
            role="switch"
            checked={demoSetting}
            onChange={(event) => setDemoOn(event.target.checked)}
            className="h-6 w-6 shrink-0 accent-green"
          />
        </label>
      )}

      {canPause && (
        <div className="flex shrink-0 gap-2.5">
          <AskDrona onClick={openDrona} />
          <button
            type="button"
            onClick={broken ? () => location.reload() : togglePause}
            className="press min-h-15 w-28 shrink-0 rounded-[20px] border border-line bg-sand px-2 text-[1.05rem] leading-tight font-bold"
          >
            {t(broken ? "tryAgain" : paused ? "resume" : "pause")}
          </button>
        </div>
      )}
      {asking && (
        <DronaPanel
          now={{
            exercise: rounds[upNext].exercise,
            rep: doneIn(upNext),
            target: rounds[upNext].target,
            faults: scored[upNext].findLast((rep) => rep.faults.length)?.faults ?? [],
          }}
          full={rounds.length >= MAX_ROUNDS}
          commentator={commentator}
          onChoose={handleChoice}
        />
      )}
    </div>
  );
}

/** Drona's offer to end the set, with the two numbers it is based on. */
function SlipCard({ slip, reps, onStop, onGoOn }: { slip: Slipped; reps: number; onStop: () => void; onGoOn: () => void }) {
  const { t } = useLanguage();
  const number = (value: number) => (slip.why === "slower" ? t("eyeSeconds", { n: (value / 1000).toFixed(1) }) : `${Math.round(value)}°`);
  return (
    <div role="status" data-testid="slip" className="absolute inset-x-2.5 bottom-2.5 rounded-[22px] bg-white p-3 text-center leading-tight">
      <p className="text-[1.25rem] font-extrabold text-clay">{t("slipTitle")}</p>
      <p className="mt-1 font-bold">
        {t(`slip_${slip.why}`)}: <span className="whitespace-nowrap tabular-nums">{t("slipFromTo", { from: number(slip.from), to: number(slip.to) })}</span>
      </p>
      <div className="mt-2.5 flex gap-2">
        <button type="button" onClick={onGoOn} className="press min-h-13 min-w-0 flex-1 rounded-[16px] border border-line bg-sand px-2 font-bold">
          {t("carryOn")}
        </button>
        <button type="button" onClick={onStop} data-testid="stop-set" className="press min-h-13 min-w-0 flex-1 rounded-[16px] bg-green px-2 font-extrabold text-white">
          {t("slipStop", { n: reps })} ({slip.left})
        </button>
      </div>
    </div>
  );
}

/** Where to put the phone, for an exercise the camera must see from the side. */
function PhoneTip({ exercise }: { exercise: Exercise }) {
  const { t } = useLanguage();
  const { view, timed } = moveOf(exercise);
  if (timed || (view !== "floor" && view !== "side")) return null;
  return <p className="rounded-[18px] bg-white px-3 py-2.5 leading-snug font-bold">{t(view === "floor" ? "sideOn" : "sideStand")}</p>;
}
