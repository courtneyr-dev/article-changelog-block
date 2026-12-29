import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { readVersion } from '../src/read-version.mjs';
import meta from '../src/site-meta.mjs';

const fixture = (version) => `<?php\n/**\n * Plugin Name: Example\n * Version: ${version}\n */\n`;

test('reads a release and a prerelease with build metadata', () => {
	assert.equal(readVersion(fixture('0.2.0')), '0.2.0');
	assert.equal(readVersion(fixture('0.2.0-rc.1+build.3').replaceAll('\n', '\r\n')), '0.2.0-rc.1+build.3');
});

test('rejects missing, malformed and duplicate headers', () => {
	for (const value of ['', '0.2.O', '0.2.0-rc..2', '0.2.0+', '0.2.0\n * Version: 9.8.7', '0.2.O\n// version: 9.8.7']) {
		assert.throws(() => readVersion(fixture(value)), /Version header/);
	}
	assert.throws(() => readVersion('<?php\n/** No header */\n/**\n * Version: 0.2.0\n */'), /Version header/);
});

test('rejects short PHP openers that older WordPress skips', () => {
	const declaration = fixture('0.2.0');
	for (const line of ['<? Version: 0.2.0', '<? // Version: 0.2.0', '<? Version: bad\n * Version: 0.2.0']) {
		assert.throws(() => readVersion(declaration.replace(' * Version: 0.2.0', line)), /Version header/);
	}
});

test('requires the first comment to end within the WordPress 8 KiB header window', () => {
	const source = fixture('0.2.10').trimEnd();
	const padding = 'é'.repeat(4000) + ' '.repeat(8192 - 8000 - Buffer.byteLength(source));
	const boundary = source.replace('Example', padding + 'Example');
	assert.equal(Buffer.byteLength(boundary), 8192);
	assert.equal(readVersion(boundary), '0.2.10');
	assert.throws(() => readVersion(boundary.replace('Example', ' Example')), /Version header/);
});

test('the built home page and SoftwareApplication both use the plugin version', () => {
	const version = readVersion(readFileSync(new URL('../../trail-edits-article-changelog.php', import.meta.url), 'utf8'));
	const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
	const paragraphs = [...html.matchAll(/<p\b[^>]*>Plugin version ([^<]*)<\/p>/g)];
	assert.deepEqual(paragraphs.map((match) => match[1]), [version]);
	const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
	const apps = scripts.map((match) => JSON.parse(match[1])).filter((item) => item['@type'] === 'SoftwareApplication');
	assert.deepEqual(apps.map((item) => item.softwareVersion), [version]);
});

test('the guide and structured metadata match the minimum WordPress and PHP versions', () => {
	const source = readFileSync(new URL('../../trail-edits-article-changelog.php', import.meta.url), 'utf8');
	const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
	const wp = source.match(/^\s*\*\s*Requires at least:\s*([\d.]+)\s*$/mi)?.[1];
	const php = source.match(/^\s*\*\s*Requires PHP:\s*([\d.]+)\s*$/mi)?.[1];
	assert.equal(wp, meta.requiresWP);
	assert.equal(php, meta.requiresPHP);
	const install = readFileSync(new URL('../dist/installation/index.html', import.meta.url), 'utf8');
	const development = readFileSync(new URL('../dist/development/index.html', import.meta.url), 'utf8');
	for (const [path, page] of [['home', html], ['installation', install], ['development', development]]) {
		assert.ok(page.includes('PHP ' + php + ' or later'), 'Check the PHP requirement on ' + path);
		if (path !== 'development') {
			assert.ok(page.includes('WordPress ' + wp + ' or later'), 'Check the WordPress requirement on ' + path);
		}
	}
	assert.ok(html.includes('"operatingSystem":"WordPress ' + wp + ' or newer"'));
	assert.ok(html.includes('"softwareRequirements":"PHP ' + php + ' or newer"'));
	assert.doesNotMatch(html, /<meta\b[^>]*\bname=["']generator["']/i);
});
