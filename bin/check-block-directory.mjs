#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_SHIPPED_PHP_BYTES = 10240;
const MAX_TOTAL_PACKAGE_BYTES = 1048576;

const FORBIDDEN_PATTERNS = [
	{ regex: /\bwp_localize_script\s*\(/, label: 'wp_localize_script()' },
	{ regex: /\bwp_add_inline_script\s*\(/, label: 'wp_add_inline_script()' },
	{ regex: /\badd_shortcode\s*\(/, label: 'add_shortcode()' },
	{ regex: /\bheader\s*\(/, label: 'header()' },
	{ regex: /\bwp_redirect\s*\(/, label: 'wp_redirect()' },
	{ regex: /\bwp_safe_redirect\s*\(/, label: 'wp_safe_redirect()' },
	{ regex: /\badd_menu_page\s*\(/, label: 'add_menu_page()' },
	{ regex: /\badd_submenu_page\s*\(/, label: 'add_submenu_page()' },
	{ regex: /\badd_options_page\s*\(/, label: 'add_options_page()' },
	{ regex: /\badd_management_page\s*\(/, label: 'add_management_page()' },
	{ regex: /\badd_theme_page\s*\(/, label: 'add_theme_page()' },
	{ regex: /\badd_plugins_page\s*\(/, label: 'add_plugins_page()' },
	{ regex: /\badd_users_page\s*\(/, label: 'add_users_page()' },
	{ regex: /\badd_dashboard_page\s*\(/, label: 'add_dashboard_page()' },
	{ regex: /\badd_posts_page\s*\(/, label: 'add_posts_page()' },
	{ regex: /\badd_pages_page\s*\(/, label: 'add_pages_page()' },
	{ regex: /\badd_comments_page\s*\(/, label: 'add_comments_page()' },
	{ regex: /\bregister_setting\s*\(/, label: 'register_setting()' },
	{ regex: /\badd_settings_section\s*\(/, label: 'add_settings_section()' },
	{ regex: /\badd_settings_field\s*\(/, label: 'add_settings_field()' },
	{ regex: /\beval\s*\(/i, label: 'eval()' },
	{ regex: /\bcreate_function\s*\(/i, label: 'create_function()' },
	{ regex: /\bextract\s*\(/i, label: 'extract()' },
];

/**
 * Recursively lists all file paths relative to a root directory.
 *
 * @param {string} dir      Current directory path.
 * @param {string} baseRoot Staged package root.
 * @return {string[]} Sorted relative file paths.
 */
function walkFiles( dir, baseRoot ) {
	const entries = fs.readdirSync( dir, { withFileTypes: true } );
	const files = [];

	for ( const entry of entries ) {
		const fullPath = path.join( dir, entry.name );
		if ( entry.isDirectory() ) {
			files.push( ...walkFiles( fullPath, baseRoot ) );
		} else if ( entry.isFile() ) {
			files.push( path.relative( baseRoot, fullPath ) );
		}
	}

	return files.sort();
}

/**
 * Strips PHP comments outside quoted strings using a single-pass scanner
 * so `#section` or `//` inside string literals stays intact.
 *
 * @param {string} source Raw PHP source code.
 * @return {string} PHP source without comments.
 */
function stripPhpComments( source ) {
	let out = '';
	let i = 0;
	const len = source.length;
	let quote = '';
	let escaped = false;

	while ( i < len ) {
		const ch = source[ i ];
		const next = source[ i + 1 ] || '';

		if ( quote ) {
			out += ch;
			if ( escaped ) {
				escaped = false;
			} else if ( ch === '\\' ) {
				escaped = true;
			} else if ( ch === quote ) {
				quote = '';
			}
			i++;
			continue;
		}

		if ( ch === "'" || ch === '"' ) {
			quote = ch;
			out += ch;
			i++;
			continue;
		}

		if ( ch === '/' && next === '*' ) {
			const end = source.indexOf( '*/', i + 2 );
			i = end === -1 ? len : end + 2;
			out += ' ';
			continue;
		}

		if ( ( ch === '/' && next === '/' ) || ch === '#' ) {
			const nl = source.indexOf( '\n', i );
			i = nl === -1 ? len : nl;
			continue;
		}

		out += ch;
		i++;
	}

	return out;
}

/**
 * Extracts a WordPress header value from plugin PHP or readme.txt text.
 *
 * @param {string} text  Header file contents.
 * @param {string} field Header field label.
 * @return {string} Trimmed field value or empty string.
 */
function extractHeader( text, field ) {
	const escaped = field.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );
	const match = new RegExp(
		`^\\s*(?:\\*\\s*)?${ escaped }:\\s*(.+)$`,
		'im'
	).exec( text );
	return match ? match[ 1 ].trim() : '';
}

/**
 * Resolves a block.json asset path string (`file:./...`) inside its block directory.
 *
 * @param {string} blockDir Directory holding block.json.
 * @param {string} ref      Asset reference string.
 * @return {string} Resolved file path.
 */
function resolveAssetRef( blockDir, ref ) {
	const clean = ref.startsWith( 'file:' ) ? ref.slice( 5 ) : ref;
	return path.resolve( blockDir, clean );
}

/**
 * Verifies a staged .distignore copy against WordPress.org Block Directory checks.
 */
function main() {
	const slug = 'trail-edits-article-changelog';
	const scriptDir = path.dirname( fileURLToPath( import.meta.url ) );
	const repoRoot = path.resolve( scriptDir, '..' );
	const distignorePath = path.join( repoRoot, '.distignore' );

	if ( ! fs.existsSync( distignorePath ) ) {
		throw new Error( `Missing .distignore at ${ distignorePath }` );
	}

	const tmpRoot = fs.mkdtempSync(
		path.join( os.tmpdir(), `${ slug }-check-` )
	);
	const stageDir = path.join( tmpRoot, slug );
	const failures = [];

	try {
		fs.mkdirSync( stageDir, { recursive: true } );
		execFileSync( 'rsync', [
			'-rc',
			'--delete',
			'--exclude-from',
			distignorePath,
			`${ repoRoot }/`,
			`${ stageDir }/`,
		] );

		const files = walkFiles( stageDir, stageDir );

		// 1. Validate total staged size (< 1 MB).
		let totalBytes = 0;
		for ( const rel of files ) {
			totalBytes += fs.statSync( path.join( stageDir, rel ) ).size;
		}
		if ( totalBytes >= MAX_TOTAL_PACKAGE_BYTES ) {
			failures.push(
				`Total staged package size ${ totalBytes } bytes exceeds ${ MAX_TOTAL_PACKAGE_BYTES } bytes.`
			);
		}

		// 2. Validate readme.txt (`block` tag, `== Source Code ==`, and header parity).
		const readmePath = path.join( stageDir, 'readme.txt' );
		const mainPluginPath = path.join( stageDir, `${ slug }.php` );
		if ( ! fs.existsSync( readmePath ) ) {
			failures.push( 'Missing readme.txt in staged package.' );
		} else {
			const readme = fs.readFileSync( readmePath, 'utf8' );
			const tagsRaw = extractHeader( readme, 'Tags' );
			const tags = tagsRaw
				? tagsRaw
						.split( ',' )
						.map( ( tag ) => tag.trim().toLowerCase() )
				: [];

			if ( ! tags.includes( 'block' ) ) {
				failures.push(
					'readme.txt must include the `block` tag in its Tags: header.'
				);
			}
			if ( ! /^==\s*Source Code\s*==$/im.test( readme ) ) {
				failures.push(
					'readme.txt must include an `== Source Code ==` section.'
				);
			}

			if ( fs.existsSync( mainPluginPath ) ) {
				const mainSrc = fs.readFileSync( mainPluginPath, 'utf8' );
				const pairs = [
					[ 'Version', 'Stable tag' ],
					[ 'Requires at least', 'Requires at least' ],
					[ 'Requires PHP', 'Requires PHP' ],
				];
				for ( const [ phpField, readmeField ] of pairs ) {
					const a = extractHeader( mainSrc, phpField );
					const b = extractHeader( readme, readmeField );
					if ( ! a || a !== b ) {
						failures.push(
							`Header mismatch between ${ slug }.php (${ phpField }="${ a }") and readme.txt (${ readmeField }="${ b }").`
						);
					}
				}
				if ( extractHeader( mainSrc, 'Tested up to' ) !== '' ) {
					failures.push(
						`${ slug }.php must not declare Tested up to (Plugin Check requires it only in readme.txt).`
					);
				}
				if ( extractHeader( readme, 'Tested up to' ) === '' ) {
					failures.push( 'readme.txt must declare Tested up to.' );
				}
			}
		}

		// 3. Validate exactly one block.json at build/block.json and parity with src/block.json.
		const blockJsonFiles = files.filter(
			( rel ) => path.basename( rel ) === 'block.json'
		);
		if (
			blockJsonFiles.length !== 1 ||
			blockJsonFiles[ 0 ] !== 'build/block.json'
		) {
			failures.push(
				`Expected exactly one block.json at build/block.json; found: ${
					blockJsonFiles.join( ', ' ) || 'none'
				}.`
			);
		}

		const blockJsonPath = path.join( stageDir, 'build/block.json' );
		const srcBlockJsonPath = path.join( repoRoot, 'src/block.json' );
		if ( fs.existsSync( blockJsonPath ) ) {
			const rawBuild = fs.readFileSync( blockJsonPath, 'utf8' );
			const metadata = JSON.parse( rawBuild );
			const blockDir = path.dirname( blockJsonPath );

			if ( fs.existsSync( srcBlockJsonPath ) ) {
				const rawSrc = fs.readFileSync( srcBlockJsonPath, 'utf8' );
				if (
					JSON.stringify( metadata ) !==
					JSON.stringify( JSON.parse( rawSrc ) )
				) {
					failures.push(
						'build/block.json differs from src/block.json.'
					);
				}
			}

			if ( metadata.apiVersion !== 3 ) {
				failures.push(
					`build/block.json apiVersion must be 3; got ${ metadata.apiVersion }.`
				);
			}
			if (
				typeof metadata.name !== 'string' ||
				! metadata.name.includes( '/' )
			) {
				failures.push(
					'build/block.json must declare a namespaced block name.'
				);
			}
			if (
				typeof metadata.textdomain !== 'string' ||
				metadata.textdomain.trim() === ''
			) {
				failures.push(
					'build/block.json must declare a non-empty textdomain.'
				);
			}
			if ( metadata.parent || metadata.ancestor ) {
				failures.push(
					'Top-level Block Directory block must not restrict parent or ancestor.'
				);
			}

			for ( const field of [
				'editorScript',
				'editorStyle',
				'style',
				'viewScript',
			] ) {
				const value = metadata[ field ];
				const refs = Array.isArray( value ) ? value : [ value ];
				for ( const ref of refs ) {
					if ( typeof ref !== 'string' || ! ref.trim() ) {
						failures.push(
							`build/block.json is missing asset reference for ${ field }.`
						);
						continue;
					}
					const resolved = resolveAssetRef( blockDir, ref );
					if ( ! fs.existsSync( resolved ) ) {
						failures.push(
							`Missing compiled asset for ${ field }: ${ path.relative(
								stageDir,
								resolved
							) }`
						);
					}
					if (
						( field === 'editorScript' ||
							field === 'viewScript' ) &&
						resolved.endsWith( '.js' )
					) {
						const assetPhp = resolved.replace(
							/\.js$/,
							'.asset.php'
						);
						if ( ! fs.existsSync( assetPhp ) ) {
							failures.push(
								`Missing dependency manifest for ${ field }: ${ path.relative(
									stageDir,
									assetPhp
								) }`
							);
						}
					}
				}
			}
		}

		// 4. Validate shipped PHP size (< 10 KB), register_block_type, and forbidden calls.
		const phpFiles = files.filter(
			( rel ) =>
				rel.endsWith( '.php' ) &&
				! rel.startsWith( 'vendor/' ) &&
				! rel.endsWith( '.asset.php' )
		);
		const allPhpFiles = files.filter(
			( rel ) => rel.endsWith( '.php' ) && ! rel.startsWith( 'vendor/' )
		);

		let phpBytes = 0;
		let hasRegisterBlockType = false;

		for ( const rel of allPhpFiles ) {
			const absPath = path.join( stageDir, rel );
			const stat = fs.statSync( absPath );
			phpBytes += stat.size;
		}

		for ( const rel of phpFiles ) {
			const absPath = path.join( stageDir, rel );
			const src = fs.readFileSync( absPath, 'utf8' );
			const codeOnly = stripPhpComments( src );

			if ( /\bregister_block_type\s*\(/.test( codeOnly ) ) {
				hasRegisterBlockType = true;
			}

			for ( const { regex, label } of FORBIDDEN_PATTERNS ) {
				if ( regex.test( codeOnly ) ) {
					failures.push(
						`Forbidden Block Directory call ${ label } found in ${ rel }.`
					);
				}
			}
		}

		if ( phpBytes >= MAX_SHIPPED_PHP_BYTES ) {
			failures.push(
				`Shipped PHP size (${ phpBytes } bytes) must stay strictly under ${ MAX_SHIPPED_PHP_BYTES } bytes.`
			);
		}

		if ( ! hasRegisterBlockType ) {
			failures.push( 'Shipped PHP must invoke register_block_type().' );
		}

		if ( failures.length > 0 ) {
			throw new Error(
				`Block Directory check failed:\n- ${ failures.join( '\n- ' ) }`
			);
		}

		process.stdout.write(
			`Block Directory check passed: ${ files.length } shipped files, ${ phpBytes } PHP bytes (< ${ MAX_SHIPPED_PHP_BYTES }), ${ totalBytes } total bytes (< ${ MAX_TOTAL_PACKAGE_BYTES }).\n`
		);
	} finally {
		fs.rmSync( tmpRoot, { recursive: true, force: true } );
	}
}

try {
	main();
} catch ( error ) {
	const message = error instanceof Error ? error.message : String( error );
	process.stderr.write( `${ message }\n` );
	process.exitCode = 1;
}
