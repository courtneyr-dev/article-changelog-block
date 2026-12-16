# Accessibility (WCAG 2.2 AA)

Trail Edits – Article Changelog targets WCAG 2.2 Level AA across both the Gutenberg block canvas and published article views.

## Landmarks, headings, and lists

- **Named region when headed:** When the heading is non-empty, `save.js` outputs `<section aria-labelledby="acl-heading-{instanceId}">` paired with an `<h2>`, `<h3>`, or `<h4>` (`headingLevel` defaults to `2`; `<p>` is never offered as a heading level). Multiple changelog blocks deduplicate `instanceId` in the editor and deduplicate heading IDs at render time via `render_block_article-changelog-block/ledger` so Synced Patterns and full-content post loops never emit duplicate IDs.
- **No dangling labels:** When the author clears the heading, `save.js` outputs a `<div>` wrapper without `aria-labelledby` or an empty heading element.
- **No `possible_heading` false positives:** Entry summaries serialize as `<div class="p-summary acl-summary">` rather than `<p>`, preventing Equalize Digital Accessibility Checker from misclassifying short bold or enlarged summaries as implied headings.
- **Ordered continuity across disclosures:** Visible items render in `<ol class="acl-list">`. When `collapseAfter` hides entries inside `<details class="acl-more">`, the nested `<ol class="acl-list acl-list--collapsed" start="...">` continues numbering cleanly and `<summary>` names whether hidden items are `"older"` (`displayOrder: "newest"`) or `"newer"` (`displayOrder: "oldest"`).

## Native disclosure, target size, and keyboard operation

- **Native `<details>`/`<summary>`:** Collapsible history uses native HTML disclosure controls (`Enter` and `Space` toggle natively without custom ARIA scripts).
- **Target sizes and focus:** `summary.acl-more-summary` enforces `min-height: max(2.75rem, 44px)`, `.acl-section-link` enforces `min-block-size: max(1.5rem, 24px)` and `min-inline-size: max(1.5rem, 24px)` (WCAG 2.2 SC 2.5.8), and focus rings use `2px solid currentcolor` with `box-shadow: none`.
- **Editor focus recovery and status updates:** Adding, removing, or moving entries transfers keyboard focus to a valid control (the new date input, adjacent remove button, `Add entry`, or remaining move button when reaching index `0` or the end) and announces the change politely via `@wordpress/a11y` `speak()`.

## Color, typography, RTL, forced colors, and print

- **Contrast and cascade isolation:** Frontend surfaces and borders derive from `currentcolor` via `color-mix()` and explicitly reset `ol.acl-list`, `details.acl-more`, `summary.acl-more-summary:hover`, `a:focus-visible`, and `ol.acl-list > li::marker`. Editor inputs enforce a `54%` border mix (`>= 3:1` non-text contrast across light and dark palettes).
- **12px metadata and inline code floor:** Dates (`.acl-date`), change-kind badges (`.acl-kind`), section links, summaries, inline `<code>`, and disclosure labels enforce `max(..., 12px)` sizing.
- **Deactivation readability:** `.acl-meta` separates date, kind, and section items with text spaces and `<span class="acl-meta-sep" aria-hidden="true">· </span>` (hidden while CSS flex gap is loaded) so deactivated posts and RSS feeds stay legible.
- **RTL, forced colors, and print:** Layout rules use logical CSS properties (`margin-inline`, `padding-inline`, `border-inline-start`). `@media (forced-colors: active)` sets `CanvasText` borders, `LinkText` links, `Highlight` focus outlines, and `transparent` backgrounds at full class specificity. `@media print` restores dark-text-on-paper legibility (`#000`) regardless of dark mode, while `src/view.js` expands closed `details.acl-more` panels on `beforeprint` and restores print-opened panels on `afterprint`.

## Automated verification

- `@axe-core/playwright` scans in [tests/e2e/a11y-themes-rtl-print.spec.js](../tests/e2e/a11y-themes-rtl-print.spec.js) test `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and `wcag22aa` across light mode, dark mode (`?aclb_test_dark=1`), RTL (`?aclb_test_rtl=1`), and theme cascade overrides (`?aclb_test_cascade=1`) on Chromium, Firefox, and WebKit, plus in-editor Axe and keyboard focus checks in [tests/e2e/editor-and-deactivation.spec.js](../tests/e2e/editor-and-deactivation.spec.js).
