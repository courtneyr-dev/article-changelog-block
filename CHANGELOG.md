# Changelog

All notable changes to Trail Edits – Article Changelog are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Optional tracking for published posts and selected taxonomy terms. Authors can approve dated entries or mark a maintenance edit.

## [0.1.0] - 2026-12-10

### Added
- Standalone `article-changelog-block/ledger` Gutenberg block (`block.json` `apiVersion: 3`) with zero `wp-admin` settings screens or external API dependencies.
- Inline canvas editing for dated entries (`Correction`, `Update`, `Clarification`, `Addition`), optional section anchors, rich-text summaries, chronological sort order, and optional `<details>` collapsing.
- Deterministic static `save.js` semantic markup (`<section>`/`<div>`, `h2`–`h4`, `<ol>`, `<time class="dt-updated">`) preserving readable content upon plugin deactivation.
- WCAG 2.2 AA styling with logical RTL properties, theme palette inheritance, `>= 12px` metadata sizing, `forced-colors` support, reduced-motion handling, and `beforeprint`/`afterprint` expansion.
- Optional opt-in Schema.org `CorrectionComment` JSON-LD emitter (`wpseo_schema_article` and `wp_footer` fallback) under 10 KB of shipped PHP.
