import { defineMcp } from "@lovable.dev/mcp-js";
import listTemplates from "./tools/list-templates";
import getTemplate from "./tools/get-template";
import generatePrompts from "./tools/generate-prompts";

export default defineMcp({
  name: "manish-multilingual-creative-studio",
  title: "Manish Multilingual Creative Studio",
  version: "1.0.0",
  instructions: "Browse free public built-in image and video templates and create deterministic Flow scene prompts. Template videos are not realistic AI generation. This public server cannot access browser-saved creations, favourites, custom templates, uploaded media, chat history or paid AI services. Google Flow is a separate tool at https://labs.google/fx/tools/flow.",
  tools: [listTemplates, getTemplate, generatePrompts],
});