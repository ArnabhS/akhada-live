export type Card = { headline: string; reps: number; challenge: string; link: string; quote?: string };

const WIDTH = 1080;
const HEIGHT = 1200;
const EDGE = 80;

/** Splits text into lines that fit, at spaces only. */
export function wrap(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && fits(longer)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/**
 * Draws the card from words and numbers only. Nothing from the camera ever reaches it.
 * `isStale` stops an old card from being drawn over a newer one while its fonts load.
 */
export async function drawCard(canvas: HTMLCanvasElement, card: Card, isStale: () => boolean) {
  const style = getComputedStyle(document.documentElement);
  const color = (name: string) => style.getPropertyValue(`--color-${name}`).trim();
  const family = getComputedStyle(document.body).fontFamily;
  const font = (size: number) => `800 ${size}px ${family}`;
  // A canvas does not wait for web fonts, and each script has its own file.
  await document.fonts.load(font(40), `${card.headline} ${card.reps} ${card.challenge} ${card.link} ${card.quote ?? ""}“”`).catch(() => []);
  if (isStale()) return;

  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.fillStyle = color("clay");
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.textAlign = "center";
  context.textBaseline = "alphabetic";

  const center = WIDTH / 2;
  const block = (text: string, middle: number, largest: number, most = 2) => {
    let size = largest;
    let lines: string[];
    do {
      context.font = font(size);
      lines = wrap(text, (line) => context.measureText(line).width <= WIDTH - 2 * EDGE);
      size -= 4;
    } while (size > 32 && (lines.length > most || lines.some((line) => context.measureText(line).width > WIDTH - 2 * EDGE)));
    const step = (size + 4) * 1.25;
    lines.forEach((line, i) => context.fillText(line, center, middle + (i - (lines.length - 1) / 2) * step + size * 0.35));
  };

  drawLogo(context, center - 48, 72, 96, color);
  context.fillStyle = "white";
  block("AKHADA LIVE", 226, 52);
  if (card.quote) {
    // With a headline from the press conference, on a strip of newspaper.
    block(card.headline, 336, 72);
    context.font = font(280);
    context.fillText(String(card.reps), center, 640);
    block(card.challenge, 712, 50);
    context.save();
    context.translate(center, 880);
    context.rotate(-0.02);
    context.fillRect(-WIDTH / 2 + 48, -108, WIDTH - 96, 216);
    context.restore();
    context.fillStyle = color("ink");
    block(`“${card.quote}”`, 880, 62, 3);
  } else {
    block(card.headline, 372, 84);
    context.font = font(420);
    context.fillText(String(card.reps), center, 800);
    block(card.challenge, 916, 62);
  }

  context.font = font(44);
  const width = context.measureText(card.link).width + 96;
  context.fillStyle = color("mitti");
  context.beginPath();
  context.roundRect(center - width / 2, 1030, width, 96, 48);
  context.fill();
  context.fillStyle = color("ink");
  context.fillText(card.link, center, 1093);
}

function drawLogo(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: (name: string) => string) {
  context.save();
  context.translate(x, y);
  context.scale(size / 64, size / 64);
  context.lineCap = "round";
  const stroke = (path: string, name: string, width: number) => {
    context.strokeStyle = color(name);
    context.lineWidth = width;
    context.stroke(new Path2D(path));
  };
  stroke("M32 33L16 49", "mitti", 7);
  context.fillStyle = color("mitti");
  context.fill(new Path2D("M18.5 51a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M49 28a12 12 0 1 1-24 0a12 12 0 1 1 24 0"));
  stroke("M30 21L44 35", "clay", 2.5);
  stroke("M40 10A18 18 0 0 1 55 25M42 3.5A25 25 0 0 1 61 24", "marigold", 4);
  context.restore();
}
