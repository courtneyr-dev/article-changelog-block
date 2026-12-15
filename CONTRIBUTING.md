# Contributing

Contributions to Trail Edits – Article Changelog are welcome.

## Development environment

Requirements:

- PHP 8.2 or higher
- Composer
- Node.js 22 or higher
- npm

Install dependencies and build assets:

```bash
npm install
composer install
npm run build
```

## Coding standards and tests

Before opening a pull request, run all PHP, JavaScript, CSS, Block Directory, and end-to-end checks:

```bash
composer phpcs
composer phpstan
composer test
npm run test:unit
npm run lint:js
npm run lint:css
npm run check:block-dir
npm run test:e2e
```

Track compiled `build/` artifacts in git when modifying files under `src/` so direct Git checkouts and WordPress Playground blueprints work without a separate build step.

## Commit format

Commits follow Emoji-Log prefixes:

- `📦 NEW:` New features
- `👌 IMPROVE:` Enhancements or refactors
- `🐛 FIX:` Bug fixes
- `📖 DOC:` Documentation updates
- `🤖 TEST:` Test additions or fixes
- `🚀 RELEASE:` Version releases
