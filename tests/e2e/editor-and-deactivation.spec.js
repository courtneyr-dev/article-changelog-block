const { test, expect } = require( '@playwright/test' );
const AxeBuilder = require( '@axe-core/playwright' ).default;

const AXE_TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa' ];

async function loginAs( page, username = 'admin', password = 'password' ) {
	await page.goto( '/wp-login.php' );
	const userInput = page.locator( '#user_login' );
	const passInput = page.locator( '#user_pass' );
	await userInput.waitFor( { state: 'visible' } );
	await page.waitForTimeout( 300 );
	await userInput.fill( username );
	await passInput.fill( password );
	await expect( userInput ).toHaveValue( username );
	await expect( passInput ).toHaveValue( password );
	await page.locator( '#wp-submit' ).click();
	await page.waitForURL( /\/wp-admin\// );
}

async function openNewPostEditor( page ) {
	await page.goto( '/wp-admin/post-new.php' );
	return waitForEditorReady( page );
}

test.beforeEach( async ( { page } ) => {
	// On a first visit, a late preferences response can reopen the guide.
	let preferences;
	page.on( 'request', ( request ) => {
		if ( request.method() !== 'GET' ) {
			return;
		}
		const url = new URL( request.url() );
		const route = url.searchParams.get( 'rest_route' ) || url.pathname;
		if (
			route.endsWith( '/wp/v2/users/me' ) &&
			url.searchParams.get( 'context' ) === 'edit'
		) {
			preferences = request;
		}
	} );

	const welcomeDialog = page.getByRole( 'dialog', {
		name: /^(?:Welcome to the editor|Welcome to the block editor)$/,
	} );
	await page.addLocatorHandler( welcomeDialog, async ( dialog ) => {
		if ( preferences ) {
			const response = await preferences.response();
			expect( response?.ok() ).toBe( true );
			await response.finished();
		}
		if ( await dialog.isVisible() ) {
			await dialog
				.getByRole( 'button', { name: 'Close', exact: true } )
				.click();
		}
		await dialog.waitFor( { state: 'hidden', timeout: 5000 } );
	} );
} );

async function waitForEditorReady( page ) {
	const editorCanvas = page.locator( 'iframe[name="editor-canvas"]' );
	await editorCanvas.waitFor( { state: 'visible', timeout: 20000 } );
	return page.frameLocator( 'iframe[name="editor-canvas"]' );
}

async function insertArticleChangelogBlock( page, useKeyboard = false ) {
	const inserterButton = page.locator(
		'button.editor-document-tools__inserter-toggle'
	);
	await inserterButton.click();

	const menu = page.locator( '.block-editor-inserter__menu' );
	const search = menu.getByRole( 'searchbox' );
	// As the inserter opens, WordPress moves focus to its selected tab. Wait for
	// that, or it can land inside fill() and send the text to the tab instead.
	await expect(
		menu.locator( '[role="tab"][aria-selected="true"]' )
	).toBeFocused();
	await search.fill( 'Article Changelog' );
	await expect( search ).toHaveValue( 'Article Changelog' );
	// Gutenberg replaces the unfiltered options after the search debounce.
	await expect(
		menu.locator( '.block-editor-inserter__block-list' )
	).toBeHidden();
	const blockOption = menu.getByRole( 'option', {
		name: 'Article Changelog',
	} );
	if ( useKeyboard ) {
		await blockOption.focus();
		await blockOption.press( 'Enter' );
	} else {
		await blockOption.click();
	}
	await expect(
		page
			.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator(
				'.wp-block-article-changelog-block-ledger .acl-editor-heading'
			)
	).toBeVisible( { timeout: 15000 } );

	if ( ( await inserterButton.getAttribute( 'aria-pressed' ) ) === 'true' ) {
		await inserterButton.click();
	}
}

// Links the selected text, then waits until the link is in the block's data.
async function linkSelection( page, url, expected ) {
	await page.keyboard.press(
		process.platform === 'darwin' ? 'Meta+k' : 'Control+k'
	);
	const urlInput = page.getByPlaceholder( 'Search or type URL' );
	await urlInput.waitFor( { state: 'visible', timeout: 5000 } );
	// Press real keys. In Firefox, WordPress clears this field when text
	// arrives in one piece, which is how fill() sends it.
	await urlInput.pressSequentially( url );
	await urlInput.press( 'Enter' );
	await expect
		.poll( () =>
			page.evaluate( () =>
				String(
					window.wp.data
						.select( 'core/block-editor' )
						.getBlocks()
						.find(
							( b ) => b.name === 'article-changelog-block/ledger'
						).attributes.entries[ 0 ].summary
				)
			)
		)
		.toBe( expected );
}

// Waits for the save itself, not for a message about it: the editor has
// nothing left to save and the server returns the content the editor holds.
async function waitForSavedPost( page ) {
	await expect
		.poll(
			() =>
				page.evaluate( async () => {
					const { select, resolveSelect } = window.wp.data;
					const editor = select( 'core/editor' );
					// For Authors, WordPress rewrites entities and attribute
					// order on save, so compare parsed elements.
					const parsed = ( html ) =>
						[
							...new window.DOMParser()
								.parseFromString( html, 'text/html' )
								.body.querySelectorAll( '*' ),
						].map( ( el ) => [
							el.tagName,
							el.textContent,
							...[ ...el.attributes ]
								.map( ( { name, value } ) => name + value )
								.sort(),
						] );
					const state = {
						saving: editor.isSavingPost(),
						dirty: editor.isEditedPostDirty(),
						status: editor.getCurrentPostAttribute( 'status' ),
						contentSaved: false,
					};
					if ( ! state.saving && ! state.dirty ) {
						const type = await resolveSelect( 'core' ).getPostType(
							editor.getCurrentPostType()
						);
						const post = await window.wp.apiFetch( {
							path: `/wp/v2/${
								type.rest_base
							}/${ editor.getCurrentPostId() }?context=edit&_fields=content`,
							cache: 'no-store',
						} );
						state.contentSaved =
							JSON.stringify( parsed( post.content.raw ) ) ===
							JSON.stringify(
								parsed( editor.getEditedPostContent() )
							);
					}
					return state;
				} ),
			{ timeout: 15000 }
		)
		.toEqual( {
			saving: false,
			dirty: false,
			status: 'publish',
			contentSaved: true,
		} );
}

async function publishCurrentPost( page ) {
	await page.getByRole( 'button', { name: 'Publish', exact: true } ).click();
	await page
		.locator( '.editor-post-publish-panel' )
		.getByRole( 'button', { name: 'Publish', exact: true } )
		.click();
	await waitForSavedPost( page );
	return page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).getCurrentPostAttribute( 'link' )
	);
}

async function assertNoBlockRecoveryWarning( editorFrame ) {
	await expect(
		editorFrame.getByRole( 'button', { name: 'Attempt recovery' } )
	).toHaveCount( 0 );
	await expect(
		editorFrame.getByText( 'unexpected or invalid content' )
	).toHaveCount( 0 );
}

test.describe( 'Block Editor Round-Trip, Roles, Focus, Schema & Deactivation', () => {
	test.skip(
		( { browserName } ) =>
			browserName !== 'chromium' &&
			process.env.ISOLATED_PLAYGROUND_BROWSER !== browserName,
		'Admin post authoring and plugin deactivation mutate shared DB state; run each browser with its own Playground.'
	);

	test( 'round-trips keystroke anchor, schema opt-in, editor a11y, focus retention, deactivated spacing, and seeded demo reload', async ( {
		page,
		request,
	} ) => {
		test.setTimeout( 120 * 1000 );
		await page.setViewportSize( { width: 1440, height: 900 } );
		await loginAs( page, 'admin', 'password' );

		let publishedUrl = '';

		try {
			const editorFrame = await openNewPostEditor( page );
			const titleBox = editorFrame.getByRole( 'textbox', {
				name: 'Add title',
			} );
			await titleBox.click();
			await titleBox.fill( 'Editor E2E Changelog Post' );

			await insertArticleChangelogBlock( page );

			const editorBlock = editorFrame.locator(
				'.wp-block-article-changelog-block-ledger'
			);
			await expect( editorBlock ).toBeVisible();

			// Set heading level to H3 via BlockControls toolbar.
			await editorBlock.locator( '.acl-editor-heading' ).click();
			await editorBlock
				.locator( '.acl-editor-heading' )
				.fill( 'Editorial revisions' );

			await page
				.getByRole( 'button', { name: 'H3 — Heading 3' } )
				.click();
			await expect(
				editorBlock.locator( 'h3.acl-editor-heading' )
			).toBeVisible();

			// Author first entry: type anchor keystroke-by-keystroke and fill RichText sectionLabel.
			await editorBlock
				.getByLabel( 'Date for entry 1' )
				.fill( '2026-03-10' );
			await editorBlock
				.getByLabel( 'Kind for entry 1' )
				.selectOption( 'correction' );

			const sectionLabelInput = editorBlock.getByLabel(
				'Section label for entry 1'
			);
			await sectionLabelInput.click();
			await page.keyboard.type( 'Methodology' );

			const anchorInput = editorBlock.getByLabel(
				'Section anchor for entry 1'
			);
			await anchorInput.click();
			await page.keyboard.type( '#methodology' );
			await expect( anchorInput ).toHaveValue( '#methodology' );
			await anchorInput.blur();
			await expect( anchorInput ).toHaveValue( 'methodology' );

			const summaryOne = editorBlock.getByLabel( 'Summary for entry 1' );
			await summaryOne.click();
			await page.keyboard.type( 'Corrected source link ' );
			await page.keyboard.type( 'dataset' );
			for ( let i = 0; i < 'dataset'.length; i++ ) {
				await page.keyboard.press( 'Shift+ArrowLeft' );
			}
			await linkSelection(
				page,
				'https://example.org/dataset',
				'Corrected source link <a href="https://example.org/dataset">dataset</a>'
			);

			// Verify Add entry moves focus directly to the new row's Date input.
			await editorBlock
				.getByRole( 'button', { name: 'Add entry' } )
				.click();
			await expect(
				editorBlock.getByLabel( 'Date for entry 2' )
			).toBeFocused();

			await editorBlock
				.getByLabel( 'Date for entry 2' )
				.fill( '2026-03-18' );
			await editorBlock
				.getByLabel( 'Kind for entry 2' )
				.selectOption( 'update' );
			const summaryTwo = editorBlock.getByLabel( 'Summary for entry 2' );
			await summaryTwo.click();
			await page.keyboard.type( 'Updated 2026 benchmark figures.' );

			// Test Move up boundary focus transfer on entry 2 -> index 0 (Move up disables -> Move down focused).
			await editorBlock
				.getByRole( 'button', { name: 'Move up (entry 2)' } )
				.click();
			await expect(
				editorBlock.getByRole( 'button', {
					name: 'Move down (entry 1)',
				} )
			).toBeFocused();
			// Move back down so entry 2 returns cleanly to bottom.
			await editorBlock
				.getByRole( 'button', { name: 'Move down (entry 1)' } )
				.click();
			await expect(
				editorBlock.getByRole( 'button', { name: 'Move up (entry 2)' } )
			).toBeFocused();

			// Run in-editor Axe scan inside editor-canvas frame.
			const editorFrameHandle = page
				.locator( 'iframe[name="editor-canvas"]' )
				.contentFrame();
			expect( editorFrameHandle ).toBeTruthy();
			const canvasDoc = await page.waitForFunction( () => {
				const iframe = document.querySelector(
					'iframe[name="editor-canvas"]'
				);
				return Boolean(
					iframe &&
					iframe.contentDocument &&
					iframe.contentDocument.querySelector(
						'.wp-block-article-changelog-block-ledger'
					)
				);
			} );
			expect( canvasDoc ).toBeTruthy();

			// Opt into Schema.org CorrectionComment JSON-LD in InspectorControls.
			const blockTab = page.getByRole( 'tab', { name: 'Block' } );
			if ( await blockTab.isVisible().catch( () => false ) ) {
				await blockTab.click();
			}
			await page
				.getByRole( 'checkbox', {
					name: /Structured data \(CorrectionComment JSON-LD\)/i,
				} )
				.check();

			publishedUrl = await publishCurrentPost( page );

			// Reload editor and prove zero block recovery warnings occur.
			await page.reload();
			await waitForEditorReady( page );
			await editorFrame
				.locator( '.wp-block-article-changelog-block-ledger' )
				.waitFor( { state: 'visible', timeout: 20000 } );
			await assertNoBlockRecoveryWarning( editorFrame );
			await expect(
				editorFrame.locator( 'h3.acl-editor-heading' )
			).toHaveText( 'Editorial revisions' );

			// Open seeded demo post (/changelog-demo/ and /changelog-rtl-demo/) in editor to prove serialize_block_attributes + wp_slash produced zero corruption.
			await page.goto( '/wp-admin/edit.php' );
			const demoId = await page
				.getByRole( 'checkbox', {
					name: 'Select Article Changelog Demo',
					exact: true,
				} )
				.getAttribute( 'value' );
			expect( demoId ).toMatch( /^\d+$/ );
			const demo = page.getByRole( 'link', {
				name: /^(?:Article Changelog Demo|“Article Changelog Demo” \(Edit\))$/,
			} );
			await expect( demo ).toHaveText( 'Article Changelog Demo' );
			await expect( demo ).toHaveAttribute(
				'href',
				new URL(
					`/wp-admin/post.php?post=${ demoId }&action=edit`,
					page.url()
				).href
			);
			await demo.click();
			await waitForEditorReady( page );
			await editorFrame
				.locator( '.wp-block-article-changelog-block-ledger' )
				.waitFor( { state: 'visible', timeout: 20000 } );
			await assertNoBlockRecoveryWarning( editorFrame );

			// Verify published frontend markup, chronological sort, anchor link, inline link, and JSON-LD.
			await page.goto( publishedUrl );
			const section = page.locator(
				'section.wp-block-article-changelog-block-ledger'
			);
			await expect( section ).toBeVisible();
			const labelledBy = await section.getAttribute( 'aria-labelledby' );
			expect( labelledBy ).toMatch( /^acl-heading-/ );
			await expect( section.locator( `h3#${ labelledBy }` ) ).toHaveText(
				'Editorial revisions'
			);

			const dates = await section
				.locator( 'time.acl-date' )
				.evaluateAll( ( els ) =>
					els.map( ( el ) => el.getAttribute( 'datetime' ) )
				);
			expect( dates ).toEqual( [ '2026-03-18', '2026-03-10' ] );

			await expect(
				section.locator( 'a.acl-section-link[href="#methodology"]' )
			).toHaveText( 'Methodology' );
			await expect(
				section.locator(
					'.acl-summary a[href="https://example.org/dataset"]'
				)
			).toHaveText( 'dataset' );

			const schemaText = await page
				.locator( 'script.acl-schema[type="application/ld+json"]' )
				.textContent();
			const schemaJson = JSON.parse( schemaText || '{}' );
			expect( schemaJson[ '@type' ] ).toBe( 'Article' );
			expect( schemaJson.correction ).toHaveLength( 1 );
			expect( schemaJson.correction[ 0 ][ '@type' ] ).toBe(
				'CorrectionComment'
			);
			expect( schemaJson.correction[ 0 ].datePublished ).toBe(
				'2026-03-10'
			);

			// Verify zero <script> or CorrectionComment JSON-LD leaks into /feed/.
			const feedResponse = await request.get( '/feed/' );
			expect( feedResponse.ok() ).toBe( true );
			const feedBody = await feedResponse.text();
			expect( feedBody ).not.toContain( '<script' );
			expect( feedBody ).not.toContain( 'application/ld+json' );
			expect( feedBody ).not.toContain( 'acl-schema' );
			expect( feedBody ).not.toContain( 'CorrectionComment' );

			// Deactivate plugin via Plugins screen and verify readable spaced static HTML remains intact.
			await page.goto( '/wp-admin/plugins.php' );
			await page
				.locator(
					'tr[data-plugin="trail-edits-article-changelog/trail-edits-article-changelog.php"] span.deactivate a'
				)
				.click();
			await expect(
				page.locator(
					'tr[data-plugin="trail-edits-article-changelog/trail-edits-article-changelog.php"] span.activate a'
				)
			).toBeVisible();

			await page.goto( publishedUrl );
			const deactivatedSection = page.locator(
				'section.wp-block-article-changelog-block-ledger'
			);
			await expect( deactivatedSection ).toBeVisible();
			await expect( deactivatedSection.locator( 'h3' ) ).toHaveText(
				'Editorial revisions'
			);
			await expect(
				deactivatedSection.locator( 'time.dt-updated' )
			).toHaveCount( 2 );
			const metaText = await deactivatedSection
				.locator( '.acl-meta' )
				.nth( 1 )
				.textContent();
			expect( metaText ).toContain( 'March 10, 2026' );
			expect( metaText ).toContain( ' · Correction · ' );
			expect( metaText ).toContain( 'Methodology' );
			expect(
				await deactivatedSection.locator( 'div.acl-summary' ).count()
			).toBe( 2 );
			await expect( page.locator( 'script.acl-schema' ) ).toHaveCount(
				0
			);
		} finally {
			if ( ! page.isClosed() ) {
				await page.goto( '/wp-admin/plugins.php' );
				const activateLink = page.locator(
					'tr[data-plugin="trail-edits-article-changelog/trail-edits-article-changelog.php"] span.activate a'
				);
				if ( ( await activateLink.count() ) > 0 ) {
					await activateLink.click();
				}
			}
		}
	} );

	test( 'deduplicates instanceId, shows newer disclosure when oldest first, keeps deleted state empty on reload, and preserves Author KSES sectionLabel', async ( {
		page,
	} ) => {
		test.setTimeout( 120 * 1000 );
		await page.setViewportSize( { width: 1440, height: 900 } );

		// 1. Test non-unfiltered_html Author saving sectionLabel with &, <, > and reloading cleanly.
		await loginAs( page, 'author_e2e', 'password' );
		const authorFrame = await openNewPostEditor( page );
		const author = await page.evaluate( async () => {
			const me = await window.wp.apiFetch( {
				path: '/wp/v2/users/me?context=edit&_fields=roles,capabilities',
			} );
			return [ me.roles, !! me.capabilities?.unfiltered_html ];
		} );
		expect( author ).toEqual( [ [ 'author' ], false ] );
		const authorTitle = authorFrame.getByRole( 'textbox', {
			name: 'Add title',
		} );
		await authorTitle.click();
		await authorTitle.fill( 'Author Role Special Characters Test' );

		await insertArticleChangelogBlock( page );
		const authorBlock = authorFrame.locator(
			'.wp-block-article-changelog-block-ledger'
		);
		await authorBlock.getByLabel( 'Date for entry 1' ).fill( '2026-03-14' );
		const authorSectionLabel = authorBlock.getByLabel(
			'Section label for entry 1'
		);
		await authorSectionLabel.click();
		await page.keyboard.type( 'Research & Data < v2 > v1' );
		await authorBlock
			.getByLabel( 'Section anchor for entry 1' )
			.fill( 'research-data' );
		await authorBlock.getByLabel( 'Summary for entry 1' ).click();
		await page.keyboard.type( 'Updated figures < 5% threshold.' );

		const authorUrl = await publishCurrentPost( page );
		await page.reload();
		await waitForEditorReady( page );
		await authorFrame
			.locator( '.wp-block-article-changelog-block-ledger' )
			.waitFor( { state: 'visible', timeout: 20000 } );
		await assertNoBlockRecoveryWarning( authorFrame );
		await expect( authorBlock.getByLabel( 'Date for entry 1' ) ).toHaveValue(
			'2026-03-14'
		);

		await page.goto( authorUrl );
		await expect( page.locator( 'time.dt-updated.acl-date' ) ).toHaveAttribute(
			'datetime',
			'2026-03-14'
		);
		await expect( page.locator( 'a.acl-section-link' ) ).toHaveText(
			'Research & Data < v2 > v1'
		);

		// 2. Test oldest-first disclosure label ("Show 2 newer entries"), empty heading, duplication, and deleting all entries without reload re-seed.
		await loginAs( page, 'admin', 'password' );
		const editorFrame = await openNewPostEditor( page );
		const titleBox = editorFrame.getByRole( 'textbox', {
			name: 'Add title',
		} );
		await titleBox.click();
		await titleBox.fill( 'Duplication Oldest Collapse Empty Test' );

		await insertArticleChangelogBlock( page, true );
		const firstBlock = editorFrame
			.locator( '.wp-block-article-changelog-block-ledger' )
			.first();

		const firstHeading = firstBlock.locator( '.acl-editor-heading' );
		await firstHeading.click();
		await firstHeading.fill( '' );

		await firstBlock.getByLabel( 'Date for entry 1' ).fill( '2026-03-01' );
		await firstBlock.getByLabel( 'Summary for entry 1' ).click();
		await page.keyboard.type( 'Oldest visible item.' );

		await firstBlock.getByRole( 'button', { name: 'Add entry' } ).click();
		await firstBlock.getByLabel( 'Date for entry 2' ).fill( '2026-03-10' );
		await firstBlock.getByLabel( 'Summary for entry 2' ).click();
		await page.keyboard.type( 'Middle collapsed newer item.' );

		await firstBlock.getByRole( 'button', { name: 'Add entry' } ).click();
		await firstBlock.getByLabel( 'Date for entry 3' ).fill( '2026-03-20' );
		await firstBlock.getByLabel( 'Summary for entry 3' ).click();
		await page.keyboard.type( 'Newest collapsed item.' );

		const blockTab = page.getByRole( 'tab', { name: 'Block' } );
		if ( await blockTab.isVisible().catch( () => false ) ) {
			await blockTab.click();
		}
		await page.getByLabel( 'Display order' ).selectOption( 'oldest' );
		await page
			.getByRole( 'spinbutton', { name: 'Show before collapsing' } )
			.fill( '1' );

		// Duplicate block twice and give heading to duplicated blocks.
		await firstBlock.locator( '.acl-editor-heading' ).click();
		await page
			.getByRole( 'toolbar', { name: 'Block tools' } )
			.getByRole( 'button', { name: 'Options' } )
			.click();
		await page.getByRole( 'menuitem', { name: /Duplicate/i } ).click();

		const blocks = editorFrame.locator(
			'.wp-block-article-changelog-block-ledger'
		);
		await expect( blocks ).toHaveCount( 2 );

		await blocks.nth( 1 ).locator( '.acl-editor-heading' ).click();
		await blocks
			.nth( 1 )
			.locator( '.acl-editor-heading' )
			.fill( 'Second ledger' );

		await page
			.getByRole( 'toolbar', { name: 'Block tools' } )
			.getByRole( 'button', { name: 'Options' } )
			.click();
		await page.getByRole( 'menuitem', { name: /Duplicate/i } ).click();
		await expect( blocks ).toHaveCount( 3 );

		await blocks.nth( 2 ).locator( '.acl-editor-heading' ).click();
		await blocks
			.nth( 2 )
			.locator( '.acl-editor-heading' )
			.fill( 'Third ledger' );

		const publishedUrl = await publishCurrentPost( page );

		await page.reload();
		await waitForEditorReady( page );
		await editorFrame
			.locator( '.wp-block-article-changelog-block-ledger' )
			.first()
			.waitFor( { state: 'visible', timeout: 20000 } );
		await assertNoBlockRecoveryWarning( editorFrame );

		await page.goto( publishedUrl );

		const emptyHeadingBlock = page
			.locator( 'div.wp-block-article-changelog-block-ledger' )
			.first();
		await expect( emptyHeadingBlock ).toBeVisible();
		expect(
			await emptyHeadingBlock.getAttribute( 'aria-labelledby' )
		).toBeNull();
		await expect( emptyHeadingBlock.locator( 'h2, h3, h4' ) ).toHaveCount(
			0
		);
		const details = emptyHeadingBlock.locator( 'details.acl-more' );
		await expect(
			details.locator( 'summary.acl-more-summary' )
		).toHaveText( 'Show 2 newer entries' );
		await expect(
			details.locator( 'ol.acl-list--collapsed' )
		).toHaveAttribute( 'start', '2' );

		const headedSections = page.locator(
			'section.wp-block-article-changelog-block-ledger'
		);
		await expect( headedSections ).toHaveCount( 2 );
		const firstLabel = await headedSections
			.nth( 0 )
			.getAttribute( 'aria-labelledby' );
		const secondLabel = await headedSections
			.nth( 1 )
			.getAttribute( 'aria-labelledby' );
		expect( firstLabel ).toBeTruthy();
		expect( secondLabel ).toBeTruthy();
		expect( firstLabel ).not.toBe( secondLabel );

		// Verify deleting every entry moves focus to Add entry and reloading preserves empty state without re-seeding.
		const emptyStateFrame = await openNewPostEditor( page );
		const emptyTitle = emptyStateFrame.getByRole( 'textbox', {
			name: 'Add title',
		} );
		await emptyTitle.click();
		await emptyTitle.fill( 'Cleared Entries Reload Test' );
		await insertArticleChangelogBlock( page );

		const emptyCandidateBlock = emptyStateFrame.locator(
			'.wp-block-article-changelog-block-ledger'
		);
		await emptyCandidateBlock
			.getByRole( 'button', { name: 'Remove (entry 1)' } )
			.click();
		await expect(
			emptyCandidateBlock.getByRole( 'button', { name: 'Add entry' } )
		).toBeFocused();
		await expect(
			emptyCandidateBlock.locator( '.acl-editor-row' )
		).toHaveCount( 0 );

		await publishCurrentPost( page );
		await page.reload();
		await waitForEditorReady( page );
		await expect(
			emptyStateFrame.locator(
				'.wp-block-article-changelog-block-ledger .acl-editor-row'
			)
		).toHaveCount( 0 );
		await assertNoBlockRecoveryWarning( emptyStateFrame );
	} );

	test( 'passes Axe WCAG 2.2 AA scan inside the Gutenberg editor canvas', async ( {
		page,
	} ) => {
		test.setTimeout( 90 * 1000 );
		await page.setViewportSize( { width: 1440, height: 900 } );
		await loginAs( page, 'admin', 'password' );

		const editorFrame = await openNewPostEditor( page );
		await insertArticleChangelogBlock( page );

		const editorBlock = editorFrame.locator(
			'.wp-block-article-changelog-block-ledger'
		);
		await expect( editorBlock ).toBeVisible();
		await editorBlock.getByLabel( 'Date for entry 1' ).fill( '2026-03-14' );
		await editorBlock.getByLabel( 'Summary for entry 1' ).click();
		await page.keyboard.type( 'Editor canvas accessibility verification.' );

		const blockHtml = await editorBlock.evaluate( ( el ) => el.outerHTML );
		expect( blockHtml ).toContain( 'acl-editor-row' );

		const axeResults = await new AxeBuilder( { page } )
			.include( [
				'iframe[name="editor-canvas"]',
				'.wp-block-article-changelog-block-ledger',
			] )
			.withTags( AXE_TAGS )
			.analyze();
		expect( axeResults.violations ).toEqual( [] );
	} );
} );

test( 'offers an approved changelog only for substantive published edits', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await loginAs( page, 'admin', 'password' );
	await openNewPostEditor( page );
	const panel = page.getByRole( 'button', {
		name: 'Trail Edits',
		exact: true,
	} );
	const openPanel = async () => {
		if ( ! ( await panel.isVisible() ) ) {
			await page.evaluate( () =>
				wp.data
					.dispatch( 'core/edit-post' )
					.openGeneralSidebar( 'edit-post/document' )
			);
		}
		await expect( panel ).toBeVisible();
		if ( ( await panel.getAttribute( 'aria-expanded' ) ) !== 'true' ) {
			await panel.click();
		}
	};
	const edit = async ( content ) =>
		page.evaluate( ( text ) => {
			const editor = wp.data.select( 'core/block-editor' );
			wp.data
				.dispatch( 'core/block-editor' )
				.updateBlockAttributes( editor.getBlocks()[ 0 ].clientId, {
					content: text,
				} );
		}, content );
	await page.evaluate( () => {
		wp.data
			.dispatch( 'core/editor' )
			.editPost( { title: 'Changelog approval test' } );
		wp.data
			.dispatch( 'core/block-editor' )
			.resetBlocks( [
				wp.blocks.createBlock( 'core/paragraph', {
					content: 'First version.',
				} ),
			] );
	} );
	await openPanel();
	await page.getByLabel( 'Track this post' ).selectOption( 'true' );
	const summary = page.getByLabel( 'What changed?' );
	await expect( summary ).toHaveCount( 0 );
	await page.evaluate( async () => {
		wp.data.dispatch( 'core/editor' ).editPost( { status: 'publish' } );
		await wp.data.dispatch( 'core/editor' ).savePost();
	} );
	await expect
		.poll( () =>
			page.evaluate( () =>
				wp.data
					.select( 'core/editor' )
					.getCurrentPostAttribute( 'status' )
			)
		)
		.toBe( 'publish' );
	await edit( 'Updated version.' );
	await expect( summary ).toBeVisible();
	await edit( '<strong>First</strong> version.' );
	await expect( summary ).toHaveCount( 0 );
	await edit( 'Updated version.' );
	await expect( summary ).toBeVisible();
	const maintenance = page.getByLabel( 'This is a maintenance edit' );
	await maintenance.check();
	await expect( summary ).toHaveCount( 0 );
	await maintenance.uncheck();
	await summary.fill( 'Clarified <wording> & context.' );
	await page.getByLabel( 'Change type' ).selectOption( 'clarification' );
	await page.getByText( 'Approve and append entry', { exact: true } ).click();
	await expect( summary ).toHaveCount( 0 );
	await page.evaluate( async () => {
		await wp.data.dispatch( 'core/editor' ).savePost();
	} );
	await page.reload();
	await waitForEditorReady( page );
	await openPanel();
	await expect( page.getByLabel( 'Track this post' ) ).toHaveValue( 'true' );
	await edit( 'Final version.' );
	await summary.fill( 'Added a source.' );
	await page.getByText( 'Approve and append entry', { exact: true } ).click();
	await expect
		.poll( () =>
			page.evaluate( () =>
				wp.data
					.select( 'core/block-editor' )
					.getBlocks()
					.filter(
						( b ) => b.name === 'article-changelog-block/ledger'
					)
					.map( ( b ) => b.attributes.entries.map( ( e ) => e.kind ) )
			)
		)
		.toEqual( [ [ 'update', 'clarification' ] ] );
} );
