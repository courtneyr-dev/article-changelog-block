---
title: "Trail Edits for WordPress"
description: "Add a dated changelog to WordPress articles. Record corrections, updates, clarifications and additions as readable static HTML."
---

An article changelog tells readers what changed after publication, when you changed it and which section holds the correction. Trail Edits adds one WordPress block, **Article Changelog**, that saves every entry as static HTML inside post content.

Say you published a trail guide that listed a route as 8 miles. After checking the survey map, you correct the distance to 6 miles and add a dated **Correction** entry pointing to the `#distance` heading. Readers see the update in place, and the history stays readable even if you deactivate the plugin.

[Add a changelog to a draft](./first-changelog/) · [Try Trail Edits in WordPress Playground](./playground/)

## What readers see

In this example, three dated entries label a **Correction**, a **Clarification** and an **Addition**, with direct links back to the **Data sources** and **Methodology** headings in the article.

![Published Article Changelog showing three dated entries with Correction, Clarification and Addition labels and links to Data sources and Methodology.](../../assets/screenshots/screenshot-1.png)

## What you can do with Trail Edits

- [Add dated entries inline](./first-changelog/) for corrections, updates, clarifications and additions with optional section anchors.
- [Track edits after publication](./post-publication-prompts/) in the Post sidebar by series, category, tag or individual post.
- [Collapse older history and opt into Schema.org metadata](./display-and-schema/) with native `<details>` controls and `CorrectionComment` JSON-LD.
- [Check keyboard navigation, reading direction and print output](./accessibility/) against WCAG 2.2 AA.

## Get the block

[Install Trail Edits](./installation/) from the [GitHub repository](https://github.com/courtneyr-dev/article-changelog-block) or [try it in WordPress Playground](./playground/). You need WordPress 6.7 or later, PHP 8.2 or later and the block editor.

If you maintain a theme or build packages from source, [check the build and test workflow](./development/).
