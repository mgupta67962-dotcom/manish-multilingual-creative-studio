export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
// Shrinks big uploads so AI requests stay fast; returns PNG blob.
export async function prepareUpload(file: Blob, max = 1536): Promise<Blob> {
  const img = await loadImage(URL.createObjectURL(file));
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob((b) => r(b!), "image/png"));
}
// High-quality 2x upscale with a light sharpen, done in the browser.
export async function upscale2x(blob: Blob): Promise<Blob> {
  const img = await loadImage(URL.createObjectURL(blob));
  const c = document.createElement("canvas");
  c.width = img.width * 2; c.height = img.height * 2;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.filter = "contrast(1.03) saturate(1.03)";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob((b) => r(b!), "image/png"));
}
