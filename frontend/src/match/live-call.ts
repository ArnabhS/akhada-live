import type { LanguageCode } from "@/lib/languages";
import type { PressFacts, Turn } from "./press";
import type { RingFacts } from "./ring";

const RATE = 16_000;
/** After this the talk goes on in writing instead. */
const PICK_UP_MS = 22_000;
/** How long to wait for the last checks, and the headline, after the call. */
const CLOSING_MS = 16_000;

/** Runs beside the page: turns the microphone into 16-bit sound at 16,000 samples a second, in pieces of 40 ms. */
const MIC = `
registerProcessor("mic", class extends AudioWorkletProcessor {
  at = 0; sum = 0; n = 0; last = 0; size = 0; out = new Int16Array(${RATE * 0.04});
  process([[samples]]) {
    if (samples) for (const sample of samples) {
      this.sum += sample; this.n++; this.at += ${RATE} / sampleRate;
      while (this.at >= 1) {
        this.at -= 1;
        if (this.n) this.last = this.sum / this.n;
        this.sum = this.n = 0;
        this.out[this.size++] = Math.max(-1, Math.min(1, this.last)) * 32767;
        if (this.size === this.out.length) { this.port.postMessage(this.out.slice()); this.size = 0; }
      }
    }
    return true;
  }
});`;

export type CallEnd = "done" | "failed" | "full" | "pain";
type News = { on: true; seconds: number } | ({ turn: number } & Turn) | { hush: true } | { end: CallEnd; lines?: string[] };

export type CallEvents = {
  /** They have picked up. */
  onStart: (seconds: number) => void;
  onTurn: (at: number, turn: Turn) => void;
  onSpeaking: (speaking: boolean) => void;
  /** The player has hung up, and the server is finishing. */
  onOver: () => void;
  onEnd: (why: CallEnd, lines: string[]) => void;
};

/**
 * One call with the reporter or a rival, through our own server. Make it straight from a tap, or the phone will not play sound.
 * The microphone is asked for first, so a call that costs something never starts without one.
 */
export class LiveCall {
  private readonly context = new AudioContext();
  private readonly events: CallEvents;
  private stream?: MediaStream;
  private socket?: WebSocket;
  private late?: ReturnType<typeof setTimeout>;
  private quiet?: ReturnType<typeof setTimeout>;
  private readonly playing = new Set<AudioBufferSourceNode>();
  /** When the sound received so far has been played, in the time of the audio context. */
  private playedAt = 0;
  private over = false;
  /** Set once the server has ended the call, while the last words still play. */
  private wrapUp?: () => void;
  private closed = false;

  constructor(
    private readonly who: "press" | "rival",
    language: LanguageCode,
    facts: PressFacts | RingFacts,
    events: CallEvents,
  ) {
    this.events = events;
    void this.open({ do: "start", language, ...facts });
  }

  private async open(start: object) {
    try {
      void this.context.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      this.stream = stream;
      if (this.closed) return this.stopMic();
      const code = URL.createObjectURL(new Blob([MIC], { type: "text/javascript" }));
      await this.context.audioWorklet.addModule(code).finally(() => URL.revokeObjectURL(code));
      if (this.closed) return;
      const mic = new AudioWorkletNode(this.context, "mic");
      // Without a way out some browsers never run it. It plays nothing.
      this.context.createMediaStreamSource(stream).connect(mic).connect(this.context.destination);
      mic.port.onmessage = ({ data }: MessageEvent<Int16Array<ArrayBuffer>>) => {
        if (!this.over && this.socket?.readyState === WebSocket.OPEN && this.socket.bufferedAmount < RATE * 4) this.socket.send(data);
      };
    } catch {
      return this.finish("failed");
    }

    const socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/${this.who}/call`);
    socket.binaryType = "arraybuffer";
    this.socket = socket;
    this.late = setTimeout(() => this.finish("failed"), PICK_UP_MS);
    socket.onopen = () => socket.send(JSON.stringify(start));
    socket.onclose = () => this.finish("failed");
    socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
      if (typeof data === "string") this.hear(JSON.parse(data));
      else this.play(data);
    };
  }

  private hear(news: News) {
    if ("on" in news) {
      clearTimeout(this.late);
      this.events.onStart(news.seconds);
    } else if ("turn" in news) this.events.onTurn(news.turn, { who: news.who, text: news.text });
    else if ("hush" in news) this.hush();
    else if ("end" in news) {
      this.over = true;
      this.stopMic();
      // Let them finish their last words, except after pain.
      const left = news.end === "done" ? Math.max(0, this.playedAt - this.context.currentTime) * 1000 : 0;
      this.socket!.onclose = null;
      clearTimeout(this.late);
      this.wrapUp = () => this.finish(news.end, news.lines);
      this.late = setTimeout(this.wrapUp, left);
    }
  }

  private play(data: ArrayBuffer) {
    const samples = new Int16Array(data);
    if (this.over || !samples.length) return;
    const buffer = this.context.createBuffer(1, samples.length, RATE);
    buffer.getChannelData(0).set(Float32Array.from(samples, (sample) => sample / 32768));
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    source.onended = () => this.playing.delete(source);
    this.playing.add(source);
    // A little room before the first piece, so a late one leaves no gap.
    const at = Math.max(this.context.currentTime + 0.06, this.playedAt);
    source.start(at);
    this.playedAt = at + buffer.duration;
    this.events.onSpeaking(true);
    clearTimeout(this.quiet);
    this.quiet = setTimeout(() => this.events.onSpeaking(false), (this.playedAt - this.context.currentTime) * 1000 + 150);
  }

  /** The player spoke over them, so they stop. */
  private hush() {
    for (const source of this.playing) source.stop();
    this.playing.clear();
    this.playedAt = 0;
    clearTimeout(this.quiet);
    this.events.onSpeaking(false);
  }

  /** The player ends the call. The end still comes from the server. */
  end() {
    if (this.wrapUp) return this.wrapUp();
    if (this.over || this.closed) return;
    this.over = true;
    this.hush();
    this.stopMic();
    this.events.onOver();
    if (this.socket?.readyState !== WebSocket.OPEN) return this.finish("failed");
    this.socket.send('{"do":"end"}');
    clearTimeout(this.late);
    this.late = setTimeout(() => this.finish("done"), CLOSING_MS);
  }

  private stopMic() {
    this.stream?.getTracks().forEach((track) => track.stop());
  }

  private finish(why: CallEnd, lines: string[] = []) {
    if (this.closed) return;
    this.close();
    this.events.onEnd(why, lines);
  }

  /** Hangs up at once and tells nobody. */
  close() {
    this.closed = true;
    clearTimeout(this.late);
    clearTimeout(this.quiet);
    this.stopMic();
    if (this.socket) {
      this.socket.onclose = this.socket.onmessage = null;
      this.socket.close();
    }
    if (this.context.state !== "closed") void this.context.close();
  }
}
