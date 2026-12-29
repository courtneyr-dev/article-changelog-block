---
title: "Check keyboard, language and print"
description: "Verify heading hierarchy, keyboard disclosure toggles, focus management, RTL layout, forced colors and print expansion."
---

Trail Edits targets WCAG 2.2 Level AA in both the block editor and published articles.

## Headings, landmarks and lists

- When the heading field is filled in, the block outputs `<section aria-labelledby="...">` with an `<h2>`, `<h3>` or `<h4>`. Choose the heading level that matches your article outline so no heading level is skipped.
- When you clear the heading, the block outputs a plain `<div>` without an empty heading or dangling `aria-labelledby`.
- Duplicate heading IDs are deduplicated automatically if a page renders more than one changelog.
- Collapsed lists continue numbering with `<ol start="...">` inside a native `<details>`/`<summary>` control.

## Keyboard and touch controls

- Press `Tab` to reach **Show N older entries** (or **Show N newer entries**) and press `Enter` or `Space` to expand or collapse it.
- Disclosure summaries enforce a 44-pixel minimum height and section links enforce a 24-by-24-pixel minimum target size with a visible `2px solid currentcolor` focus outline.
- In the editor, adding, moving or removing an entry moves keyboard focus to the new date input or remaining action button and announces the result politely.

## Contrast, reading direction and print

- Surfaces and borders derive from your theme’s `currentcolor` so the block adapts to light and dark themes. Test your theme’s link contrast in both modes.
- Layout rules use logical CSS properties (`margin-inline`, `padding-inline`, `border-inline-start`) for right-to-left scripts.
- `@media (forced-colors: active)` uses system colors (`CanvasText`, `LinkText`, `Highlight`).
- Before printing, a small dependency-free script (`view.js`) expands closed `<details class="acl-more">` panels and restores them after printing so paper and PDF copies include the full revision history.
