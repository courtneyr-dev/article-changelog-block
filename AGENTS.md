# AGENTS.md - Trail Edits – Article Changelog

## Project

- Name: Trail Edits – Article Changelog
- Slug: `trail-edits-article-changelog`
- Block name: `article-changelog-block/ledger`
- Text domain: `trail-edits-article-changelog`
- Prefixes: `trail_edits_` (functions, hooks, handles), `TRAIL_EDITS_` (constants), `--acl-` (CSS custom properties), `acl-` (CSS classes and DOM IDs)
- Namespace: `TrailEdits`
- Min WP: `6.7` | Tested up to: `7.2` | Min PHP: `8.2`
- License: `GPL-2.0-or-later`
- Planning notes: `~/no-icloud/2nd Brain/1. Projects/Article Changelog Block/Project Overview.md`

## Core Architecture

- Standalone WordPress Block Directory plugin providing one top-level block (`article-changelog-block/ledger`) with zero `wp-admin` menus, settings screens, external API calls, or companion plugin dependencies.
- `save.js` serializes semantic `<section>`/`<div>`, heading (`h2`–`h4`), ordered `<ol>` timeline, `<time datetime="YYYY-MM-DD">`, and `<details>` markup directly into `post_content` so deactivating the plugin preserves all dates, kinds, links, and summaries.
- Total shipped PHP outside `vendor/` must stay strictly under 10 KB to pass WordPress.org `Block_Plugin_Checker::check_php_size()` without warnings, and avoid forbidden Block Directory functions (`wp_localize_script`, `wp_add_inline_script`, `header`, `wp_redirect`, `wp_safe_redirect`, `add_shortcode`).
- `build/` artifacts are tracked in git so direct Git installs and WordPress Playground blueprints work without a local build step.

## Standards

- WordPress Coding Standards (`composer phpcs`), PHPStan level 6 (`composer phpstan`), PHPUnit (`composer test`).
- `@wordpress/scripts` JS and CSS lint (`npm run lint:js`, `npm run lint:css`), Node unit tests (`npm run test:unit`), Block Directory package check (`npm run check:block-dir`), and Playwright E2E + Axe (`npm run test:e2e`).
- WCAG 2.2 AA compliance for all editor and frontend UI, including dark mode, RTL, `forced-colors`, print expansion, and `>= 12px` metadata sizing.
- Security Trinity: sanitize input, validate against strict allowlists, escape output contextually.
- Commit convention: Emoji-Log (`📦 NEW:`, `👌 IMPROVE:`, `🐛 FIX:`, `📖 DOC:`, `🚀 RELEASE:`, `🤖 TEST:`, `‼️ BREAKING:`).
- Release gate: never tag, cut a GitHub Release, or upload/submit to WordPress.org without explicit user authorization.
