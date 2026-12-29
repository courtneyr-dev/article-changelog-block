---
title: "Build and test Trail Edits"
description: "Reproduce the compiled block assets from source, run PHP and browser checks and verify theme integration."
---

The [Trail Edits repository](https://github.com/courtneyr-dev/article-changelog-block) registers one block, `article-changelog-block/ledger`, with plugin text domain `trail-edits-article-changelog`.

## Reproduce the 0.2.0 compiled assets

Use PHP 8.2 or later, Composer, Node.js 22 or later and npm. To reproduce the `0.2.0` compiled assets under `build/`, run these commands in a clean clone:

```sh
git checkout 61b6b0595fa66a4f360d0026afc9102f77ffb4a7
npm ci && npm run build
```

## Run the test and packaging checks

From the repository root:

```sh
composer install
npm run lint:js
npm run lint:css
npm run test:unit
npm run check:block-dir
composer phpcs
composer phpstan
composer test
npm run test:e2e
npm run plugin-zip
```

The repository tracks compiled block files in `build/` and verifies in CI that a fresh build produces zero drift. See the [contribution guide](https://github.com/courtneyr-dev/article-changelog-block/blob/main/CONTRIBUTING.md) for branch and pull request conventions.

## Check a theme or template update

On a test site, open a draft containing a three-entry changelog and a five-entry collapsed changelog. Verify light mode, dark mode, narrow mobile widths, right-to-left rendering, keyboard focus outlines and print preview. See the [accessibility guide](../accessibility/) for the full checklist.
