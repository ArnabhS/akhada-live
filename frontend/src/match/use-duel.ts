"use client";

import { useRef, useState } from "react";
import type { LanguageCode } from "@/lib/languages";
import type { Check, BuiltIn } from "@/tracking/exercises";
import { isPose, PoseTrack, toPose, type Figure } from "@/tracking/pose";
import type { Landmark } from "@/tracking/rep-counter";
import { type End, type Message, type Room, type Seat } from "./duel";
import { useRoomSocket } from "./room-socket";

/** What the race screen needs, from a live room or from a ghost race on this phone. */
export type DuelLink = {
  room: (Room & { endsAt: number }) | null;
  end: End | null;
  online: boolean;
  ready: () => void;
  again: () => void;
  leave: () => void;
  rep: (n: number, clean: boolean, fault: Check | null) => void;
  /** Shows this player to the friend. Call it for every body found. */
  pose: (body: Landmark[]) => void;
  /** The opponent as they are right now, or null if there is nothing to go by. */
  figure: () => Figure | null;
};

const SEAT_KEY = "akhada.duel";
const POSE_MS = 80;
// More than this waiting to go out means a slow connection. A late pose is useless, and reps matter more.
const MOST_WAITING = 1000;

/** The seat this tab holds in a room, so that a reload or a dropped connection does not lose it. */
export function savedSeat(room: string | null): Seat | null {
  try {
    const seat: Seat | null = JSON.parse(sessionStorage.getItem(SEAT_KEY) ?? "null");
    return seat?.key && seat.room === room ? seat : null;
  } catch {
    return null;
  }
}
function keepSeat(seat: Seat | null) {
  try {
    if (seat) sessionStorage.setItem(SEAT_KEY, JSON.stringify(seat));
    else sessionStorage.removeItem(SEAT_KEY);
  } catch {
    // Without storage the duel still works until the page is reloaded.
  }
}

/**
 * The connection to a duel room. Rep numbers, "clean or not" and joint positions are sent, never video.
 * `join` is the room from the link, or the exercise of a new room. Null waits.
 */
export function useDuel({
  join,
  language,
  onSeat,
  onLine,
}: {
  join: { room: string } | { exercise: BuiltIn } | null;
  language: LanguageCode;
  onSeat: (room: string) => void;
  onLine: (line: { id: string; text: string }) => void;
}): DuelLink {
  const [room, setRoom] = useState<(Room & { endsAt: number }) | null>(null);
  const [end, setEnd] = useState<End | null>(null);
  const seatRef = useRef<Seat | null>(null);
  // Everything counted in this race, sent again after a break in the connection. The server skips repeats.
  const repsRef = useRef<{ n: number; clean: boolean }[]>([]);
  const canPoseRef = useRef(false);
  const posedRef = useRef(0);
  const trackRef = useRef<PoseTrack | null>(null);
  // The first room after a connection says what was missed.
  const firstRef = useRef(true);

  const { online, send, waiting } = useRoomSocket<Message>({
    active: join !== null,
    // A new language connects again, so the commentator changes too.
    key: language,
    greeting,
    onMessage: receive,
  });
  const sendReps = () => repsRef.current.forEach((rep) => send({ do: "rep", ...rep }));

  function greeting() {
    const code = join && "room" in join ? join.room : null;
    const seat = seatRef.current ?? savedSeat(code);
    if (seat) return { do: "back", language, poses: true, ...seat };
    return code ? { do: "join", language, poses: true, room: code } : { do: "open", language, poses: true, exercise: join && "exercise" in join ? join.exercise : null };
  }

  function receive(message: Message) {
    if ("pose" in message) {
      if (isPose(message.pose)) (trackRef.current ??= new PoseTrack()).add(message.pose, performance.now());
    } else if ("seat" in message) {
      canPoseRef.current = message.poses === true;
      firstRef.current = true;
      seatRef.current = message.seat;
      keepSeat(message.seat);
      onSeat(message.seat.room);
    } else if ("room" in message) {
      const { phase, left } = message.room;
      if (phase === "ready" || phase === "countdown") repsRef.current = [];
      else if (firstRef.current) sendReps();
      firstRef.current = false;
      setRoom({ ...message.room, endsAt: Date.now() + left });
    } else if ("line" in message) {
      onLine(message.line);
    } else {
      keepSeat(null);
      setEnd(message.end);
    }
  }

  return {
    room,
    end,
    online,
    ready: () => send({ do: "ready" }),
    again: () => send({ do: "again" }),
    leave: () => {
      send({ do: "leave" });
      keepSeat(null);
    },
    rep: (n, clean) => {
      repsRef.current.push({ n, clean });
      send({ do: "rep", n, clean });
    },
    pose: (body) => {
      const now = performance.now();
      if (!canPoseRef.current || now - posedRef.current < POSE_MS || waiting() > MOST_WAITING) return;
      posedRef.current = now;
      send({ do: "pose", p: toPose(body) });
    },
    figure: () => trackRef.current?.figure(performance.now()) ?? null,
  };
}
