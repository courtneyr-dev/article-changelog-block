import { LinkChecker } from 'linkinator';
import { startPreview } from './preview-server.mjs';
import meta from '../src/site-meta.mjs';

const { base, origin, stop } = await startPreview();
try {
	const result = await new LinkChecker().check({
		path: base,
		recurse: true,
		linksToSkip: async (link) => {
			const url = new URL(link, base);
			return url.origin !== origin;
		},
	});
	const broken = result.links.filter((link) => link.state === 'BROKEN');
	console.log(`Checked ${result.links.length} links in ${meta.base}/. Found ${broken.length} broken links.`);
	for (const link of broken) console.error(`${link.status} ${link.url} on ${link.parent}`);
	if (!result.passed || !result.links.length || broken.length) process.exitCode = 1;
} finally {
	stop();
}
