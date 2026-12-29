---
title: "Install Trail Edits"
description: "Install Trail Edits on WordPress 6.7 or later, locate the Article Changelog block and verify a saved draft."
---

Trail Edits requires WordPress 6.7 or later and PHP 8.2 or later. An administrator activates the plugin once; authors can then add the **Article Changelog** block to posts and pages.

## Install from a plugin ZIP

1. Build or download the `trail-edits-article-changelog.zip` distribution archive from the [Trail Edits repository](https://github.com/courtneyr-dev/article-changelog-block). A GitHub source archive uses a different folder layout than the distribution ZIP; see [build and test instructions](../development/) to package the plugin from source.
2. In your WordPress dashboard, open **Plugins**. Choose **Add Plugin** (**Add New Plugin** in WordPress 6.7), then select **Upload Plugin**.
3. Select `trail-edits-article-changelog.zip`, choose **Install Now** and select **Activate Plugin**.
4. Open a draft in the block editor and search the block inserter for **Article Changelog**.

## If you tested the earlier Article Changelog Block

Both plugins register the `article-changelog-block/ledger` block. If both are active at the same time, the earlier plugin handles your blocks so existing posts keep working.

To switch cleanly, back up your site and test on staging first:

1. Deactivate **Article Changelog Block**.
2. Activate **Trail Edits – Article Changelog**.
3. Open an existing post in the editor and in the post preview to confirm dates, section links and summaries match.

To roll back, deactivate Trail Edits and reactivate the earlier plugin without editing saved posts.

## Check the installation

[Add a changelog to a draft](../first-changelog/), save the draft and reload the editor. Confirm that your date, change type and summary persist in both the editor and the preview. Trail Edits adds no dashboard menu, settings screen or external API requirement.

If the block does not appear in the inserter, [check activation and allowed blocks](../troubleshooting/).
