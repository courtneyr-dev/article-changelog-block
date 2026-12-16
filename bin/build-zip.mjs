#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Parse CLI arguments for optional --out <path>.
 *
 * @param {string[]} argv       Raw CLI arguments after the script path.
 * @param {string}   defaultOut Default archive destination path.
 * @return {string} Resolved output ZIP file path.
 */
function parseOutputPath( argv, defaultOut ) {
	let outArg = null;

	for ( let index = 0; index < argv.length; index++ ) {
		const token = argv[ index ];
		if ( '--out' === token ) {
			const next = argv[ index + 1 ];
			if ( ! next || next.startsWith( '-' ) ) {
				throw new Error( 'Missing file path after --out.' );
			}
			outArg = next;
			index++;
		} else if ( token.startsWith( '--out=' ) ) {
			const value = token.slice( '--out='.length );
			if ( ! value ) {
				throw new Error( 'Missing file path after --out=.' );
			}
			outArg = value;
		} else {
			throw new Error( `Unsupported argument: ${ token }` );
		}
	}

	return path.resolve( outArg || defaultOut );
}

/**
 * Build a clean WordPress.org-compatible distribution ZIP using .distignore.
 */
function main() {
	const slug = 'trail-edits-article-changelog';
	const scriptDir = path.dirname( fileURLToPath( import.meta.url ) );
	const repoRoot = path.resolve( scriptDir, '..' );
	const distignorePath = path.join( repoRoot, '.distignore' );

	if ( ! fs.existsSync( distignorePath ) ) {
		throw new Error( `Missing .distignore file at ${ distignorePath }` );
	}

	const outPath = parseOutputPath(
		process.argv.slice( 2 ),
		path.join( repoRoot, `${ slug }.zip` )
	);

	const tmpRoot = fs.mkdtempSync(
		path.join( os.tmpdir(), `${ slug }-zip-` )
	);
	const stageDir = path.join( tmpRoot, slug );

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

		const requiredFiles = [
			'trail-edits-article-changelog.php',
			'includes/class-schema.php',
			'readme.txt',
			'LICENSE',
			'build/block.json',
			'build/index.js',
			'build/index.asset.php',
			'build/index.css',
			'build/style-index.css',
			'build/view.js',
			'build/view.asset.php',
		];

		for ( const relPath of requiredFiles ) {
			const absPath = path.join( stageDir, relPath );
			if ( ! fs.existsSync( absPath ) ) {
				throw new Error(
					`Required distribution file missing from staged archive: ${ relPath }`
				);
			}
		}

		fs.mkdirSync( path.dirname( outPath ), { recursive: true } );
		fs.rmSync( outPath, { force: true } );

		execFileSync( 'zip', [ '-rq', outPath, slug ], {
			cwd: tmpRoot,
		} );

		const stats = fs.statSync( outPath );
		process.stdout.write(
			`Created ${ outPath } (${ stats.size } bytes)\n`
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
