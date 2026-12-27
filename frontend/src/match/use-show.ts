"use client";

import { useRef, useState } from "react";
import type { LanguageCode } from "@/lib/languages";
import { isOwn } from "@/tracking/exercises";
import { toPose } from "@/tracking/pose";
import type { Landmark } from "@/tracking/rep-counter";
import type { Seat } from "./duel";
import { useRoomSocket } from "./room-socket";
import { toCheer, type Cheer, type Said, type Show } from "./stadium";

const POSE_MS = 80;
const MOST_WAITING = 1000;

type Message = { seat: Seat; watch?: string } | { watching: number } | { cheer: unknown } | { end: string };

/** Shows this match to friends, once the player turns it on. Their side is use-watch.ts. If it breaks, the match goes on. */
export function useShow({ language, onCheer }: { language: LanguageCode; onCheer: (cheer: Cheer) => void }) {
  const [on, setOn] = useState(false);
  const [failed, setFailed] = useState(false);
  const [room, setRoom] = useState<string | null>(null);
  const [watching, setWatching] = useState(0);
  const seatRef = useRef<Seat | null>(null);
  const stateRef = useRef("");
  const posedRef = useRef(0);
  const crowdRef = useRef(0);

  const { online, send, waiting } = useRoomSocket<Message>({
    active: on,
    key: language,
    // Leaving the match ends the show.
    goodbye: { do: "leave" },
    greeting: () => (seatRef.current ? { do: "back", language, poses: true, ...seatRef.current } : { do: "show", language, poses: true }),
    onMessage: (message) => {
      if ("seat" in message) {
        seatRef.current = message.seat;
        setRoom(message.watch ?? null);
        if (stateRef.current) send(JSON.parse(stateRef.current));
      } else if ("watching" in message) {
        crowdRef.current = message.watching;
        setWatching(message.watching);
      } else if ("cheer" in message) {
        const cheer = toCheer(message.cheer);
        if (cheer) onCheer(cheer);
      } else if ("end" in message) {
        setFailed(true);
        close();
      }
    },
  });

  function close() {
    seatRef.current = null;
    crowdRef.current = 0;
    setOn(false);
    setRoom(null);
    setWatching(0);
  }
  function stop() {
    send({ do: "leave" });
    close();
  }

  return {
    on,
    failed,
    online,
    watching,
    link: room && typeof location !== "undefined" ? `${location.origin}/watch?room=${room}` : null,
    start: () => {
      setFailed(false);
      setOn(true);
    },
    stop,
    /** Call it whenever anything may have changed. Only real changes are sent. */
    update: (show: Show) => {
      const message = JSON.stringify({ do: "state", ...show, exercise: isOwn(show.exercise) ? "own" : show.exercise });
      if (message === stateRef.current) return;
      stateRef.current = message;
      if (on) send(JSON.parse(message));
    },
    said: (said: Said) => {
      if (!on || !crowdRef.current) return;
      if ("key" in said) return send({ do: "call", key: said.key });
      const { moment, id } = said;
      send({ do: "call", moment: { ...moment, language, exercise: isOwn(moment.exercise) ? "own" : moment.exercise }, line: id });
    },
    pose: (body: Landmark[]) => {
      const now = performance.now();
      if (!on || !crowdRef.current || now - posedRef.current < POSE_MS || waiting() > MOST_WAITING) return;
      posedRef.current = now;
      send({ do: "pose", p: toPose(body) });
    },
  };
}
