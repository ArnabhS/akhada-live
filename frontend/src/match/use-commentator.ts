"use client";

import { useEffect, useRef, useState } from "react";
import { speakLine, writeLine, type Moment } from "@/lib/api";
import type { LanguageCode } from "@/lib/languages";

/** Leave some air between lines so the calls do not run into each other. */
const GAP_MS = 2500;

// A tiny silent clip. Playing it inside a tap lets phones play later audio.
const SILENCE =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQQAAAAAAAAA";

const now = () => Date.now();

/** `coach` is a line said by Drona, not the commentator. */
export type Line = { text: string; language: LanguageCode; coach: boolean };

/** Calls the match live. Holds one line at a time and drops what it cannot keep up with. */
export function useCommentator(language: LanguageCode) {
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
    await present((signal) => writeLine({ ...moment, language }, signal), !!moment.demo);
  }

  /** Says a line that is already written. Resolves once the voice starts, or cannot. */
  async function reply(ready: { id: string; text: string; language?: LanguageCode }, coach = false) {
    await present(async () => ready, coach);
  }

  async function present(write: (signal: AbortSignal) => Promise<{ id: string; text: string; language?: LanguageCode }>, coach: boolean) {
    stop();
    busyRef.current = true;
    const request = new AbortController();
    requestRef.current = request;

    try {
      const { id, text, language: spoken = language } = await write(request.signal);
      if (request.signal.aborted) return;
      // Show the words straight away and let the voice follow.
      setLine({ text, language: spoken, coach });
      setFailed(false);
      if (mutedRef.current) return finishLine();

      const clip = await speakLine(id, request.signal);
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

  return { line, failed, speaking, muted, unlock, say, reply, stop, toggleMuted };
}
