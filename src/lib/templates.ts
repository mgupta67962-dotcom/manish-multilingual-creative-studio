export type TemplateKind = "image" | "video";
export type Animation = "None" | "Rise" | "Zoom";
export type Transition = "None" | "Fade" | "Zoom" | "Slide";
export type TemplateScene = { id: string; title: string; text: string; duration: number; image: string };
export type TemplateDesign = {
  id: string; name: string; category: string; kind: TemplateKind; width: number; height: number;
  palette: string; motif: string; font: string; background: string; foreground: string; accent: string;
  transition: Transition; animation: Animation; scenes: TemplateScene[]; music: Blob | null; musicName: string;
};
export const IMAGE_CATEGORIES = ["Instagram Posts", "Instagram Stories", "YouTube Thumbnails", "YouTube Channel Banners", "Birthday Posters", "Festival Posters", "Devotional Posters", "Gaming Posters", "Motivational Quotes", "Business Advertisements", "Cinematic Posters", "Profile Pictures", "Invitation Cards", "Educational Posters"];
export const VIDEO_CATEGORIES = ["Instagram Reels", "YouTube Shorts", "Birthday Videos", "Festival Videos", "Devotional Videos", "Gaming Edits", "Cinematic Videos", "Sad / Emotional Videos", "Travel Videos", "Photo Slideshow", "Business Promotion", "Motivational Videos"];
export const FONTS = ["Sora", "Manrope", "Georgia", "Arial", "Courier New"];
const imageContent = [
  ["The everyday edit", "MAKE IT\nMEMORABLE", "Little moments. A life well lived.", "mint", "leaf"],
  ["Story spotlight", "YOUR NEXT\nCHAPTER", "A moment worth sharing", "rose", "sun"],
  ["Big idea", "THIS CHANGES\nEVERYTHING", "The story behind the breakthrough", "lime", "bolt"],
  ["Channel signature", "CREATE. EXPLORE. REPEAT.", "New stories every week", "cyan", "mountain"],
  ["Birthday wish", "HAPPY\nBIRTHDAY", "Wishing you a year full of joy", "rose", "cake"],
  ["Festival of light", "LET THERE\nBE LIGHT", "Joy, togetherness and new beginnings", "gold", "lamp"],
  ["Sacred stillness", "FAITH &\nGRATITUDE", "Peace begins within", "gold", "lotus"],
  ["Game night", "LEVEL\nUP", "Join the squad. Own the game.", "lime", "bolt"],
  ["Daily reminder", "KEEP\nGOING", "Every small step is a step forward", "mint", "mountain"],
  ["Brand spotlight", "SOMETHING\nEXTRAORDINARY", "Made for you. Available now.", "cyan", "leaf"],
  ["Feature presentation", "BEYOND\nTHE HORIZON", "A story of courage and discovery", "rose", "mountain"],
  ["Personal signature", "BE\nYOURSELF", "Uniquely you", "mint", "sun"],
  ["You're invited", "LET'S\nCELEBRATE", "Saturday • 6 PM • Your special place", "rose", "leaf"],
  ["Learn something", "IDEAS\nTHAT MATTER", "Discover • Understand • Grow", "cyan", "book"],
];
const videoContent = [
  ["Everyday reel", "A little inspiration", "Small moments make a beautiful story.", "mint", "leaf"],
  ["Quick take", "Here's the big idea", "One thought. A whole new perspective.", "lime", "bolt"],
  ["Birthday memories", "Today is your day", "A celebration of you and all your beautiful moments.", "rose", "cake"],
  ["Festival wishes", "A season of joy", "Light up your world with love and togetherness.", "gold", "lamp"],
  ["Moments of faith", "Find your peace", "In gratitude and stillness, we find strength.", "gold", "lotus"],
  ["Victory montage", "Ready. Set. Play.", "Bring your best. This is your moment.", "lime", "bolt"],
  ["Cinematic journey", "Beyond the horizon", "Every journey begins with a single step.", "cyan", "mountain"],
  ["Quiet memories", "Some moments stay", "The heart remembers what time cannot erase.", "rose", "sun"],
  ["Travel diary", "The world is waiting", "New places. New stories. Unforgettable memories.", "mint", "mountain"],
  ["Our favourite moments", "Life in pictures", "A collection of the moments we cherish.", "cyan", "sun"],
  ["Brand in motion", "Meet your new favourite", "Thoughtfully made. Ready for your everyday.", "cyan", "leaf"],
  ["Your next chapter", "Believe. Begin. Become.", "Your next step can change your story.", "lime", "mountain"],
];
function makeDesign(kind: TemplateKind, category: string, i: number, content: string[]): TemplateDesign {
  const [name = category, title = category, text = "Your message", palette = "mint", motif = "sun"] = content;
  const width = kind === "video" ? 720 : i === 2 ? 1280 : i === 3 ? 2560 : 1080;
  const height = kind === "video" ? (i === 6 || i === 9 ? 720 : 1280) : i === 1 ? 1920 : i === 2 ? 720 : i === 3 ? 1440 : 1080;
  return { id: `${kind}-${i}`, name, category, kind, width: kind === "video" && height === 720 ? 1280 : width, height,
    palette, motif, font: "Sora", background: "", foreground: "", accent: "", transition: "Fade", animation: "Rise",
    scenes: [{ id: "opening", title, text, duration: 3, image: "" }, ...(kind === "video" ? [{ id: "closing", title: "MAKE IT YOURS", text: "Your story. Your moment.", duration: 3, image: "" }] : [])], music: null, musicName: "" };
}
export const BUILTIN_TEMPLATES: TemplateDesign[] = [
  ...IMAGE_CATEGORIES.map((category, i) => makeDesign("image", category, i, imageContent[i] ?? [])),
  ...VIDEO_CATEGORIES.map((category, i) => makeDesign("video", category, i, videoContent[i] ?? [])),
];
export const dimensions = (value: number) => Number.isFinite(value) ? Math.round(Math.min(4096, Math.max(64, value))) : 1080;
export const sceneDuration = (value: number) => Number.isFinite(value) ? Math.min(60, Math.max(0.5, value)) : 3;
export const designDuration = (design: TemplateDesign) => design.scenes.reduce((sum, scene) => sum + scene.duration, 0);
export function filterTemplates(items: TemplateDesign[], kind: TemplateKind, search: string, category: string, view: string, favourites: string[], recent: string[]) {
  const results = items.filter((item) => item.kind === kind && (category === "All" || item.category === category) && `${item.name} ${item.category} ${item.scenes.map(s => s.title).join(" ")}`.toLowerCase().includes(search.toLowerCase()) && (view !== "Favourites" || favourites.includes(item.id)) && (view !== "Recently used" || recent.includes(item.id)) && (view !== "My templates" || item.id.startsWith("custom-")));
  return view === "Recently used" ? results.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id)) : results;
}
export const rememberTemplate = (ids: string[], id: string) => [id, ...ids.filter(value => value !== id)];
export function customDesign(kind: TemplateKind): TemplateDesign {
  const base = BUILTIN_TEMPLATES.find(item => item.kind === kind);
  if (!base) throw new Error("No editor available");
  return { ...base, id: `custom-${crypto.randomUUID()}`, name: "Untitled design", category: "Custom", scenes: [{ id: crypto.randomUUID(), title: "YOUR STORY", text: "Create something original.", duration: 3, image: "" }] };
}