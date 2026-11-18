import { drawCover } from "@/lib/recorder";
import { locateSlide } from "@/lib/slideshow";

export const TEXT_VIDEO_TEMPLATES = {
  "Emotional story": {
    short: "Emotional",
    description: "Warm light, quiet moments and heartfelt captions",
    opening: "A moment to remember",
    middle: "Where feelings find a voice",
    turning: "Held close to the heart",
    closing: "Some moments stay forever",
    fallback: ["Every journey begins with a feeling.", "The smallest moments can mean the most.", "Memories keep us connected."],
    colors: ["#190f2d", "#71354d", "#e99b72"],
  },
  Devotional: {
    short: "Devotional",
    description: "Golden light, sacred geometry and peaceful motion",
    opening: "A moment of devotion",
    middle: "With faith and gratitude",
    turning: "Let your heart be still",
    closing: "Peace • Faith • Blessings",
    fallback: ["In stillness, we find strength.", "Gratitude lights the path ahead.", "May this moment bring peace."],
    colors: ["#100d29", "#47204e", "#d99a36"],
  },
  Motivational: {
    short: "Motivational",
    description: "Bold words, rising horizons and energetic motion",
    opening: "Your story starts now",
    middle: "One step changes everything",
    turning: "Keep moving forward",
    closing: "Begin today. Believe always.",
    fallback: ["Progress begins with one decision.", "Discipline turns intention into action.", "Your next step can change the story."],
    colors: ["#080f27", "#173e70", "#7b4fd0"],
  },
  "YouTube Shorts": {
    short: "Shorts",
    description: "Punchy titles, vivid graphics and vertical energy",
    opening: "Watch this",
    middle: "Here is the big idea",
    turning: "This changes everything",
    closing: "Follow for the next story",
    fallback: ["A simple idea worth sharing.", "Small details make a big difference.", "Save this thought for later."],
    colors: ["#100b2d", "#45208a", "#087e9d"],
  },
} as const;

export type TextVideoTemplate = keyof typeof TEXT_VIDEO_TEMPLATES;
export type TextVideoTransition = "Fade" | "Zoom" | "Slide";
export type TextScene = {
  id: string;
  title: string;
  text: string;
  duration: number;
  image: HTMLImageElement | null;
  imageUrl: string | null;
  imageName: string;
};
export type TextVideoStyle = {
  template: TextVideoTemplate;
  transition: TextVideoTransition;
};

export const clampSceneDuration = (value: number) =>
  Number.isFinite(value) ? Math.min(8, Math.max(2, value)) : 4;

export const storyboardDuration = (scenes: Pick<TextScene, "duration">[]) =>
  scenes.reduce((sum, scene) => sum + scene.duration, 0);

const emptyScene = (title: string, text: string, id: string): TextScene => ({
  id,
  title,
  text,
  duration: 4,
  image: null,
  imageUrl: null,
  imageName: "",
});

export function createStoryboard(
  prompt: string,
  template: TextVideoTemplate,
  makeId: () => string = () => crypto.randomUUID(),
) {
  const cleanPrompt = prompt.trim().replace(/\s+/g, " ");
  if (!cleanPrompt) return [];
  const theme = TEXT_VIDEO_TEMPLATES[template];
  const parts = cleanPrompt
    .split(/\n+|(?<=[.!?।])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return [
    emptyScene(theme.opening, parts[0] ?? cleanPrompt, makeId()),
    emptyScene(theme.middle, parts[1] ?? theme.fallback[0], makeId()),
    emptyScene(theme.turning, parts[2] ?? theme.fallback[1], makeId()),
    emptyScene(theme.closing, parts[3] ?? theme.fallback[2], makeId()),
  ];
}

export function createEmptyScene(makeId: () => string = () => crypto.randomUUID()): TextScene {
  return emptyScene("New scene", "Write your message for this scene.", makeId());
}

const easeOut = (value: number) => 1 - (1 - value) ** 3;

function wrapText(ctx: CanvasRenderingContext2D, value: string, maxWidth: number, maxLines: number) {
  const paragraphs = value.trim().split(/\n+/);
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  if (lines.length <= maxLines) return lines;
  const visible = lines.slice(0, maxLines);
  visible[maxLines - 1] = `${visible[maxLines - 1]!.replace(/[.,;:!?]?$/, "")}…`;
  return visible;
}

function drawDiya(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, progress: number) {
  const glow = ctx.createRadialGradient(x, y - size * 0.4, 0, x, y - size * 0.4, size * 2.2);
  glow.addColorStop(0, "rgba(255,202,91,0.34)");
  glow.addColorStop(1, "rgba(255,174,55,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - size * 2.2, y - size * 2.6, size * 4.4, size * 4.4);
  ctx.fillStyle = "#b85c25";
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.3, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#ffd26d";
  ctx.beginPath();
  ctx.moveTo(x, y - size * (1.15 + Math.sin(progress * Math.PI * 4) * 0.08));
  ctx.quadraticCurveTo(x + size * 0.48, y - size * 0.45, x, y - size * 0.12);
  ctx.quadraticCurveTo(x - size * 0.42, y - size * 0.48, x, y - size * (1.15 + Math.sin(progress * Math.PI * 4) * 0.08));
  ctx.fill();
}

function drawLandscape(ctx: CanvasRenderingContext2D, template: TextVideoTemplate, progress: number) {
  const { width, height } = ctx.canvas;
  if (template === "Devotional") {
    ctx.strokeStyle = "rgba(255,211,120,0.22)";
    ctx.lineWidth = Math.max(2, width / 500);
    for (let ring = 1; ring <= 4; ring += 1) {
      ctx.beginPath();
      ctx.arc(width / 2, height * 0.32, Math.min(width, height) * (0.1 + ring * 0.065), 0, Math.PI * 2);
      ctx.stroke();
    }
    drawDiya(ctx, width / 2, height * 0.82, Math.min(width, height) * 0.07, progress);
    return;
  }

  const sunX = width * (template === "Emotional story" ? 0.72 : 0.5);
  const sunY = height * (0.34 - progress * 0.025);
  const radius = Math.min(width, height) * 0.105;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, radius * 2.8);
  glow.addColorStop(0, template === "Motivational" ? "rgba(141,188,255,0.55)" : "rgba(255,205,151,0.52)");
  glow.addColorStop(1, "rgba(255,190,120,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - radius * 3, sunY - radius * 3, radius * 6, radius * 6);
  ctx.fillStyle = template === "Motivational" ? "rgba(187,215,255,0.72)" : "rgba(255,218,173,0.76)";
  ctx.beginPath();
  ctx.arc(sunX, sunY, radius, 0, Math.PI * 2);
  ctx.fill();

  for (let layer = 0; layer < 3; layer += 1) {
    const baseline = height * (0.69 + layer * 0.1);
    ctx.fillStyle = `rgba(8,8,25,${0.38 + layer * 0.19})`;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, baseline);
    for (let point = 0; point <= 6; point += 1) {
      const x = (point / 6) * width;
      const peak = Math.sin(point * 2.1 + layer) * height * 0.08;
      ctx.lineTo(x, baseline - Math.abs(peak) - (point % 2) * height * 0.045);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  scene: TextScene,
  template: TextVideoTemplate,
  progress: number,
) {
  const { width, height } = ctx.canvas;
  const theme = TEXT_VIDEO_TEMPLATES[template];
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, theme.colors[0]);
  gradient.addColorStop(0.55, theme.colors[1]);
  gradient.addColorStop(1, theme.colors[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  if (scene.image) {
    drawCover(
      ctx,
      scene.image,
      scene.image.naturalWidth,
      scene.image.naturalHeight,
      width,
      height,
      1.04 + progress * 0.1,
      (progress - 0.5) * 0.035,
      0,
    );
    ctx.fillStyle = "rgba(6,5,18,0.5)";
    ctx.fillRect(0, 0, width, height);
  } else if (template === "YouTube Shorts") {
    ctx.lineWidth = Math.max(3, width / 180);
    for (let index = 0; index < 5; index += 1) {
      ctx.strokeStyle = `rgba(116,232,255,${0.09 + index * 0.025})`;
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.25, Math.min(width, height) * (0.09 + index * 0.085) + progress * 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(width * 0.08, height * 0.75);
    ctx.rotate(-0.18);
    for (let index = 0; index < 4; index += 1) {
      ctx.fillStyle = `rgba(189,132,255,${0.12 + index * 0.05})`;
      ctx.fillRect(index * width * 0.09, 0, width * 0.045, height * (0.12 + index * 0.035));
    }
    ctx.restore();
  } else {
    drawLandscape(ctx, template, progress);
  }

  const shade = ctx.createLinearGradient(0, height * 0.18, 0, height);
  shade.addColorStop(0, "rgba(4,3,15,0.04)");
  shade.addColorStop(0.5, "rgba(4,3,15,0.2)");
  shade.addColorStop(1, "rgba(4,3,15,0.88)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255,255,255,0.24)";
  for (let index = 0; index < 16; index += 1) {
    const x = ((index * 0.618 + progress * 0.025) % 1) * width;
    const y = ((index * 0.371 + 0.08 - progress * 0.04 + 1) % 1) * height;
    const size = 1 + (index % 3);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSceneText(
  ctx: CanvasRenderingContext2D,
  scene: TextScene,
  sceneIndex: number,
  sceneCount: number,
  template: TextVideoTemplate,
  progress: number,
  alpha: number,
) {
  const { width, height } = ctx.canvas;
  const unit = Math.min(width, height);
  const intro = easeOut(Math.min(1, progress * 4));
  const maxWidth = width * 0.84;
  ctx.save();
  ctx.globalAlpha = alpha * intro;
  ctx.translate(0, (1 - intro) * unit * 0.055);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const labelSize = Math.max(12, Math.round(unit / 42));
  ctx.font = `700 ${labelSize}px Manrope, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  const label = `${TEXT_VIDEO_TEMPLATES[template].short.toUpperCase()}  •  ${sceneIndex + 1} / ${sceneCount}`;
  ctx.fillText(label, width / 2, height * 0.12, maxWidth);

  const titleSize = Math.round(unit / (template === "YouTube Shorts" ? 8.5 : 10));
  ctx.font = `800 ${titleSize}px Sora, Manrope, sans-serif`;
  const titleLines = wrapText(ctx, scene.title || "Untitled scene", maxWidth, 3);
  const titleY = height * (template === "YouTube Shorts" ? 0.4 : 0.43);
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = unit * 0.025;
  ctx.fillStyle = "#ffffff";
  titleLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, titleY + (index - (titleLines.length - 1) / 2) * titleSize * 1.12, maxWidth);
  });
  ctx.shadowBlur = 0;

  const bodySize = Math.round(unit / 25);
  ctx.font = `500 ${bodySize}px Manrope, sans-serif`;
  const bodyLines = wrapText(ctx, scene.text, maxWidth * 0.92, 4);
  const bodyY = titleY + titleLines.length * titleSize * 0.62 + unit * 0.095;
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  bodyLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, bodyY + index * bodySize * 1.42, maxWidth * 0.92);
  });

  const lineWidth = width * 0.18 * Math.min(1, progress * 2.5);
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.fillRect((width - lineWidth) / 2, bodyY + bodyLines.length * bodySize * 1.42 + unit * 0.025, lineWidth, Math.max(2, unit / 280));
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `600 ${Math.max(10, Math.round(unit / 52))}px Manrope, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.56)";
  ctx.fillText("MANISH AI  •  TEMPLATE VIDEO", width * 0.06, height * 0.94);
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fillRect(width * 0.06, height * 0.965, width * 0.88, Math.max(2, unit / 360));
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillRect(width * 0.06, height * 0.965, width * 0.88 * progress, Math.max(2, unit / 360));
  ctx.restore();
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: TextScene,
  sceneIndex: number,
  sceneCount: number,
  style: TextVideoStyle,
  progress: number,
  alpha = 1,
  offsetX = 0,
  scale = 1,
) {
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(width / 2 + offsetX * width, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-width / 2, -height / 2);
  drawBackground(ctx, scene, style.template, progress);
  drawSceneText(ctx, scene, sceneIndex, sceneCount, style.template, progress, 1);
  ctx.restore();
}

export function drawTextVideoFrame(
  ctx: CanvasRenderingContext2D,
  scenes: TextScene[],
  time: number,
  style: TextVideoStyle,
) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = "#080612";
  ctx.fillRect(0, 0, width, height);
  if (!scenes.length) return;

  const total = storyboardDuration(scenes);
  const at = Math.max(0, Math.min(time, Math.max(0, total - 0.001)));
  const { index, localTime } = locateSlide(scenes.map((scene) => scene.duration), at);
  const scene = scenes[index]!;
  const next = scenes[index + 1];
  const progress = Math.max(0, Math.min(1, localTime / scene.duration));
  const transitionLength = next ? Math.min(0.65, scene.duration / 3, next.duration / 3) : 0;
  const remaining = scene.duration - localTime;
  if (!next || style.transition === "Fade" && remaining >= transitionLength || style.transition === "Slide" && remaining >= transitionLength || style.transition === "Zoom" && remaining >= transitionLength) {
    drawScene(ctx, scene, index, scenes.length, style, progress);
    return;
  }

  const blend = Math.max(0, Math.min(1, 1 - remaining / transitionLength));
  const nextProgress = (blend * transitionLength) / next.duration;
  if (style.transition === "Slide") {
    drawScene(ctx, scene, index, scenes.length, style, progress, 1, -blend, 1);
    drawScene(ctx, next, index + 1, scenes.length, style, nextProgress, 1, 1 - blend, 1);
  } else if (style.transition === "Zoom") {
    drawScene(ctx, scene, index, scenes.length, style, progress, 1, 0, 1 + blend * 0.08);
    drawScene(ctx, next, index + 1, scenes.length, style, nextProgress, blend, 0, 1.08 - blend * 0.08);
  } else {
    drawScene(ctx, scene, index, scenes.length, style, progress);
    drawScene(ctx, next, index + 1, scenes.length, style, nextProgress, blend);
  }
}
