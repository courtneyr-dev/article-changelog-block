=== Article Changelog Block ===
Contributors: courtneyr-dev
Tags: block, changelog, corrections, editorial, accessibility
Requires at least: 6.7
Tested up to: 7.2
Stable tag: 0.1.0
Requires PHP: 8.2
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Publish dated article changelogs, corrections, clarifications, and additions as accessible static HTML with zero plugin lock-in.

== Description ==

Editorial posts evolve after publication. **Article Changelog Block** adds a standalone Gutenberg block (`article-changelog-block/ledger`) for recording dated corrections, updates, clarifications, and additions directly inside an article or post template.

Every changelog entry serializes directly into static semantic HTML (`<section>`, `<ol>`, `<time class="dt-updated">`, `<details>`) inside post content. Deactivating the plugin leaves readable, structured revision history intact without shortcodes or cleanup.

== Features ==

* **Zero lock-in static serialization** — Saves standard HTML headings (`h2`–`h4`), ordered lists, `<time datetime="YYYY-MM-DD">` elements, and `<details>` disclosure groups into post content.
* **Author-friendly inline editing** — Edit dates, kinds (`Correction`, `Update`, `Clarification`, `Addition`), optional section links (`#anchor`), and rich-text summaries directly on the block canvas in stable authoring order.
* **Chronological display and collapsing** — Choose `Newest first` or `Oldest first` ordering and collapse older entries past a configurable threshold (`0` shows all entries) into an accessible `<details>` panel with numbered `<ol start="...">` continuation.
* **WCAG 2.2 AA and RTL ready** — Adapts to active light and dark theme colors, supports RTL via logical CSS properties, preserves `::marker` contrast, honors `forced-colors` and `prefers-reduced-motion`, and expands collapsed entries when printing.
* **Optional Schema.org CorrectionComment JSON-LD** — Opt in per block to output `CorrectionComment` metadata via Yoast SEO (`wpseo_schema_article`) or a standalone `wp_footer` JSON-LD script on unlocked singular views.
* **Zero admin bloat** — Adds no `wp-admin` menus, settings pages, custom database tables, or external requests.

== Privacy ==

Article Changelog Block makes zero external network requests, stores no cookies or `localStorage` data, and exposes no custom REST API endpoints.

== Installation ==

= Automatic installation =

1. In WordPress admin, go to **Plugins > Add New** or search in the block inserter.
2. Search for **Article Changelog**.
3. Click **Install Now**, then **Activate**.

= Manual installation =

1. Download the plugin ZIP archive.
2. Go to **Plugins > Add New > Upload Plugin** in WordPress admin.
3. Upload the ZIP file, click **Install Now**, and click **Activate Plugin**.

= Usage =

1. Edit any post or page and insert the **Article Changelog** block (`article-changelog-block/ledger`).
2. Add dated entries with kind, optional section anchor, and summary text.
3. Adjust heading level (`H2`–`H4`) in the block toolbar and display order, collapsing, or Schema.org options in the block sidebar.

== Frequently Asked Questions ==

= What happens if I deactivate Article Changelog Block? =

All dates, change types, section links, and summaries stay intact in your post content as standard HTML lists and `<details>` elements.

= Does it emit Schema.org structured data automatically? =

No. Structured data (`CorrectionComment`) is opt-in per block via the **Structured data** toggle in **Display settings** and stays disabled by default.

= Does it work with Yoast SEO? =

Yes. When Yoast SEO is active, opted-in `CorrectionComment` items attach to `wpseo_schema_article` under `correction`, suppressing duplicate footer JSON-LD for that post.

= How does printing affect collapsed entries? =

A tiny dependency-free view script expands closed changelog `<details>` blocks during `beforeprint` and restores only those print-opened disclosures on `afterprint`.

== Source Code ==

Unminified JavaScript, CSS, and build configuration (`src/`, `package.json`) along with unit and Playwright tests are maintained publicly at:

* https://github.com/courtneyr-dev/article-changelog-block

Build compiled assets locally with `@wordpress/scripts`:

    npm install && npm run build

== Changelog ==

= 0.1.0 =
* Feature: Added standalone `article-changelog-block/ledger` block (`apiVersion: 3`) with static semantic HTML serialization (`save.js`).
* Feature: Added inline entry authoring (`Correction`, `Update`, `Clarification`, `Addition`), `H2`–`H4` heading controls, chronological sorting, and `<details>` collapsing.
* Feature: Added WCAG 2.2 AA theme-inherited logical CSS, `forced-colors` and `prefers-reduced-motion` support, and `beforeprint`/`afterprint` expansion.
* Feature: Added opt-in Schema.org `CorrectionComment` JSON-LD output with Yoast SEO deduplication under 10 KB of shipped PHP.
