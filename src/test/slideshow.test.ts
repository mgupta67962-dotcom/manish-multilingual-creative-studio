import { describe, expect, it } from "vitest";
import { clampDuration, locateSlide, moveItem, totalDuration } from "@/lib/slideshow";

describe("Free Video Maker timeline", () => {
  it("adds each image's chosen duration to the final video length", () => {
    expect(totalDuration([{ duration: 1 }, { duration: 2.5 }, { duration: 4 }])).toBe(7.5);
  });

  it("keeps each image duration between 1 and 10 seconds", () => {
    expect(clampDuration(0)).toBe(1);
    expect(clampDuration(10)).toBe(10);
    expect(clampDuration(15)).toBe(10);
  });

  it("starts the next image exactly at the previous image's end", () => {
    expect(locateSlide([2, 3], 2)).toEqual({ index: 1, localTime: 0, start: 2 });
  });

  it("moves an image to either position without losing clips", () => {
    expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  });
});

import { createStoryboard, clampSceneDuration } from "@/lib/text-video";
describe("Text-to-Video Maker storyboard", () => {
  it("turns each prompt sentence into one of four scenes", () => {
    let n = 0;
    const s = createStoryboard("One. Two. Three. Four.", "Motivational", () => String(n++));
    expect(s.map((x) => x.text)).toEqual(["One.", "Two.", "Three.", "Four."]);
  });
  it("keeps scene duration between 2 and 8 seconds", () => {
    expect(clampSceneDuration(1)).toBe(2);
    expect(clampSceneDuration(9)).toBe(8);
  });
});
