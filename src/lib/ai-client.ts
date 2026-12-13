export async function apiError(res: Response) {
  let msg = `Request failed (${res.status})`;
  try { const j = await res.json(); if (j.error) msg = j.detail ? `${j.error}: ${j.detail}` : j.error; } catch {}
  return new Error(msg);
}
export async function generateImage(prompt: string, size: string): Promise<string> {
  const res = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, size }) });
  if (!res.ok) throw await apiError(res);
  return (await res.json()).b64;
}
export async function editImage(file: Blob, prompt: string, transparent = false): Promise<string> {
  const fd = new FormData();
  fd.set("image", file, "input.png");
  fd.set("prompt", prompt);
  if (transparent) fd.set("transparent", "1");
  const res = await fetch("/api/image-edit", { method: "POST", body: fd });
  if (!res.ok) throw await apiError(res);
  return (await res.json()).b64;
}
