const path = require( 'path' );
const { defineConfig, devices } = require( '@playwright/test' );

const ROOT_DIR = __dirname;
const PORT = process.env.ACLB_PLAYGROUND_PORT || '9402';
const BASE_URL = `http://127.0.0.1:${ PORT }`;

module.exports = defineConfig( {
	testDir: './tests/e2e',
	timeout: 60 * 1000,
	expect: {
		timeout: 10 * 1000,
	},
	fullyParallel: false,
	workers: 1,
	forbidOnly: !! process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: [
		[ 'list' ],
		[ 'html', { open: 'never' } ],
	],
	use: {
		baseURL: BASE_URL,
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices[ 'Desktop Chrome' ] },
		},
		{
			name: 'firefox',
			use: { ...devices[ 'Desktop Firefox' ] },
		},
		{
			name: 'webkit',
			use: { ...devices[ 'Desktop Safari' ] },
		},
	],
	webServer: {
		command: [
			'npx wp-playground-cli server',
			`--port=${ PORT }`,
			`--mount-before-install="${ ROOT_DIR }:/wordpress/wp-content/plugins/trail-edits-article-changelog"`,
			`--mount-before-install="${ path.join( ROOT_DIR, 'tests/e2e/fixtures/mu-plugins' ) }:/wordpress/wp-content/mu-plugins"`,
			'--blueprint=./tests/e2e/fixtures/e2e-blueprint.json',
		].join( ' ' ),
		url: `${ BASE_URL }/changelog-demo/`,
		reuseExistingServer: ! process.env.CI,
		timeout: 120 * 1000,
	},
} );
