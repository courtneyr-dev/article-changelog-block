---
title: "Display order, collapsing and Schema.org"
description: "Configure chronological sorting, native disclosure collapsing and opt-in Schema.org CorrectionComment JSON-LD metadata."
---

Select the **Article Changelog** block and open the **Block** sidebar to adjust **Display settings**.

## Sort order and collapsing

- **Display order** switches the published list between **Newest first** (default) and **Oldest first**.
- **Show before collapsing** controls how many entries stay visible before the rest move inside a native `<details>` disclosure control, as shown below. Leave it at `0` to show every entry.

With five entries and **Show before collapsing** set to `2` in **Newest first** order, readers see the two latest entries and a **Show 3 older entries** button. In **Oldest first** order, the button reads **Show 3 newer entries**. The hidden list continues numbering cleanly using `<ol start="...">`.

![Dark-mode Article Changelog showing two visible entries and a Show 3 older entries disclosure control.](../../assets/screenshots/screenshot-3.png)

## Opt-in Schema.org CorrectionComment metadata

Structured data starts off. Turn on **Structured data (CorrectionComment JSON-LD)** in **Display settings** when you want search engines to read machine-readable correction dates.

- Only entries with kind **Correction** emit `CorrectionComment` items. Updates, clarifications and additions stay visible in the article without generating correction schema.
- Metadata outputs only on unlocked singular posts or pages when the changelog block lives in the article body. A changelog placed only in a template displays entries without emitting `CorrectionComment` schema.
- When Yoast SEO is active, Trail Edits attaches its `CorrectionComment` items to Yoast’s article graph through `wpseo_schema_article` instead of printing a duplicate block. Without Yoast SEO, Trail Edits prints a standalone JSON-LD script in `wp_footer`.
- Search engines decide whether and how to use structured data.
