---
title: "Where changelogs and preferences live"
description: "Understand what readers see in post content, where WordPress stores your tracking rules and what stays after deactivation."
---

Every entry in an **Article Changelog** block saves directly into the post’s HTML content. Anyone who can read the published article can read every entry, including entries inside a collapsed disclosure. Keep private editorial notes out of the block.

## In your user account

Your [post-publication tracking rules](../post-publication-prompts/) live in WordPress editor preferences under your user account, and WordPress core keeps a browser copy in `localStorage`. On a shared computer, use a separate browser profile and sign out when finished.

## Zero external services

Trail Edits makes no external network requests, sets no cookies, adds no custom database tables and registers no custom REST API endpoints. If you include an external link inside an entry summary, visitors who follow that link visit that destination.

## When you deactivate the plugin

All dates, change types, section links and summaries remain intact in your post content as readable static HTML `<ol>`, `<time>` and `<details>` markup. You lose only the plugin stylesheet, print-expansion helper, optional JSON-LD output and block editor controls.

Reactivate Trail Edits to resume editing existing changelogs. To delete a changelog from an article, remove the block and save the post.
