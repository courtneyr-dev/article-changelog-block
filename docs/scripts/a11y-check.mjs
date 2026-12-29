import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { startPreview } from './preview-server.mjs';

const source = new URL('../src/content/docs/', import.meta.url);
const files = (await readdir(source, { recursive: true })).filter((file) => /\.mdx?$/.test(file));
assert(files.includes('index.md') && files.length > 1, 'Missing handbook pages');
const pages = files
	.filter((file) => file !== '404.md')
	.map((file) => file.replace(/\.mdx?$/, '/').replace(/(^|\/)index\/$/, '$1'));
const { base, origin, stop } = await startPreview();
let browser;
try {
	browser = await chromium.launch();
	for (const [colorScheme, width] of [['light', 1280], ['dark', 390]]) {
		const context = await browser.newContext({ colorScheme, viewport: { width, height: 900 } });
		const page = await context.newPage();
		await page.route('**/*', (route) =>
			new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
		);
		for (const path of [...pages, 'missing-guide/']) {
			const response = await page.goto(base + path, { waitUntil: 'networkidle' });
			assert.equal(response?.status(), path === 'missing-guide/' ? 404 : 200, path);
			assert.equal(await page.locator('main h1').count(), 1, path);
			if (response.ok()) {
				const robots = await page.locator('meta[name="robots" i]').evaluateAll((items) => items.map((i) => i.content));
				assert(!robots.some((tag) => /\b(noindex|none)\b/i.test(tag)), 'Indexing blocked on /' + path);
			}
			assert.equal(await page.locator('html').getAttribute('data-theme'), colorScheme, path);
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, path);
			const result = await new AxeBuilder({ page }).analyze();
			const issues = result.violations.filter((v) =>
				['serious', 'critical'].includes(v.impact) || v.tags.some((tag) => /^wcag2[12]?aa?$/.test(tag))
			);
			console.log(`${colorScheme} ${width}px /${path} — ${issues.length} violations`);
			for (const issue of issues) {
				process.exitCode = 1;
				console.error(issue.id, issue.help, issue.nodes.map((node) => node.target));
			}
		}
		await context.close();
	}
} finally {
	await browser?.close();
	stop();
}
