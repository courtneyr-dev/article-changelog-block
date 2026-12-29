---
title: "Track changes after publication"
description: "Turn on optional post-publication prompts in the Post sidebar so Trail Edits reminds you to log meaningful edits."
---

Trail Edits starts with post-publication tracking off. When you turn it on, the plugin watches posts you edit in the block editor and offers to append a changelog entry after meaningful changes.

## Choose which posts to track

1. Open a post in the block editor and open the **Post** sidebar.
2. Expand the **Trail Edits** panel.
3. Under **Track this post**, choose **Follow selected terms**, **Always** or **Never**.
4. Toggle **Track posts in …** for any category, tag or series assigned to the post.

WordPress saves these rules in your user account preferences. Turning on a category or series applies to other posts in that term when you edit them.

## Approve an entry or mark a maintenance edit

Trail Edits does not prompt on first publication. Once a tracked post is published, editing the title, body text, links, media sources or image alt text triggers the prompt inside the **Trail Edits** panel:

1. Select a **Change type** (**Correction**, **Update**, **Clarification** or **Addition**).
2. Describe the edit in **What changed?**.
3. Choose **Approve and append entry**, then save the post to publish it.

The first approved entry inserts an **Article Changelog** block immediately before a top-level **Footnotes** block, or at the end of the post if there are no footnotes. Later approved entries prepend to that existing top-level changelog. If a post contains multiple changelogs or a nested changelog, the panel tells you to edit the intended block directly.

## What the prompt ignores

- Formatting-only edits and changes inside **Article Changelog** or **Post Colophon** blocks do not trigger the prompt.
- Turn on **This is a maintenance edit** to dismiss the prompt for a routine cleanup or migration.
- Saving a post without approving an entry resets the baseline for future edits. Trail Edits never invents past entries from WordPress revision timestamps and does not monitor imports, REST writes or other authors’ edits.
