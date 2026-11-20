import { describe, expect, it } from "vitest";
import { buildScenePrompt, splitStory } from "@/lib/flow-prompts";
describe("Flow prompts", () => {
  it("makes one scene per sentence, at most 8", () => {
    expect(splitStory("A. B. C.").length).toBe(3);
    expect(splitStory(Array(12).fill("Go.").join(" ")).length).toBe(8);
  });
  it("includes the chosen camera direction and character", () => {
    const [s] = splitStory("He runs.");
    const p = buildScenePrompt({ ...s!, camera: "Tracking" }, 0, 1, { subject: "boy in red", setting: "", style: "Anime", aspect: "16:9" });
    expect(p).toContain("tracking shot");
    expect(p).toContain("boy in red");
  });
});
