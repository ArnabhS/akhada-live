let context: AudioContext | null = null;

/** Phones only allow sound after a tap, so call this from one. */
export function unlockClap() {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => {});
  } catch {
    // Without it a cheer is only seen.
  }
}

/** A short burst of applause, made on the phone. */
export function clap() {
  if (context?.state !== "running") return;
  const rate = context.sampleRate;
  const sound = context.createBuffer(1, rate * 0.9, rate);
  const wave = sound.getChannelData(0);
  for (let i = 0; i < 16; i++) {
    const start = Math.floor((i / 16 + Math.random() * 0.05) * 0.8 * rate);
    const loud = 0.12 + Math.random() * 0.16;
    for (let j = 0; j < rate * 0.03 && start + j < wave.length; j++) wave[start + j] += (Math.random() * 2 - 1) * loud * Math.exp(-j / (rate * 0.006));
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1500;
  filter.Q.value = 0.6;
  source.buffer = sound;
  source.connect(filter).connect(context.destination);
  source.start();
}
