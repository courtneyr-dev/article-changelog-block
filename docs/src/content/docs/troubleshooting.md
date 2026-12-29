---
title: "Troubleshoot a changelog"
description: "Resolve a missing block, a broken section anchor, a missing expand control or an unexpected post-publication prompt."
---

Save your draft and open the post preview before troubleshooting. The editor displays entry fields in authoring order and keeps controls expanded for editing.

## The inserter cannot find Article Changelog

Confirm that **Trail Edits – Article Changelog** is active on WordPress 6.7 or later with PHP 8.2 or later. Search the inserter for **Article Changelog** or **changelog**. Ask a site administrator whether the theme or another plugin restricts allowed blocks. If you installed from a Git checkout, confirm that `build/block.json` exists or [install a built plugin ZIP](../installation/).

## A section link jumps nowhere

Select the target heading in the article and open **Advanced** in the **Block** sidebar. Confirm that the heading’s **HTML anchor** matches the entry’s **Section anchor** (without `#`) and appears only once on the page. Update the entry whenever you rename a heading anchor.

## There is no expand control

Set **Show before collapsing** in **Display settings** to a number greater than `0` and smaller than your total number of complete entries. Entries without a valid date and summary are skipped on the published page.

## The post-publication prompt says to edit the changelog directly

Automatic appending works when the post has zero or one valid top-level **Article Changelog** block. If the post contains multiple changelogs, a nested changelog inside another container block or an invalid block, edit the intended changelog block directly on the canvas.

## Report a problem

Open an issue in the [Trail Edits issue tracker](https://github.com/courtneyr-dev/article-changelog-block/issues) with your WordPress version, active theme and minimal steps using sample text. Keep sensitive site details out of public reports and follow the [private security reporting instructions](https://github.com/courtneyr-dev/article-changelog-block/blob/main/SECURITY.md) for security concerns.
