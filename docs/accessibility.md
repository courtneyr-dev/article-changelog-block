# Accessibility (WCAG 2.2 AA)

Article Changelog Block targets WCAG 2.2 Level AA across both the Gutenberg block canvas and published article views.

## Landmarks, headings, and lists

- **Named region when headed:** When the heading is non-empty, `save.js` outputs `<section aria-labelledby="acl-heading-{instanceId}">` paired with an `<h2>`, `<h3>`, or `<h4>` (`headingLevel` defaults to `2`; `<p>` is never offered as a heading level). Multiple changelog blocks on the same page deduplicate `instanceId` in the editor so `aria-labelledby` targets stay unique.
- **No dangling labels:** When the author clears the heading, `save.js` outputs a `<div>` wrapper without `aria-labelledby` or an empty heading element.
- **Ordered continuity across disclosures:** Visible items render in `<ol class="acl-list">`. When `collapseAfter` hides older entries inside `<details class="acl-more">`, the nested `<ol class="acl-list acl-list--collapsed" start="...">` continues numbering cleanly without breaking list semantics.

## Native disclosure, target size, and keyboard operation

- **Native `<details>`/`<summary>`:** Collapsible history uses native HTML disclosure controls (`Enter` and `Space` toggle natively without custom ARIA state scripts).
- **Target size and focus:** `summary.acl-more-summary` enforces `min-height: 2.75rem` (`44px`), and links plus `<summary>` share a `2px solid currentcolor` `:focus-visible` ring with `2px` offset.

## Color, typography, RTL, forced colors, and print

- **Theme contrast inheritance:** Frontend styles derive subtle surface and border tokens from `currentcolor` via `color-mix()` (`1px solid currentcolor` fallback) and reset `ol.acl-list > li::marker` to `color: inherit`, avoiding theme marker colors that fail contrast.
- **12px metadata floor:** Dates (`.acl-date`), change-kind badges (`.acl-kind`), section links, and disclosure summaries enforce `max(..., 12px)` sizing.
- **RTL and reflow:** Layout rules use logical CSS properties (`margin-block`, `padding-inline-start`, `border-inline-start`) and `overflow-wrap: anywhere`, avoiding horizontal overflow on `390px` viewports.
- **Forced colors and reduced motion:** `@media (forced-colors: active)` switches borders to `CanvasText`, focus outlines to `Highlight`, and surfaces to `transparent`. `@media (prefers-reduced-motion: reduce)` suppresses transitions and animations.
- **Print expansion:** `src/view.js` opens closed `details.acl-more` blocks on `beforeprint` (marking `data-acl-print-opened="1"`) and restores only print-opened blocks on `afterprint`.

## Automated verification

- `@axe-core/playwright` scans in [tests/e2e/a11y-themes-rtl-print.spec.js](../tests/e2e/a11y-themes-rtl-print.spec.js) test `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and `wcag22aa` across light mode, dark mode (`?acl_test_dark=1`), and RTL (`?acl_test_rtl=1`) on Chromium, Firefox, and WebKit.
- Cross-browser E2E specs verify `390px` zero horizontal overflow, `forced-colors: active` borders and focus outlines, keyboard `Enter`/`Space` toggling, `>= 12px` font sizing, and `beforeprint`/`afterprint` behavior.
