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

Show readers **what changed after publication** without locking your revision history inside a proprietary shortcode. Insert the **Article Changelog** block (`article-changelog-block/ledger`) to publish dated corrections, updates, clarifications and additions with direct links to the sections you revised (screenshot 1).

[Read the Trail Edits documentation](https://courtneyr-dev.github.io/article-changelog-block/) or [try Trail Edits in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/courtneyr-dev/article-changelog-block/main/blueprint.json).

Every changelog entry serializes into static semantic HTML (`<section>`, `<ol>`, `<time class="dt-updated">`, native `<details>`). If you deactivate Trail Edits later, every published date, label, link and summary stays intact in your post content.

When both plugins are active, Article Changelog Block handles existing blocks. Deactivate Article Changelog Block to switch to Trail Edits. You don't need to edit saved posts.

= Key Features =

* **Inline entry authoring** — Add and edit dated entries (`Correction`, `Update`, `Clarification`, `Addition`), optional section labels and `#section-anchor` links, and rich-text summaries in the block editor, with `H2`–`H4` heading controls in the toolbar (screenshot 2).
* **Flexible display & collapsing** — Choose **Newest first** or **Oldest first** under **Display order**, and set **Show before collapsing** in **Display settings** so older entries fold behind a native disclosure control such as "Show 3 older entries" (screenshots 2 and 3).
* **Zero lock-in static HTML** — Deactivating the plugin leaves readable revision HTML intact with no shortcodes or broken block placeholders.
* **Accessible by default** — Uses native `<details>` disclosures, visible keyboard focus, logical CSS properties for right-to-left languages, forced colors and reduced motion. Expands hidden entries for printing and restores them afterward.
* **Optional Schema.org CorrectionComment JSON-LD** — Opt in via **Structured data (CorrectionComment JSON-LD)** in **Display settings** (screenshot 2) on a block in the article body to emit `CorrectionComment` metadata through Yoast SEO (`wpseo_schema_article`) or a standalone `wp_footer` JSON-LD script on unlocked singular views.
* **Zero admin bloat** — Adds no `wp-admin` menus, settings pages, custom database tables or external requests.

= Track changes after publication =

In the Post sidebar, open **Trail Edits**. Select a series, category or tag assigned to the post, or choose **Always** for one post. Choose **Never** to exclude a post. WordPress stores these choices in your account preferences. Tracking starts off and applies to posts in the block editor.

After publication, Trail Edits compares the saved title and body with your edits. It checks text, links, media sources and alternative text. It ignores formatting-only edits and changes inside Trail Imprint and Article Changelog blocks. Select **This is a maintenance edit** to dismiss the prompt for this edit.

Choose a change type, describe the change, select **Approve and append entry**, then save the post. The first approved entry creates a changelog before Footnotes or at the end. Later entries use the existing top-level changelog. If you have several changelogs or a nested one, edit the intended block directly.

The prompt is optional. Saving without an entry starts a new comparison from the saved post. Trail Edits never reconstructs past changes from timestamps. Manually inserted blocks still display any complete entries you provide.

= Track documentation changes =

For a WordPress.org Docs article about the Image block, add a dated entry when the alt text instructions change. Name the contributor in the summary and link to the revised section. Use a separate entry for the next change. A changelog tells readers what changed. A review note can identify who tested the steps and which WordPress version they used.

== Privacy ==

Trail Edits makes zero external network requests, sets no cookies and exposes no custom REST API endpoints. WordPress saves your Trail Edits choices in your user account and keeps a copy in your browser's `localStorage`.

== Installation ==

You'll need WordPress 6.7 or later and PHP 8.2 or later.

1. Open **Plugins** and choose **Add Plugin** (WordPress 6.9 and later) or **Add New Plugin** (WordPress 6.7 and 6.8). Search for **Trail Edits**, select **Install Now**, then **Activate**. If you already have the plugin ZIP, choose **Upload Plugin** on the same screen.
2. Start a draft post in the block editor, search the block inserter for **Article Changelog** and insert the block.
3. Fill in **Date**, **Kind**, optional **Section label** and **Section anchor**, and **Summary**. Adjust **H2**–**H4** in the block toolbar and **Display order**, **Show before collapsing** or **Structured data (CorrectionComment JSON-LD)** under **Display settings** in the sidebar (screenshot 2).
4. Save and preview the draft to confirm how entries and section links appear (screenshot 1), and test the disclosure toggle if you collapsed older entries (screenshot 3).

== Frequently Asked Questions ==

= What happens if I deactivate Trail Edits? =

All dates, change types, section links and summaries stay intact in your post content as standard HTML lists and `<details>` elements.

= Does it emit Schema.org structured data automatically? =

No. Structured data (`CorrectionComment`) is opt-in per block via the **Structured data (CorrectionComment JSON-LD)** toggle in **Display settings** (screenshot 2) and stays disabled by default. Only entries marked **Correction** generate correction metadata. Updates, additions and clarifications stay visible in the changelog. A changelog placed only in a template displays entries without adding correction metadata to the article.

= Does it work with Yoast SEO? =

Yes. When Yoast SEO is active, the article body's opted-in `CorrectionComment` items attach to `wpseo_schema_article` under `correction`, suppressing duplicate footer JSON-LD for that post.

= How does printing affect collapsed entries? =

A small dependency-free view script expands closed changelog `<details>` blocks during `beforeprint` and restores only those print-opened disclosures on `afterprint`.

= Can I switch from the earlier Article Changelog Block plugin? =

Yes. When both plugins are active, Article Changelog Block handles existing blocks. Deactivate Article Changelog Block to let Trail Edits take over without editing saved posts.

== Screenshots ==

1. Three dated entries show a correction, a clarification and an addition. The first two link to article sections.
2. The block editor shows the H2–H4 toolbar, inline entry fields, Move up/Move down/Remove buttons and Display settings in the sidebar.
3. A dark theme shows the two latest changes and a "Show 3 older entries" disclosure control.

== Source Code ==

Unminified JavaScript, CSS and build configuration (`src/`, `package.json`) along with unit and Playwright tests are maintained publicly at:

* https://github.com/courtneyr-dev/article-changelog-block

Build compiled assets locally with `@wordpress/scripts`:

    git checkout 61b6b0595fa66a4f360d0026afc9102f77ffb4a7
    npm ci && npm run build

== Changelog ==

### 0.2.0

* **Prompts after publication.** Choose whether Trail Edits prompts for an entry when you edit a published post, limit prompts to selected terms, approve each entry or mark an edit as maintenance. [Track changes after publication](https://courtneyr-dev.github.io/article-changelog-block/post-publication-prompts/).

### 0.1.0

* **Article Changelog block.** Record a correction, update, clarification or addition in an ordered list with `H2`–`H4` headings and optional collapsing. [Add a changelog to a draft](https://courtneyr-dev.github.io/article-changelog-block/first-changelog/).
* **Keyboard and print.** Readers can expand older entries with the keyboard, and printing expands hidden entries and restores them afterward. The block inherits theme styles with forced-colors, reduced-motion and RTL support. [Check keyboard, language and print](https://courtneyr-dev.github.io/article-changelog-block/accessibility/#keyboard-and-touch-controls).
* **Structured corrections.** Opt in to Schema.org `CorrectionComment` metadata with Yoast SEO deduplication. [Configure display order, collapsing and Schema.org](https://courtneyr-dev.github.io/article-changelog-block/display-and-schema/#opt-in-schemaorg-correctioncomment-metadata).
