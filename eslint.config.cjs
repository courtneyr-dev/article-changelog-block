const defaultConfig = require( '@wordpress/scripts/config/eslint.config.cjs' );

module.exports = [
	...defaultConfig,
	{
		settings: {
			'import/core-modules': [
				'@wordpress/a11y',
				'@wordpress/block-editor',
				'@wordpress/blocks',
				'@wordpress/components',
				'@wordpress/data',
				'@wordpress/element',
				'@wordpress/date',
				'@wordpress/editor',
				'@wordpress/escape-html',
				'@wordpress/plugins',
				'@wordpress/i18n',
			],
		},
	},
	{
		files: [ 'bin/**/*.mjs' ],
		languageOptions: {
			globals: {
				process: 'readonly',
				console: 'readonly',
			},
		},
	},
];
