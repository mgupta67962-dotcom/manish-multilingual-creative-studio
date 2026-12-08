import { describe, expect, it } from "vitest";
import { BUILTIN_TEMPLATES, customDesign, designDuration, dimensions, filterTemplates, IMAGE_CATEGORIES, rememberTemplate, VIDEO_CATEGORIES } from "@/lib/templates";
import { emptyLibrary, saveCustom } from "@/lib/template-storage";
describe("Templates Studio", () => {
  it("provides all 14 requested image and post categories", () => {
    expect(BUILTIN_TEMPLATES.filter(item => item.kind === "image").map(item => item.category)).toEqual(["Instagram Posts", "Instagram Stories", "YouTube Thumbnails", "YouTube Channel Banners", "Birthday Posters", "Festival Posters", "Devotional Posters", "Gaming Posters", "Motivational Quotes", "Business Advertisements", "Cinematic Posters", "Profile Pictures", "Invitation Cards", "Educational Posters"]);
    expect(IMAGE_CATEGORIES.length).toBe(14);
  });
  it("provides all 12 requested video categories", () => {
    expect(BUILTIN_TEMPLATES.filter(item => item.kind === "video").map(item => item.category)).toEqual(["Instagram Reels", "YouTube Shorts", "Birthday Videos", "Festival Videos", "Devotional Videos", "Gaming Edits", "Cinematic Videos", "Sad / Emotional Videos", "Travel Videos", "Photo Slideshow", "Business Promotion", "Motivational Videos"]);
    expect(VIDEO_CATEGORIES.length).toBe(12);
  });
  it("searches and filters the correct editor type", () => {
    expect(filterTemplates(BUILTIN_TEMPLATES, "image", "birthday", "Birthday Posters", "All templates", [], []).map(item => item.id)).toEqual(["image-4"]);
  });
  it("only returns favourites when requested", () => {
    expect(filterTemplates(BUILTIN_TEMPLATES, "video", "", "All", "Favourites", ["video-2"], []).map(item => item.id)).toEqual(["video-2"]);
  });
  it("keeps recent templates unique in newest-first order", () => {
    expect(rememberTemplate(["image-2", "image-4", "image-0"], "image-4")).toEqual(["image-4", "image-2", "image-0"]);
  });
  it("does not impose a daily use limit on reopening templates", () => {
    let recent: string[] = []; for (let i = 0; i < 1000; i++) recent = rememberTemplate(recent, "video-0");
    expect(filterTemplates(BUILTIN_TEMPLATES, "video", "", "All", "Recently used", [], recent).map(item => item.id)).toEqual(["video-0"]);
  });
  it("saves and reuses custom templates without losing text, dimensions or uploaded media", () => {
    const base = customDesign("image"); const design = { ...base, width: 600, height: 800, scenes: [{ id: "my-scene", title: "Birthday wishes", text: "For Manish", image: "data:image/png;base64,example", duration: 3 }] };
    const library = saveCustom(emptyLibrary(), design); const updated = saveCustom(library, { ...design, name: "My birthday" });
    expect(updated.custom).toEqual([{ ...design, name: "My birthday" }]);
  });
  it("uses custom dimensions and the sum of actual scene durations", () => {
    const design = customDesign("video"); design.scenes = [{ id: "a", title: "", text: "", image: "", duration: 1 }, { id: "b", title: "", text: "", image: "", duration: 2.5 }];
    expect(designDuration(design)).toBe(3.5); expect(dimensions(600)).toBe(600); expect(dimensions(800)).toBe(800);
  });
});