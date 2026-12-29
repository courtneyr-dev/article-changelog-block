---
title: "Add a changelog to a draft"
description: "Insert the Article Changelog block, fill in dated entries with section links, reorder items and save a valid draft."
---

Use a post or page for one article’s history. Placing a changelog in a shared template repeats the same entries across every post that uses that template.

## Create your first entry

1. Select a heading you corrected in the article. In the **Block** sidebar under **Advanced**, set its **HTML anchor** (for example, `data-sources`).
2. Insert the **Article Changelog** block below your article. A newly inserted block starts with one entry dated today.
3. Choose a heading level (**H2**, **H3** or **H4**) in the block toolbar to fit your article outline, or clear the heading to omit the heading element.
4. Fill in the inline entry fields shown below: **Date**, **Kind** (**Correction**, **Update**, **Clarification** or **Addition**), optional **Section label**, optional **Section anchor** and **Summary**.
5. Save the draft, open the preview and follow the section link to verify it jumps to the matching heading.

![Block editor showing the Article Changelog block with Date, Kind, Section label, Section anchor, Summary, Move up, Move down, Remove and Display settings in the sidebar.](../../assets/screenshots/screenshot-2.png)

## Reorder or remove entries

Use **Move up**, **Move down** and **Remove** inside each entry row, or select **Add entry** below the list. Keyboard focus moves to the next logical control after each change, and the editor announces the update through `@wordpress/a11y`.

Entries stay in your authoring order while you edit them. On the published page, Trail Edits sorts them chronologically by date using your [display order setting](../display-and-schema/).

## Track documentation changes

For a technical documentation article such as the WordPress Image block guide, add a dated entry when alt text instructions change. Name the contributor in **Summary** and set **Section anchor** to the updated heading. Add a separate entry for the next revision instead of overwriting the earlier line.
