import { drawCover, startRecording } from "./recorder";
import { designDuration, type TemplateDesign, type TemplateScene } from "./templates";
export type ArtColours = { background: string; foreground: string; accent: string };
export function artColours(design: TemplateDesign): ArtColours {
  const css = getComputedStyle(document.documentElement);
  return { background: design.background || css.getPropertyValue("--art-ink").trim(), foreground: design.foreground || css.getPropertyValue("--art-paper").trim(), accent: design.accent || css.getPropertyValue(`--art-${design.palette}`).trim() };
}
export async function loadDesignImages(design: TemplateDesign) {
  const images = new Map<string, HTMLImageElement>();
  await Promise.all(design.scenes.map(async scene => {
    if (!scene.image) return;
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("An uploaded image could not be read.")); image.src = scene.image; });
    images.set(scene.id, image);
  }));
  return images;
}
function motif(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = size / 30;
  if (name === "mountain") {
    ctx.beginPath(); ctx.moveTo(-size, size / 2); ctx.lineTo(-size / 4, -size / 2); ctx.lineTo(size / 5, 0); ctx.lineTo(size / 2, -size / 3); ctx.lineTo(size, size / 2); ctx.closePath(); ctx.stroke();
  } else if (name === "bolt") {
    ctx.beginPath(); ctx.moveTo(size / 3, -size); ctx.lineTo(-size / 2, size / 6); ctx.lineTo(0, size / 6); ctx.lineTo(-size / 3, size); ctx.lineTo(size / 2, -size / 6); ctx.lineTo(0, -size / 6); ctx.closePath(); ctx.fill();
  } else if (name === "cake") {
    ctx.strokeRect(-size * .7, 0, size * 1.4, size * .7);
    for (let i = -1; i <= 1; i++) { ctx.fillRect(i * size * .4 - size * .025, -size * .4, size * .05, size * .4); ctx.beginPath(); ctx.ellipse(i * size * .4, -size * .6, size * .06, size * .12, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (name === "leaf" || name === "lotus") {
    for (let i = -2; i <= 2; i++) { ctx.save(); ctx.rotate(i * .38); ctx.beginPath(); ctx.ellipse(0, -size * .3, size * .22, size * .7, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  } else if (name === "lamp") {
    ctx.beginPath(); ctx.ellipse(0, size * .25, size * .65, size * .28, 0, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -size * .7); ctx.quadraticCurveTo(size * .6, 0, 0, size * .1); ctx.quadraticCurveTo(-size * .5, 0, 0, -size * .7); ctx.fill();
  } else if (name === "book") {
    ctx.strokeRect(-size * .75, -size * .5, size * 1.5, size); ctx.beginPath(); ctx.moveTo(0, -size * .5); ctx.lineTo(0, size * .5); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, size * .5, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(size * .65, 0); ctx.lineTo(size * .85, 0); ctx.stroke(); }
  }
  ctx.restore();
}
function lines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) { result.push(line); line = word; } else line = next;
    }
    result.push(line);
  }
  return result;
}
function textBlock(ctx: CanvasRenderingContext2D, value: string, font: string, size: number, x: number, y: number, maxWidth: number, maxHeight: number, weight: number) {
  let fitted = size;
  let wrapped: string[] = [];
  do {
    ctx.font = `${weight} ${fitted}px ${font}`;
    wrapped = lines(ctx, value, maxWidth);
    if (wrapped.length * fitted * 1.15 <= maxHeight && wrapped.every(line => ctx.measureText(line).width <= maxWidth)) break;
    fitted *= .9;
  } while (fitted > 4);
  wrapped.forEach((line, i) => ctx.fillText(line, x, y + i * fitted * 1.15, maxWidth));
}
function drawScene(ctx: CanvasRenderingContext2D, design: TemplateDesign, scene: TemplateScene, progress: number, images: Map<string, HTMLImageElement>, colours: ArtColours) {
  const { width: w, height: h } = ctx.canvas; const u = Math.min(w, h);
  ctx.fillStyle = colours.background; ctx.fillRect(0, 0, w, h);
  const image = images.get(scene.id);
  if (image) { ctx.save(); ctx.globalAlpha = .45; drawCover(ctx, image, image.naturalWidth, image.naturalHeight, w, h, design.animation === "Zoom" ? 1 + progress * .12 : 1); ctx.restore(); }
  ctx.strokeStyle = colours.accent; ctx.fillStyle = colours.accent;
  ctx.save(); ctx.globalAlpha = .24; ctx.lineWidth = Math.max(1, u / 200);
  ctx.strokeRect(w * .035, h * .035, w * .93, h * .93);
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(w * (.6 + i * .07), 0); ctx.lineTo(w, h * (.35 + i * .08)); ctx.stroke(); }
  ctx.restore();
  motif(ctx, design.motif, w * .78, h * .24, u * .13);
  ctx.fillRect(w * .09, h * .12, u * .1, u * .008);
  ctx.save();
  if (design.kind === "video" && design.animation !== "None") {
    const intro = Math.min(1, .25 + progress * 5);
    ctx.globalAlpha = intro;
    if (design.animation === "Rise") ctx.translate(0, (1 - intro) * u * .08);
  }
  ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.fillStyle = colours.foreground;
  textBlock(ctx, scene.title, design.font, u * .115, w * .09, h * .38, w * .82, h * .32, 800);
  ctx.fillStyle = colours.accent;
  textBlock(ctx, scene.text, design.font, u * .032, w * .09, h * .76, w * .8, h * .16, 500);
  ctx.restore();
}
export function renderTemplate(ctx: CanvasRenderingContext2D, design: TemplateDesign, time: number, images: Map<string, HTMLImageElement>, colours: ArtColours) {
  const total = designDuration(design); const at = Math.max(0, Math.min(time, total - .001));
  let start = 0;
  let index = design.scenes.length - 1;
  for (let i = 0; i < design.scenes.length; i++) { const scene = design.scenes[i]; if (!scene) continue; if (at < start + scene.duration) { index = i; break; } start += scene.duration; }
  const scene = design.scenes[index]; if (!scene) return;
  const progress = Math.max(0, Math.min(1, (at - start) / scene.duration));
  drawScene(ctx, design, scene, progress, images, colours);
  const next = design.scenes[index + 1]; const remaining = scene.duration - (at - start); const span = Math.min(.5, scene.duration / 3);
  if (next && remaining < span && design.kind === "video" && design.transition !== "None") {
    const blend = 1 - remaining / span;
    ctx.save();
    if (design.transition === "Slide") ctx.translate(ctx.canvas.width * (1 - blend), 0);
    else { ctx.globalAlpha = blend; if (design.transition === "Zoom") { ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2); ctx.scale(1.1 - blend * .1, 1.1 - blend * .1); ctx.translate(-ctx.canvas.width / 2, -ctx.canvas.height / 2); } }
    drawScene(ctx, design, next, blend * span / next.duration, images, colours); ctx.restore();
  }
}
export const canvasBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Image export failed.")), "image/png"));
export async function recordTemplate(design: TemplateDesign, colours: ArtColours, onProgress: (value: number) => void, signal: AbortSignal) {
  const canvas = document.createElement("canvas"); canvas.width = design.width; canvas.height = design.height;
  if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") throw new Error("Video export is unsupported in this browser. Try current Chrome or Edge.");
  const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Could not open the video canvas.");
  const images = await loadDesignImages(design); const duration = designDuration(design);
  let stream: MediaStream | null = null; let ac: AudioContext | null = null; let audio: HTMLAudioElement | null = null; let musicUrl = ""; let finish: (() => Promise<Blob>) | null = null;
  try {
    renderTemplate(ctx, design, 0, images, colours); stream = canvas.captureStream(30);
    if (design.music) {
      musicUrl = URL.createObjectURL(design.music); audio = new Audio(); const element = audio;
      await new Promise<void>((resolve, reject) => { element.oncanplay = () => resolve(); element.onerror = () => reject(new Error("The music file could not be read.")); element.src = musicUrl; element.load(); });
      ac = new AudioContext(); await ac.resume(); const destination = ac.createMediaStreamDestination(); ac.createMediaElementSource(audio).connect(destination);
      for (const track of destination.stream.getAudioTracks()) stream.addTrack(track);
    }
    finish = startRecording(stream); if (audio) await audio.play(); const started = performance.now();
    await new Promise<void>((resolve, reject) => {
      const tick = (now: number) => {
        if (signal.aborted) { reject(new Error("Export cancelled.")); return; }
        const t = Math.min(duration, (now - started) / 1000); renderTemplate(ctx, design, t, images, colours); onProgress(t / duration * 99);
        if (t >= duration) resolve(); else requestAnimationFrame(tick);
      }; requestAnimationFrame(tick);
    });
    const blob = await finish(); finish = null; if (!blob.size) throw new Error("The browser produced an empty video."); onProgress(100); return blob;
  } finally {
    if (finish) await finish().catch(() => undefined);
    audio?.pause(); stream?.getTracks().forEach(track => track.stop()); if (ac) await ac.close().catch(() => undefined); if (musicUrl) URL.revokeObjectURL(musicUrl);
  }
}