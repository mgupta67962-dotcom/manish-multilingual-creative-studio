import { BUILTIN_TEMPLATES, filterTemplates } from "../templates";
import { buildScenePrompt, splitStory, type FlowSettings } from "../flow-prompts";

export function listPublicTemplates(kind: "image" | "video", search = "", category = "All") {
  return filterTemplates(BUILTIN_TEMPLATES, kind, search, category, "All templates", [], []).map(template => ({
    id: template.id, name: template.name, category: template.category, kind: template.kind,
    width: template.width, height: template.height,
  }));
}

export function getPublicTemplate(id: string) {
  const template = BUILTIN_TEMPLATES.find(item => item.id === id);
  if (!template) throw new Error("Unknown built-in template ID.");
  return {
    id: template.id, name: template.name, category: template.category, kind: template.kind,
    width: template.width, height: template.height, font: template.font,
    palette: template.palette, animation: template.animation, transition: template.transition,
    scenes: template.scenes.map(scene => ({ title: scene.title, text: scene.text, duration: scene.duration })),
  };
}

export function generatePublicPrompts(story: string, settings: FlowSettings) {
  const scenes = splitStory(story, () => "scene");
  if (!scenes.length) throw new Error("Write a story containing at least one scene.");
  return scenes.map((scene, index) => ({ scene: index + 1, prompt: buildScenePrompt(scene, index, scenes.length, settings) }));
}