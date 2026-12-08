# AI Templates Studio

## What I’ll build

- Add a new **Templates** page and dashboard/navigation entry, with **Image & Post Templates** and **Video Templates** tabs.
- Include every requested category: 14 image/post categories and 12 video categories, with at least one genuinely editable design in each.
- Add working search, category filters, favourites, recently used designs, and **Create Your Own** for both images and videos.
- Render template cards and editor previews from the same design data, so each preview accurately represents the editable result.

## Editors and exports

- **Image editor:** live canvas preview, editable headline/body, font choices, uploaded/replaced images, background and text colours, custom width/height, PNG export, gallery save, and reusable custom-template saving.
- **Video editor:** editable scenes, text, uploaded images, per-scene duration, music upload, fade/zoom/slide transitions, animations, aspect ratio and custom dimensions, full playback preview, real browser recording, MP4 where supported (otherwise WebM), download, and gallery save.
- Clearly identify videos as template-based browser creations, separate from paid realistic AI video.
- Keep all built-in templates free, unlocked, unlimited, and watermark-free. Use original procedural graphics and user-provided media rather than externally licensed stock assets.

## Saving and technical approach

- Store favourites, recently used template IDs, and saved custom templates locally in this browser using IndexedDB, consistent with the existing no-login gallery.
- Add reusable template catalogue, canvas rendering, persistence, and editor modules without changing the paid AI integrations.
- Add focused tests for category coverage, filtering, custom-template validation, dimensions, timing, and persistence helpers.

## Verification

- Exercise both complete workflows in Chromium: image template → customise → save → export PNG; video template → customise scenes/music → preview → export and download a real video.
- Check mobile and desktop layouts, favourites, recent templates, Create Your Own, reload persistence, automated tests, and build logs.
- Report any browser export limitation honestly rather than claiming unsupported output.
