"use client";

import { useRef, useState } from "react";
import type { LanguageCode } from "@/lib/languages";
import { isPose, PoseTrack } from "@/tracking/pose";
import { useRoomSocket } from "./room-socket";
import { toCheer, type Cheer, type Fan, type Show, type Tap } from "./stadium";

type Message =
  | { you: { key: string } }
  | { state: Show }
  | { pose: unknown }
  | { key: string }
  | { line: { id: string; text: string } }
  | { cheer: unknown }
  | { watching: number; online: boolean }
  | { end: string };

/** A friend's match, seen from the stands. `room` is null until they have chosen to watch. */
export function useWatch({
  room,
  language,
  who,
  onKey,
  onLine,
  onCheer,
}: {
  room: string | null;
  language: LanguageCode;
  who: Fan;
  /** The commentator said a line that is prepared in every language. */
  onKey: (key: string) => void;
  onLine: (line: { id: string; text: string }) => void;
  onCheer: (cheer: Cheer) => void;
}) {
  const [show, setShow] = useState<Show | null>(null);
  const [crowd, setCrowd] = useState({ watching: 1, online: true });
  const [end, setEnd] = useState<string | null>(null);
  const [fan, setFan] = useState<string | null>(null);
  const trackRef = useRef<PoseTrack | null>(null);

  const { online, send } = useRoomSocket<Message>({
    active: room !== null && end === null,
    key: `${language} ${who}`,
    greeting: () => ({ do: "watch", room, language, who }),
    onMessage: (message) => {
      if ("pose" in message) {
        if (isPose(message.pose)) (trackRef.current ??= new PoseTrack()).add(message.pose, performance.now());
      } else if ("state" in message) setShow(message.state);
      else if ("key" in message) onKey(message.key);
      else if ("line" in message) onLine(message.line);
      else if ("cheer" in message) {
        const cheer = toCheer(message.cheer);
        if (cheer) onCheer(cheer);
      } else if ("you" in message) setFan(message.you.key);
      else if ("watching" in message) setCrowd(message);
      else setEnd(message.end);
    },
  });

  return {
    show,
    end,
    online,
    /** The key that lets this viewer send a spoken cheer. */
    fan,
    watching: crowd.watching,
    playerOnline: crowd.online,
    tap: (tap: Tap) => send({ do: "cheer", tap }),
    figure: () => trackRef.current?.figure(performance.now()) ?? null,
  };
}
