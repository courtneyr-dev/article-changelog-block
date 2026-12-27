// Uses the plugin's editor script in a real browser: adds the changelog block, fills in an
// entry, opens the Trail Edits panel, publishes, reloads, and checks what came
// back.
//
// Usage: node tests/minimum-editor.mjs <site address>
// Run by tests/minimum-runtime.sh against the oldest supported WordPress.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const site = process.argv[ 2 ];
const block = 'article-changelog-block/ledger';
const summary = 'Written on the oldest supported WordPress.';

// Runs in the page. Finds the plugin's block and reports how it loaded.
const readBlock = ( blockName ) => {
	const blocks = window.wp.data.select( 'core/block-editor' ).getBlocks();
	return {
		invalid: blocks.filter( ( { isValid } ) => ! isValid ).map( ( { name } ) => name ),
		attributes: blocks.find( ( { name } ) => name === blockName )?.attributes,
	};
};

const browser = await chromium.launch();
const errors = [];
try {
	const page = await browser.newPage( { viewport: { width: 1440, height: 900 } } );
	page.setDefaultTimeout( 15_000 );
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );

	const openEditor = async ( path ) => {
		await page.goto( site + path );
		await page.waitForFunction( () => window.wp?.data?.select( 'core/editor' )?.getCurrentPostId() );
		await page.waitForFunction( () => window.wp.data.select( 'core/editor' ).__unstableIsEditorReady() );
		// WordPress opens its own sidebar as the editor starts, which would replace one opened sooner.
		await page.locator( '.interface-complementary-area' ).first().waitFor();
	};
	const selectBlock = async () => {
		await page.waitForFunction(
			( blockName ) =>
				window.wp.data.select( 'core/block-editor' ).getBlocks().some( ( { name } ) => name === blockName ),
			block
		);
		await page.evaluate( ( blockName ) => {
			const { dispatch, select } = window.wp.data;
			const { clientId } = select( 'core/block-editor' ).getBlocks().find( ( { name } ) => name === blockName );
			dispatch( 'core/block-editor' ).selectBlock( clientId );
			dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/block' );
		}, block );
	};

	await openEditor( '/wp-admin/post-new.php' );
	await page.evaluate( ( blockName ) => {
		const { dispatch } = window.wp.data;
		dispatch( 'core/editor' ).editPost( { title: 'Oldest WordPress' } );
		dispatch( 'core/block-editor' ).insertBlocks( window.wp.blocks.createBlock( blockName ) );
	}, block );
	await selectBlock();
	await canvas.getByLabel( 'Date for entry 1' ).fill( '2026-03-10' );
	await canvas.getByLabel( 'Kind for entry 1' ).selectOption( 'correction' );
	await canvas.getByLabel( 'Summary for entry 1' ).click();
	await page.keyboard.type( summary );

	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/document' )
	);
	const trailEdits = page.getByRole( 'button', { name: 'Trail Edits', exact: true } );
	await trailEdits.waitFor();
	if ( ( await trailEdits.getAttribute( 'aria-expanded' ) ) !== 'true' ) {
		await trailEdits.click();
	}
	await page.getByLabel( 'Track this post' ).waitFor();

	const post = await page.evaluate( async () => {
		const { dispatch, select } = window.wp.data;
		dispatch( 'core/editor' ).editPost( { status: 'publish' } );
		await Promise.race( [
			dispatch( 'core/editor' ).savePost(),
			new Promise( ( resolve, reject ) =>
				setTimeout( () => reject( new Error( 'The post took over 30 seconds to save' ) ), 30_000 )
			),
		] );
		return {
			saved: select( 'core/editor' ).didPostSaveRequestSucceed(),
			id: select( 'core/editor' ).getCurrentPostId(),
			link: select( 'core/editor' ).getPermalink(),
		};
	} );
	assert.equal( post.saved, true, 'The post did not save' );

	await openEditor( `/wp-admin/post.php?post=${ post.id }&action=edit` );
	await selectBlock();
	const reloaded = await page.evaluate( readBlock, block );
	assert.deepEqual( reloaded.invalid, [], 'Blocks that came back invalid' );
	const [ entry ] = reloaded.attributes.entries;
	assert.deepEqual( [ entry.isoDate, entry.kind, String( entry.summary ) ], [ '2026-03-10', 'correction', summary ] );
	assert.equal( await canvas.getByLabel( 'Kind for entry 1' ).inputValue(), 'correction' );
	assert.deepEqual( errors, [], 'JavaScript errors in the editor' );

	await page.goto( post.link );
	const changelog = page.locator( 'section.wp-block-article-changelog-block-ledger' );
	assert.match( await changelog.innerText(), new RegExp( summary ) );
	assert.equal( await changelog.locator( 'time' ).first().getAttribute( 'datetime' ), '2026-03-10' );
} catch ( error ) {
	console.error( error.message, '\nJavaScript errors in the editor:', errors );
	process.exitCode = 1;
} finally {
	await browser.close();
}
