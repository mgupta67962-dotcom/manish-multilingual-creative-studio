import { describe, expect, it } from "vitest";
import { generatePublicPrompts, getPublicTemplate, listPublicTemplates } from "../lib/mcp/catalogue";

describe("public studio MCP scope", () => {
  it("exposes only the 14 built-in image and 12 built-in video templates", () => {
    expect(listPublicTemplates("image")).toHaveLength(14);
    expect(listPublicTemplates("video")).toHaveLength(12);
    expect(() => getPublicTemplate("custom-private-design")).toThrow("Unknown built-in");
  });
  it("never returns media or browser library data", () => {
    const template = getPublicTemplate("video-0");
    expect(template).not.toHaveProperty("music");
    expect(template.scenes[0]).not.toHaveProperty("image");
    expect(template).not.toHaveProperty("favourites");
  });
  it("uses the studio's prompt generator with supplied character and framing", () => {
    const scenes = generatePublicPrompts("A child finds a kite. She climbs a hill.", { subject: "Child in a red coat", setting: "Village", style: "Cinematic film", aspect: "9:16" });
    expect(scenes).toHaveLength(2);
    expect(scenes[0]?.prompt).toContain("Child in a red coat");
    expect(scenes[1]?.prompt).toContain("9:16 frame");
    expect(scenes[1]?.prompt).toContain("tracking shot");
  });
});