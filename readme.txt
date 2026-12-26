=== Trail Edits – Article Changelog ===
Contributors: courane01
Tags: block, changelog, corrections, editorial, accessibility
Requires at least: 6.7
Tested up to: 7.2
Stable tag: 0.2.0
Requires PHP: 8.2
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Add a changelog to WordPress articles. Record dated corrections, updates and clarifications with links to the sections you changed.

== Description ==

Trail Edits adds a standalone Gutenberg block (`article-changelog-block/ledger`) for recording dated corrections, updates, clarifications, and additions directly inside an article or post template.

Every changelog entry serializes directly into static semantic HTML (`<section>`, `<ol>`, `<time class="dt-updated">`, `<details>`) inside post content. Deactivating the plugin leaves readable, structured revision history intact without shortcodes or cleanup.

== Features ==

* **Static HTML** — Saves standard HTML headings (`h2`–`h4`), ordered lists, `<time datetime="YYYY-MM-DD">` elements, and `<details>` disclosure groups into post content.
* **Author-friendly inline editing** — Edit dates, kinds (`Correction`, `Update`, `Clarification`, `Addition`), optional section links (`#anchor`), and rich-text summaries directly on the block canvas in stable authoring order.
* **Chronological display and collapsing** — Choose `Newest first` or `Oldest first` ordering and collapse older entries past a configurable threshold (`0` shows all entries) into an accessible `<details>` panel with numbered `<ol start="...">` continuation.
* **Accessibility and reading direction.** The block adapts to light and dark themes, right-to-left layouts, forced colors, and reduced motion. It expands hidden entries for printing.
* **Optional Schema.org CorrectionComment JSON-LD** — Opt in on a block in the article body to output `CorrectionComment` metadata via Yoast SEO (`wpseo_schema_article`) or a standalone `wp_footer` JSON-LD script on unlocked singular views.
* **Zero admin bloat** — Adds no `wp-admin` menus, settings pages, custom database tables, or external requests.

= Track changes after publication =

In the Post sidebar, open Trail Edits. Select a series, category or tag assigned to the post, or choose Always for one post. Choose Never to exclude a post. WordPress stores these choices in your account preferences. Tracking starts off and applies to posts in the block editor.

After publication, Trail Edits compares the saved title and body with your edits. It checks text, links, media sources and alternative text. It ignores formatting-only edits and changes inside Trail Imprint and Article Changelog blocks. Select This is a maintenance edit to dismiss the prompt for this edit.

Choose a change type, describe the change, select Approve and append entry, then save the post. The first approved entry creates a changelog before Footnotes or at the end. Later entries use the existing top-level changelog. If you have several changelogs or a nested one, edit the intended block directly.

The prompt is optional. Saving without an entry starts a new comparison from the saved post. Trail Edits never reconstructs past changes from timestamps. Manually inserted blocks still display any complete entries you provide.

= Track documentation changes =

For a WordPress.org Docs article about the Image block, add a dated entry when the alt text instructions change. Name the contributor in the summary and link to the revised section. Use a separate entry for the next change. A changelog tells readers what changed. A review note can identify who tested the steps and which WordPress version they used.

== Privacy ==

Trail Edits makes zero external network requests, sets no cookies, and exposes no custom REST API endpoints. WordPress saves your Trail Edits choices in your user account and keeps a copy in your browser's `localStorage`.

== Installation ==


1. Download the plugin ZIP archive.
2. Go to **Plugins > Add New > Upload Plugin** in WordPress admin.
3. Upload the ZIP file, click **Install Now**, and click **Activate Plugin**.

= Usage =

1. Edit any post or page and insert the **Article Changelog** block (`article-changelog-block/ledger`).
2. Add dated entries with kind, optional section anchor, and summary text.
3. Adjust heading level (`H2`–`H4`) in the block toolbar and display order, collapsing, or Schema.org options in the block sidebar.

== Frequently Asked Questions ==

= What happens if I deactivate Trail Edits? =

All dates, change types, section links, and summaries stay intact in your post content as standard HTML lists and `<details>` elements.

= Does it emit Schema.org structured data automatically? =

No. Structured data (`CorrectionComment`) is opt-in per block via the **Structured data** toggle in **Display settings** and stays disabled by default. Only entries marked Correction generate correction metadata. Updates, additions and clarifications stay visible in the changelog. A changelog placed only in a template displays entries without adding correction metadata to the article.

= Does it work with Yoast SEO? =

Yes. When Yoast SEO is active, the article body’s opted-in `CorrectionComment` items attach to `wpseo_schema_article` under `correction`, suppressing duplicate footer JSON-LD for that post.

= How does printing affect collapsed entries? =

A tiny dependency-free view script expands closed changelog `<details>` blocks during `beforeprint` and restores only those print-opened disclosures on `afterprint`.

== Screenshots ==

1. Three dated entries show a correction, a clarification and an addition. The first two link to article sections.
2. The block editor shows how to edit each entry, reorder changes, and choose how many entries readers see before expanding the list.
3. A dark theme shows the two latest changes and a “Show 3 older entries” control.

== Source Code ==

Unminified JavaScript, CSS, and build configuration (`src/`, `package.json`) along with unit and Playwright tests are maintained publicly at:

* https://github.com/courtneyr-dev/article-changelog-block

Build compiled assets locally with `@wordpress/scripts`:

    git checkout c4123b1218572fda75fc4e0c7f8c568a78ef8427
    npm ci && npm run build

== Changelog ==

= 0.2.0 =
* Added optional post-publication prompts for posts and selected taxonomy terms, author approval and a maintenance option.

= 0.1.0 =
* Feature: Added standalone `article-changelog-block/ledger` block (`apiVersion: 3`) with static semantic HTML serialization (`save.js`).
* Feature: Added inline entry authoring (`Correction`, `Update`, `Clarification`, `Addition`), `H2`–`H4` heading controls, chronological sorting, and `<details>` collapsing.
* Feature: Added theme-inherited logical CSS, `forced-colors` and `prefers-reduced-motion` support, and `beforeprint`/`afterprint` expansion.
* Feature: Added opt-in Schema.org `CorrectionComment` JSON-LD output with Yoast SEO deduplication under 10 KB of shipped PHP.
