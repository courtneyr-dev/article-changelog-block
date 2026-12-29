# Trail Edits – Article Changelog

Standalone WordPress Block Directory plugin (`article-changelog-block/ledger`) for publishing dated article corrections, updates, clarifications, and additions as accessible static HTML.

When both plugins are active, Article Changelog Block handles existing blocks. Deactivate Article Changelog Block to switch to Trail Edits. You don’t need to edit saved posts.

## Features

- **Zero lock-in static HTML:** `save.js` serializes semantic `<section>`/`<div>` landmarks, `h2`–`h4` headings, `<ol>` lists, `<time class="dt-updated">` timestamps, and native `<details>` disclosures into `post_content`. Deactivating the plugin preserves every revision entry in readable HTML.
- **On-canvas block editor:** Authors edit the heading (`H2`–`H4`), entry dates, kinds (`Correction`, `Update`, `Clarification`, `Addition`), optional `#section-anchor` links, and rich-text summaries in stable authoring order while frontend rendering sorts chronologically (`Newest first` or `Oldest first`).
- **Accessibility features:** Native disclosures, visible keyboard focus, right-to-left layouts and support for forced colors and reduced motion.
- **Print-ready disclosures:** A dependency-free `view.js` script opens closed `<details class="acl-more">` panels on `beforeprint` and restores only print-opened panels on `afterprint`.
- **Opt-in Schema.org `CorrectionComment`:** Disabled by default (`emitSchema: false`). When enabled on unlocked singular views, emits `CorrectionComment` nodes through Yoast SEO's `wpseo_schema_article` filter or a standalone JSON-LD script in `wp_footer`.
- **Block Directory footprint:** Single top-level `apiVersion: 3` block, zero `wp-admin` settings screens, zero external requests, and under 10 KB of shipped PHP.

## Try in WordPress Playground

[Launch Trail Edits in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/courtneyr-dev/article-changelog-block/main/blueprint.json) using [blueprint.json](blueprint.json).

Or install the pinned dependencies with Node.js `22+` and run the local demo fixtures (`/changelog-demo/`, `/changelog-collapsed-demo/`, `/changelog-rtl-demo/`, `/changelog-schema-demo/`) with `@wp-playground/cli`:

```bash
npm ci
npx wp-playground-cli server \
  --mount-before-install="$PWD:/wordpress/wp-content/plugins/trail-edits-article-changelog" \
  --blueprint=./tests/e2e/fixtures/e2e-blueprint.json
```

## Development and testing

Requirements: PHP `8.2+`, Composer, Node.js `22+`, npm.

```bash
npm install
composer install
npm run build
```

Run checks:

```bash
npm run lint:js
npm run lint:css
npm run test:unit
npm run check:block-dir
composer phpcs
composer phpstan
composer test
npm run test:e2e
```

Build a clean WordPress.org distribution archive:

```bash
npm run plugin-zip
```

## Documentation

- [Trail Edits documentation](https://courtneyr-dev.github.io/article-changelog-block/)
- [Accessibility (WCAG 2.2 AA)](docs/accessibility.md)
- [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## License

Licensed under the [GPL-2.0-or-later](LICENSE) license.
