# Security policy

## Reporting a vulnerability

If you discover a security issue in Trail Edits – Article Changelog, please do not open a public GitHub issue. Contact the maintainer privately through the repository's GitHub Security Advisory tab or via [courtneyr.dev](https://courtneyr.dev).

Include:

- Affected WordPress, PHP, and plugin versions
- Clear reproduction steps or a minimal proof of concept
- Observed behavior versus expected behavior

## Security posture

- Trail Edits – Article Changelog stores no sensitive user data, sets no cookies, and makes zero external network requests. WordPress saves each author's Trail Edits choices in their user account and keeps a copy in their browser's `localStorage`.
- Editor attributes use WordPress block sanitization (`Date.UTC` calendar validation, kind enum allowlists, and strict `#anchor` ID character filtering).
- Optional Schema.org `CorrectionComment` JSON-LD output strips HTML tags, validates dates with `checkdate()`, excludes admin/feed/embed/password-protected requests, and encodes payloads with `wp_json_encode()` using full hex escaping flags (`JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES`).
