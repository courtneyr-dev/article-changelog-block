---
title: "Try Trail Edits in WordPress Playground"
description: "Open a live browser demo of Trail Edits with four sample articles or run the same fixtures locally with WordPress Playground CLI."
---

You can test Trail Edits in a disposable WordPress site inside your browser without installing anything on your own site.

## Open the live browser demo

[Launch Trail Edits in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/courtneyr-dev/article-changelog-block/main/blueprint.json)

The demo installs Trail Edits from the GitHub repository, signs you in and seeds four sample posts:

- **Article Changelog Demo** (`/changelog-demo/`): three entries (**Correction**, **Clarification**, **Addition**) with same-page section links.
- **Article Changelog Collapsed Demo** (`/changelog-collapsed-demo/`): five entries with **Show before collapsing** set to `2`, showing a **Show 3 older entries** disclosure control.
- **تجربة سجل تحديثات المقال** (Arabic RTL demo, `/changelog-rtl-demo/`): right-to-left headings, summaries and section links using logical CSS properties.
- **Article Changelog Schema Demo** (`/changelog-schema-demo/`): opt-in **Structured data (CorrectionComment JSON-LD)** enabled on a singular post.

## Run the demo locally

With Node.js 22 or later, clone the [Trail Edits repository](https://github.com/courtneyr-dev/article-changelog-block), install its pinned dependencies, and start a local Playground server:

```sh
npm ci
npx wp-playground-cli server \
  --mount-before-install="$PWD:/wordpress/wp-content/plugins/trail-edits-article-changelog" \
  --blueprint=./tests/e2e/fixtures/e2e-blueprint.json
```

All Playground sites run in disposable WebAssembly SQLite storage and never touch production data.
