import { drawCover } from "@/lib/recorder";

export const FILTERS = {
  None: "none",
  Vivid: "saturate(1.5) contrast(1.1)",
  Mono: "grayscale(1)",
  Warm: "sepia(0.35) saturate(1.2)",
  Cool: "hue-rotate(15deg) saturate(1.1) brightness(1.05)",
  Soft: "contrast(0.9) brightness(1.08)",
} as const;

export type FilterName = keyof typeof FILTERS;
export type TransitionName = "None" | "Fade" | "Zoom" | "Slide";
export type MotionName = "Static" | "Zoom in" | "Zoom out" | "Pan";
export type Slide = {
  id: string;
  name: string;
  url: string;
  duration: number;
  caption: string;
  image: HTMLImageElement;
};
export type SlideStyle = {
  filter: FilterName;
  transition: TransitionName;
  motion: MotionName;
};

export const clampDuration = (value: number) =>
  Number.isFinite(value) ? Math.min(10, Math.max(1, value)) : 3;

export const totalDuration = (slides: Pick<Slide, "duration">[]) =>
  slides.reduce((sum, slide) => sum + slide.duration, 0);

export function locateSlide(durations: number[], time: number) {
  let start = 0;
  for (let index = 0; index < durations.length; index++) {
    const duration = durations[index]!;
    if (time < start + duration || index === durations.length - 1) {
      return { index, localTime: Math.max(0, Math.min(duration, time - start)), start };
    }
    start += duration;
  }
  return { index: -1, localTime: 0, start: 0 };
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const destination = index + direction;
  if (destination < 0 || destination >= items.length) return items;
  const next = [...items];
  [next[index], next[destination]] = [next[destination]!, next[index]!];
  return next;
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  caption: string,
  width: number,
  height: number,
) {
  const text = caption.trim();
  if (!text) return;
  const size = Math.round(Math.min(width, height) / 17);
  const maxWidth = width * 0.86;
  ctx.font = `700 ${size}px Manrope, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  const bottom = height - size * 1.2;
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.fillStyle = "#ffffff";
  lines.slice(-3).forEach((value, index, visible) => {
    const y = bottom - (visible.length - 1 - index) * size * 1.25;
    ctx.strokeText(value, width / 2, y, maxWidth);
    ctx.fillText(value, width / 2, y, maxWidth);
  });
}

function drawSlide(
  ctx: CanvasRenderingContext2D,
  slide: Slide,
  progress: number,
  style: SlideStyle,
  alpha: number,
  offsetX: number,
  transitionZoom: number,
) {
  const { width, height } = ctx.canvas;
  let zoom = 1;
  let pan = 0;
  if (style.motion === "Zoom in") zoom = 1 + progress * 0.12;
  if (style.motion === "Zoom out") zoom = 1.12 - progress * 0.12;
  if (style.motion === "Pan") {
    zoom = 1.12;
    pan = -0.04 + progress * 0.08;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.filter = FILTERS[style.filter];
  drawCover(
    ctx,
    slide.image,
    slide.image.naturalWidth,
    slide.image.naturalHeight,
    width,
    height,
    zoom * transitionZoom,
    pan + offsetX,
    0,
  );
  ctx.filter = "none";
  drawCaption(ctx, slide.caption, width, height);
  ctx.restore();
}

export function drawSlideshowFrame(
  ctx: CanvasRenderingContext2D,
  slides: Slide[],
  time: number,
  style: SlideStyle,
) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);
  if (!slides.length) return;

  const total = totalDuration(slides);
  const at = Math.max(0, Math.min(time, Math.max(0, total - 0.001)));
  const { index, localTime } = locateSlide(slides.map((slide) => slide.duration), at);
  const slide = slides[index]!;
  const next = slides[index + 1];
  const transitionLength = next
    ? Math.min(0.6, slide.duration / 3, next.duration / 3)
    : 0;
  const remaining = slide.duration - localTime;
  const inTransition =
    style.transition !== "None" && next && transitionLength > 0 && remaining < transitionLength;

  if (!inTransition) {
    drawSlide(ctx, slide, localTime / slide.duration, style, 1, 0, 1);
    return;
  }

  const progress = Math.max(0, Math.min(1, 1 - remaining / transitionLength));
  const nextProgress = (progress * transitionLength) / next.duration;
  if (style.transition === "Slide") {
    drawSlide(ctx, slide, localTime / slide.duration, style, 1, -progress, 1);
    drawSlide(ctx, next, nextProgress, style, 1, 1 - progress, 1);
  } else if (style.transition === "Zoom") {
    drawSlide(ctx, slide, localTime / slide.duration, style, 1, 0, 1 + progress * 0.12);
    drawSlide(ctx, next, nextProgress, style, progress, 0, 1.12 - progress * 0.12);
  } else {
    drawSlide(ctx, slide, localTime / slide.duration, style, 1, 0, 1);
    drawSlide(ctx, next, nextProgress, style, progress, 0, 1);
  }
}
