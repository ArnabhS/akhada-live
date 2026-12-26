"use client";

import { useEffect, useRef, useState } from "react";

export type CameraState = "off" | "starting" | "on" | "denied" | "unavailable";

/** Live preview only. Frames are never recorded or sent anywhere. */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(false);
  const awakeRef = useRef<WakeLockSentinel | null>(null);
  const [state, setState] = useState<CameraState>("off");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      void awakeRef.current?.release().catch(() => {});
    };
  }, []);

  /** Resolves to true once the picture is live. */
  async function start(): Promise<boolean> {
    // Missing on plain http pages and in some in-app browsers.
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("unavailable");
      return false;
    }
    setState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      // The person may have left the screen while the prompt was open.
      if (!mountedRef.current || !videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }
      streamRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener("ended", () => setState("unavailable"));
      videoRef.current.srcObject = stream;
      setState("on");
      // Nobody touches the phone during a workout, so ask it to keep the screen on.
      void navigator.wakeLock
        ?.request("screen")
        .then((lock) => {
          if (mountedRef.current) awakeRef.current = lock;
          else void lock.release();
        })
        .catch(() => {});
      return true;
    } catch (error) {
      if (!mountedRef.current) return false;
      const denied = error instanceof DOMException && error.name === "NotAllowedError";
      setState(denied ? "denied" : "unavailable");
      return false;
    }
  }

  return { videoRef, state, start };
}
