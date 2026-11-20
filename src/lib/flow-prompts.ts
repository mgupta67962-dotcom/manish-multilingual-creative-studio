export const CAMERA_MOVES = {
  Pan: "slow horizontal pan from left to right",
  Tilt: "smooth vertical tilt revealing the scene from bottom to top",
  Zoom: "gradual push-in zoom toward the subject",
  Dolly: "dolly forward on a steady track, parallax in the foreground",
  Tracking: "tracking shot following the subject at eye level",
  Static: "locked-off static shot on a tripod, no camera movement",
} as const;
export type CameraMove = keyof typeof CAMERA_MOVES;

export const LIGHTING = {
  "Golden hour": "warm golden-hour sunlight, long soft shadows",
  "Cinematic low-key": "cinematic low-key lighting, deep shadows, single motivated key light",
  "Soft daylight": "soft diffused daylight, natural skin tones",
  "Neon night": "neon night lighting, magenta and cyan reflections on wet surfaces",
  "Blue hour": "cool blue-hour ambience with gentle rim light",
} as const;
export type Lighting = keyof typeof LIGHTING;

export const STYLES = ["Cinematic film", "Photorealistic", "Anime", "Documentary", "3D animated"] as const;
export type FlowStyle = (typeof STYLES)[number];

export type FlowScene = { id: string; action: string; camera: CameraMove; lighting: Lighting; duration: number };
export type FlowSettings = { subject: string; setting: string; style: FlowStyle; aspect: "16:9" | "9:16" };

const SHOT_SIZE = ["Wide establishing shot", "Medium shot", "Close-up", "Over-the-shoulder shot", "Low-angle hero shot", "Extreme wide closing shot"];
const ROTATE: CameraMove[] = ["Dolly", "Tracking", "Zoom", "Pan", "Tilt", "Static"];

/** Splits a story into scene beats: one per sentence/line, max 8. */
export function splitStory(story: string, makeId: () => string = () => crypto.randomUUID()): FlowScene[] {
  return story
    .split(/\n+|(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((action, i) => ({ id: makeId(), action, camera: ROTATE[i % ROTATE.length]!, lighting: "Golden hour", duration: 8 }));
}

export function buildScenePrompt(scene: FlowScene, index: number, total: number, s: FlowSettings) {
  const shot = index === 0 ? SHOT_SIZE[0] : index === total - 1 && total > 2 ? SHOT_SIZE[5] : SHOT_SIZE[1 + ((index - 1) % 4)];
  const parts = [
    `${shot}, ${s.style.toLowerCase()} style, ${s.aspect} frame, ${scene.duration} seconds.`,
    s.subject.trim() && `Main character: ${s.subject.trim()} — keep the same appearance, clothing and face as in every other scene.`,
    s.setting.trim() && `Location: ${s.setting.trim()}.`,
    `Action: ${scene.action.replace(/[.!?।]+$/, "")}.`,
    `Camera: ${CAMERA_MOVES[scene.camera]}.`,
    `Lighting: ${LIGHTING[scene.lighting]}.`,
    "Rich detail, natural motion, shallow depth of field, no text or watermarks on screen.",
  ];
  return parts.filter(Boolean).join(" ");
}
