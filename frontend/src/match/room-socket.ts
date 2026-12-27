"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { retryDelay } from "./duel";

// Keeps the connection, and the free server, awake while nothing else is sent.
const HERE_MS = 25_000;

/**
 * A connection to a room on the server that comes back by itself. `greeting` is the first message of every
 * connection. A message with `end` in it closes the room for good. A new `key` connects again.
 */
export function useRoomSocket<Message extends object>({
  active,
  key,
  greeting,
  goodbye,
  onMessage,
}: {
  active: boolean;
  key: string;
  greeting: () => object;
  /** Sent when the page moves on, but not when only the key changes. */
  goodbye?: object;
  onMessage: (message: Message) => void;
}) {
  const [online, setOnline] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const greet = useEffectEvent(greeting);
  const receive = useEffectEvent(onMessage);

  // Before the connection below, so that on leaving it is still open here.
  const farewell = goodbye && JSON.stringify(goodbye);
  useEffect(
    () => () => {
      if (farewell && socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(farewell);
    },
    [farewell],
  );

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let tries = 0;
    let hiddenAt = 0;
    let retry: ReturnType<typeof setTimeout>;

    function drop() {
      const socket = socketRef.current;
      socketRef.current = null;
      if (!socket) return;
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
    }

    function connect() {
      clearTimeout(retry);
      drop();
      const socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/duel`);
      socketRef.current = socket;
      socket.onopen = () => socket.send(JSON.stringify(greet()));
      socket.onmessage = ({ data }) => {
        const message: Message = JSON.parse(data);
        if ("end" in message) stopped = true;
        else {
          setOnline(true);
          tries = 0;
        }
        receive(message);
      };
      socket.onclose = () => {
        setOnline(false);
        if (!stopped) retry = setTimeout(connect, retryDelay(tries++));
      };
    }

    // A phone cuts the connection while another app is open, often without telling the page.
    function onVisibility() {
      if (document.hidden) hiddenAt = Date.now();
      else if (!stopped && (socketRef.current?.readyState !== WebSocket.OPEN || Date.now() - hiddenAt > 5000)) connect();
    }

    connect();
    document.addEventListener("visibilitychange", onVisibility);
    const here = setInterval(() => {
      if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send('{"do":"here"}');
    }, HERE_MS);
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(here);
      document.removeEventListener("visibilitychange", onVisibility);
      drop();
    };
  }, [active, key]);

  return {
    online,
    send: (message: object) => {
      if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify(message));
    },
    /** Bytes that have not gone out yet. Many mean a slow connection. */
    waiting: () => socketRef.current?.bufferedAmount ?? 0,
  };
}
