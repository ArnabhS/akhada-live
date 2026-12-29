"use client";

import { useEffect, useRef, useState } from "react";
import { speakLine, writeLine, type Moment } from "@/lib/api";
import type { LanguageCode } from "@/lib/languages";
import type { Exercise } from "@/tracking/exercises";
import { prepare, preparedFor, preparedLine } from "./bank";
import type { Said } from "./stadium";

/** Leave some air between lines so the calls do not run into each other. */
const GAP_MS = 2500;

// A tiny silent clip. Playing it inside a tap lets phones play later audio.
const SILENCE =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQQAAAAAAAAA";

const now = () => Date.now();

/** A line comes with its voice if it was prepared, or with an id to get it spoken. */
type Written = { text: string; language?: LanguageCode } & ({ id: string } | { clip: Blob });

/** A cheer in a friend's own words, spoken by the server, or a prepared one. */
export type SpokenCheer = { text: string } & ({ id: string } | { clip: Blob });

/** `coach` is a line said by Drona, not the commentator. */
export type Line = { text: string; language: LanguageCode; coach: boolean };

/**
 * Calls the match live. Holds one line at a time and drops what it cannot keep up with.
 * `exercises` are the ones coming up, so their common lines can be fetched before they are needed.
 * `onSaid` hears about each line of the match, for friends who are watching. What Drona answers stays private.
 */
export function useCommentator(language: LanguageCode, exercises: Exercise[], onSaid?: (said: Said) => void) {
  const [line, setLine] = useState<Line | null>(null);
  const [failed, setFailed] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const freeAtRef = useRef(0);
  const mutedRef = useRef(false);

  useEffect(
    () => () => {
      requestRef.current?.abort();
      audioRef.current?.pause();
    },
    [],
  );

  const coming = exercises.join();
  useEffect(() => {
    if (!coming) return;
    const leaving = new AbortController();
    void prepare(language, coming.split(",") as Exercise[], leaving.signal);
    return () => leaving.abort();
  }, [language, coming]);

  function finishLine() {
    busyRef.current = false;
    freeAtRef.current = now() + GAP_MS;
    setSpeaking(false);
  }

  /** Call from a tap, before the first line. */
  function unlock() {
    if (audioRef.current) return;
    const audio = new Audio(SILENCE);
    audio.play().catch(() => {});
    audioRef.current = audio;
  }

  function stop() {
    requestRef.current?.abort();
    audioRef.current?.pause();
    finishLine();
  }

  /** `urgent` lines replace the current one. Others are dropped if someone is talking. */
  async function say(moment: Omit<Moment, "language">, urgent = false) {
    if (!urgent && (busyRef.current || now() < freeAtRef.current)) return;
    const key = preparedFor(moment);
    await present(
      async (signal) => {
        const ready = key && (await preparedLine(language, key));
        if (signal.aborted) throw signal.reason;
        if (ready) onSaid?.({ key });
        const line = ready || (await writeLine({ ...moment, language }, signal));
        if ("id" in line && !signal.aborted) onSaid?.({ moment, id: line.id });
        return line;
      },
      !!(moment.demo || moment.eye),
    );
  }

  /** Says a line that is already written. Resolves once the voice starts, or cannot. */
  async function reply(ready: { id: string; text: string; language?: LanguageCode }, coach = false) {
    await present(async () => ready, coach);
  }

  /** Says a prepared line by its name, for someone watching. Without a recording, it is simply left out. */
  async function playKey(key: string) {
    const ready = await preparedLine(language, key);
    if (ready) await present(async () => ready, /^(demo|fix|eye)-/.test(key));
  }

  /** Says a cheer if nobody is talking. The pause after a line is the place for it. Returns whether it could. */
  function interject(ready: SpokenCheer): boolean {
    if (busyRef.current) return false;
    void present(async () => ready, false);
    return true;
  }

  async function present(write: (signal: AbortSignal) => Promise<Written>, coach: boolean) {
    stop();
    busyRef.current = true;
    const request = new AbortController();
    requestRef.current = request;

    try {
      const written = await write(request.signal);
      const { text, language: spoken = language } = written;
      if (request.signal.aborted) return;
      // Show the words straight away and let the voice follow.
      setLine({ text, language: spoken, coach });
      setFailed(false);
      if (mutedRef.current) return finishLine();

      const clip = "clip" in written ? written.clip : await speakLine(written.id, request.signal);
      const audio = audioRef.current;
      if (request.signal.aborted) return;
      if (!audio || mutedRef.current) return finishLine();
      const url = URL.createObjectURL(clip);
      const done = () => {
        URL.revokeObjectURL(url);
        if (requestRef.current === request && !request.signal.aborted) finishLine();
      };
      audio.onended = done;
      audio.onerror = done;
      audio.src = url;
      await audio.play();
      setSpeaking(true);
    } catch {
      if (request.signal.aborted) return;
      finishLine();
      setFailed(true);
    }
  }

  function toggleMuted() {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current && speaking) stop();
  }

  return { line, failed, speaking, muted, unlock, say, reply, playKey, interject, stop, toggleMuted };
}
