"use client";

import { useEffect, useRef, useState } from "react";

export const MAX_SECONDS = 10;

/** Records one short voice clip at a time. The microphone is on only while recording. */
export function useRecorder(onClip: (clip: Blob) => void) {
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const goneRef = useRef(false);

  useEffect(() => {
    goneRef.current = false;
    return () => {
      goneRef.current = true;
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    };
  }, []);

  /** Resolves to false if the microphone cannot be used. */
  async function start(): Promise<boolean> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return false;
    let stream: MediaStream | undefined;
    const release = () => stream?.getTracks().forEach((track) => track.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      // The panel may have been closed while the prompt was open.
      if (goneRef.current) {
        release();
        return true;
      }
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      const limit = setTimeout(() => recorder.stop(), MAX_SECONDS * 1000);
      recorder.ondataavailable = ({ data }) => parts.push(data);
      recorder.onstop = () => {
        clearTimeout(limit);
        release();
        if (goneRef.current) return;
        setRecording(false);
        onClip(new Blob(parts, { type: recorder.mimeType }));
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      return true;
    } catch {
      release();
      return false;
    }
  }

  const stop = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };
  return { recording, start, stop };
}
