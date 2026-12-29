import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import meta from '../src/site-meta.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css',
	'.js': 'text/javascript',
	'.mjs': 'text/javascript',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.avif': 'image/avif',
	'.woff2': 'font/woff2',
};

// Keep the Pages project path in tests. A link to /installation/ must fail.
export async function startPreview() {
	const notFound = await readFile(join(root, '404.html'));
	const prefix = meta.base + '/';
	const server = createServer(async (req, res) => {
		try {
			const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
			if (path.startsWith(prefix) && !path.split('/').includes('..') && !path.includes('\\')) {
				const file = path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : '');
				const content = await readFile(join(root, file));
				res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
				res.end(content);
				return;
			}
		} catch (error) {
			if (error.code !== 'ENOENT' && error.code !== 'EISDIR') {
				res.writeHead(500).end();
				return;
			}
		}
		res.writeHead(404, { 'Content-Type': types['.html'] }).end(notFound);
	});
	await new Promise((resolve, reject) => {
		server.once('error', reject);
		server.listen(0, '127.0.0.1', resolve);
	});
	const origin = 'http://127.0.0.1:' + server.address().port;
	return { base: origin + prefix, origin, stop: () => server.close() };
}
