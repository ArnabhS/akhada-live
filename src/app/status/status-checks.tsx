"use client";

import { useState } from "react";

type Result =
  | { state: "idle" | "running" }
  | { state: "pass" | "fail"; detail: string; ms: number };

const CHECKS = [
  { id: "chat", label: "Chat", model: "Sarvam-105B" },
  { id: "text-to-speech", label: "Text to speech", model: "Bulbul v4 Flash" },
  { id: "speech-to-text", label: "Speech to text", model: "Saaras v4" },
  { id: "translate", label: "Translate", model: "Mayura" },
] as const;

type CheckId = (typeof CHECKS)[number]["id"];

const IDLE: Record<CheckId, Result> = {
  chat: { state: "idle" },
  "text-to-speech": { state: "idle" },
  "speech-to-text": { state: "idle" },
  translate: { state: "idle" },
};

async function post<T>(id: CheckId, body: object | FormData): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await fetch(`/api/sarvam/${id}`, {
    method: "POST",
    headers: isForm ? undefined : { "Content-Type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? `Request failed (${response.status}).`);
  return data as T;
}

/** One second of silence as 16 kHz mono WAV, used when there is no speech clip. */
function silentWav(): Blob {
  const sampleRate = 16_000;
  const dataBytes = sampleRate * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const ascii = (offset: number, text: string) =>
    [...text].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  ascii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, dataBytes, true);
  return new Blob([buffer], { type: "audio/wav" });
}

function decodeAudio(base64: string, type: string): Blob {
  return new Blob([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], { type });
}

export function StatusChecks() {
  const [results, setResults] = useState(IDLE);
  const [running, setRunning] = useState(false);

  async function check(id: CheckId, call: () => Promise<string>) {
    setResults((current) => ({ ...current, [id]: { state: "running" } }));
    const startedAt = performance.now();
    let result: Result;
    try {
      const detail = await call();
      result = { state: "pass", detail, ms: performance.now() - startedAt };
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown error.";
      result = { state: "fail", detail, ms: performance.now() - startedAt };
    }
    setResults((current) => ({ ...current, [id]: result }));
  }

  async function checkSpeech() {
    let clip: Blob | undefined;
    await check("text-to-speech", async () => {
      const data = await post<{ audio: string; mimeType: string }>("text-to-speech", {
        text: "नमस्ते, अखाड़ा लाइव में आपका स्वागत है।",
        language: "hi-IN",
      });
      clip = decodeAudio(data.audio, data.mimeType);
      return `${Math.round(clip.size / 1024)} KB of audio`;
    });
    // Transcribe the clip we just made. Fall back to silence so this check
    // still tests its own endpoint when text to speech is down.
    await check("speech-to-text", async () => {
      const form = new FormData();
      form.set("file", clip ?? silentWav(), clip ? "clip.mp3" : "silence.wav");
      form.set("language", "hi-IN");
      const data = await post<{ transcript: string }>("speech-to-text", form);
      if (clip && !data.transcript) throw new Error("No words came back from the test clip.");
      return data.transcript || "Reachable (tested with silence)";
    });
  }

  async function runAll() {
    setRunning(true);
    setResults(IDLE);
    await Promise.all([
      check("chat", async () => {
        const data = await post<{ text: string }>("chat", {
          event: "Squats, rep 7, good depth, knees caving in",
          language: "hi-IN",
        });
        return data.text;
      }),
      check("translate", async () => {
        const data = await post<{ text: string }>("translate", {
          text: "Start the match",
          from: "en-IN",
          to: "hi-IN",
        });
        return data.text;
      }),
      checkSpeech(),
    ]);
    setRunning(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={runAll}
        disabled={running}
        className="mt-6 rounded-lg bg-neutral-900 px-5 py-3 font-medium text-white disabled:opacity-50"
      >
        {running ? "Checking…" : "Run checks"}
      </button>
      <ul className="mt-6 divide-y divide-neutral-200" aria-live="polite">
        {CHECKS.map(({ id, label, model }) => {
          const result = results[id];
          return (
            <li key={id} className="py-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">
                  {label} <span className="font-normal text-neutral-500">{model}</span>
                </span>
                <ResultLabel result={result} />
              </div>
              {"detail" in result && (
                <p className="mt-1 break-words text-sm text-neutral-600">{result.detail}</p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function ResultLabel({ result }: { result: Result }) {
  if (result.state === "idle") return <span className="text-neutral-500">Not run</span>;
  if (result.state === "running") return <span className="text-neutral-500">Checking…</span>;
  if (!("ms" in result)) return null;
  const pass = result.state === "pass";
  return (
    <span className={`shrink-0 font-semibold ${pass ? "text-green-700" : "text-red-700"}`}>
      {pass ? "Pass" : "Fail"} · {(result.ms / 1000).toFixed(1)}s
    </span>
  );
}
