"use client";

import { useEffect, useRef, useState } from "react";

const MAX_SECONDS = 10;
// The clip ends by itself after this much quiet, once the player has said something.
const QUIET_MS = 1400;
const SPEECH_LEVEL = 0.03;
const QUIET_LEVEL = 0.015;

/** Calls `onQuiet` once, when talking has started and then stopped. Returns a way to end early. */
function watchForQuiet(stream: MediaStream, onQuiet: () => void) {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  const wave = new Float32Array(analyser.fftSize);
  let spoke = false;
  let quietSince = 0;
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(wave);
    const level = Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);
    if (level > SPEECH_LEVEL) spoke = true;
    if (!spoke || level > QUIET_LEVEL) quietSince = 0;
    else if (!quietSince) quietSince = Date.now();
    else if (Date.now() - quietSince > QUIET_MS) onQuiet();
  }, 100);
  return () => {
    clearInterval(timer);
    void context.close().catch(() => {});
  };
}

/** Records one short voice clip at a time. The microphone is on only while recording. */
export function useRecorder(onClip: (clip: Blob) => void, { seconds = MAX_SECONDS, endOnQuiet = true } = {}) {
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  // Goes up on every start and cancel, so an older recording knows it is no longer wanted.
  const turnRef = useRef(0);

  function stop() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }
  /** Stops and throws the clip away. */
  function cancel() {
    turnRef.current += 1;
    stop();
    setRecording(false);
  }
  useEffect(
    () => () => {
      turnRef.current += 1;
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    },
    [],
  );

  /** Resolves to false if the microphone cannot be used. */
  async function start(): Promise<boolean> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return false;
    const turn = ++turnRef.current;
    let stream: MediaStream | undefined;
    const release = () => stream?.getTracks().forEach((track) => track.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      // Cancelled while the permission prompt was open.
      if (turnRef.current !== turn) {
        release();
        return true;
      }
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      let stopWatching = () => {};
      try {
        if (endOnQuiet) stopWatching = watchForQuiet(stream, stop);
      } catch {
        // Without it, the Done button and the time limit still end the clip.
      }
      const limit = setTimeout(stop, seconds * 1000);
      recorder.ondataavailable = ({ data }) => parts.push(data);
      recorder.onstop = () => {
        clearTimeout(limit);
        stopWatching();
        release();
        if (turnRef.current !== turn) return;
        setRecording(false);
        onClip(new Blob(parts, { type: recorder.mimeType }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      return true;
    } catch {
      release();
      return turnRef.current !== turn;
    }
  }

  return { recording, start, stop, cancel };
}
