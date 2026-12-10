const { test, expect } = require( '@playwright/test' );

async function loginToAdmin( page ) {
	await page.goto( '/wp-admin/' );
	if ( page.url().includes( 'wp-login.php' ) ) {
		const userInput = page.locator( '#user_login' );
		const passInput = page.locator( '#user_pass' );
		await userInput.waitFor( { state: 'visible' } );
		await page.waitForTimeout( 300 );
		await userInput.fill( 'admin' );
		await passInput.fill( 'password' );
		await expect( userInput ).toHaveValue( 'admin' );
		await expect( passInput ).toHaveValue( 'password' );
		await page.locator( '#wp-submit' ).click();
		await page.waitForURL( /\/wp-admin\// );
	}
}

async function openNewPostEditor( page ) {
	await page.goto( '/wp-admin/post-new.php' );
	const editorCanvas = page.locator( 'iframe[name="editor-canvas"]' );
	await editorCanvas.waitFor( { state: 'visible', timeout: 20000 } );

	const welcomeDialog = page.getByRole( 'dialog', {
		name: 'Welcome to the editor',
	} );
	await welcomeDialog
		.waitFor( { state: 'visible', timeout: 5000 } )
		.catch( () => {} );
	if ( await welcomeDialog.isVisible().catch( () => false ) ) {
		await welcomeDialog.getByRole( 'button', { name: 'Close' } ).click();
		await welcomeDialog.waitFor( { state: 'hidden', timeout: 5000 } );
	}

	return page.frameLocator( 'iframe[name="editor-canvas"]' );
}

async function insertArticleChangelogBlock( page ) {
	const inserterButton = page.locator(
		'button.editor-document-tools__inserter-toggle'
	);
	await inserterButton.click();

	const searchInput = page
		.locator( '.block-editor-inserter__menu' )
		.getByRole( 'searchbox' );
	await searchInput.fill( 'Article Changelog' );

	const blockOption = page
		.locator( '.block-editor-inserter__menu' )
		.getByRole( 'option', { name: 'Article Changelog' } );
	await blockOption.click();

	if ( await inserterButton.getAttribute( 'aria-pressed' ) === 'true' ) {
		await inserterButton.click();
	}
}

async function publishCurrentPost( page ) {
	await page.getByRole( 'button', { name: 'Publish', exact: true } ).click();
	const confirmPublish = page
		.locator( '.editor-post-publish-panel' )
		.getByRole( 'button', { name: 'Publish', exact: true } );
	await confirmPublish.click();

	const viewPostLink = page
		.locator( '.editor-post-publish-panel' )
		.getByRole( 'link', { name: 'View Post' } );
	await expect( viewPostLink ).toBeVisible( { timeout: 15000 } );
	return viewPostLink.getAttribute( 'href' );
}

async function assertNoBlockRecoveryWarning( page, editorFrame ) {
	await expect(
		editorFrame.getByRole( 'button', { name: 'Attempt recovery' } )
	).toHaveCount( 0 );
	await expect(
		editorFrame.getByText( 'unexpected or invalid content' )
	).toHaveCount( 0 );
}

test.describe( 'Block Editor Round-Trip, Duplication, Schema & Deactivation', () => {
	test.skip(
		( { browserName } ) => browserName !== 'chromium',
		'Admin post authoring and plugin deactivation mutate shared DB state; executed on Chromium.'
	);

	test( 'round-trips heading, multiple entries, inline link, section anchor, schema opt-in, and deactivation survival', async ( {
		page,
		request,
	} ) => {
		test.setTimeout( 120 * 1000 );
		await page.setViewportSize( { width: 1440, height: 900 } );
		await loginToAdmin( page );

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

			// Author first entry (older date, correction, inline link, section anchor).
			await editorBlock
				.getByLabel( 'Date for entry 1' )
				.fill( '2026-03-10' );
			await editorBlock
				.getByLabel( 'Kind for entry 1' )
				.selectOption( 'correction' );
			await editorBlock
				.getByLabel( 'Section label for entry 1' )
				.fill( 'Methodology' );
			await editorBlock
				.getByLabel( 'Section anchor for entry 1' )
				.fill( '#methodology' );
			await expect(
				editorBlock.getByLabel( 'Section anchor for entry 1' )
			).toHaveValue( 'methodology' );

			const summaryOne = editorBlock.getByLabel( 'Summary for entry 1' );
			await summaryOne.click();
			await page.keyboard.type( 'Corrected source link ' );
			await page.keyboard.type( 'dataset' );
			for ( let i = 0; i < 'dataset'.length; i++ ) {
				await page.keyboard.press( 'Shift+ArrowLeft' );
			}
			const linkShortcut =
				process.platform === 'darwin' ? 'Meta+k' : 'Control+k';
			await page.keyboard.press( linkShortcut );
			const urlInput = page.getByPlaceholder( 'Search or type URL' );
			await urlInput.waitFor( { state: 'visible', timeout: 5000 } );
			await urlInput.fill( 'https://example.org/dataset' );
			await urlInput.press( 'Enter' );

			// Add second entry (newer date, update) and confirm authoring order stays stable.
			await editorBlock
				.getByRole( 'button', { name: 'Add entry' } )
				.click();
			await editorBlock
				.getByLabel( 'Date for entry 2' )
				.fill( '2026-03-18' );
			await editorBlock
				.getByLabel( 'Kind for entry 2' )
				.selectOption( 'update' );
			const summaryTwo = editorBlock.getByLabel( 'Summary for entry 2' );
			await summaryTwo.click();
			await page.keyboard.type( 'Updated 2026 benchmark figures.' );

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
			await editorFrame
				.locator( '.wp-block-article-changelog-block-ledger' )
				.waitFor( { state: 'visible', timeout: 20000 } );
			await assertNoBlockRecoveryWarning( page, editorFrame );
			await expect(
				editorFrame.locator( 'h3.acl-editor-heading' )
			).toHaveText( 'Editorial revisions' );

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
			expect( schemaJson.correction ).toHaveLength( 2 );
			expect( schemaJson.correction[ 0 ][ '@type' ] ).toBe(
				'CorrectionComment'
			);
			expect( schemaJson.correction[ 0 ].datePublished ).toBe(
				'2026-03-18'
			);

			// Verify zero <script> or CorrectionComment JSON-LD leaks into /feed/.
			const feedResponse = await request.get( '/feed/' );
			expect( feedResponse.ok() ).toBe( true );
			const feedBody = await feedResponse.text();
			expect( feedBody ).not.toContain( '<script' );
			expect( feedBody ).not.toContain( 'application/ld+json' );
			expect( feedBody ).not.toContain( 'acl-schema' );
			expect( feedBody ).not.toContain( 'CorrectionComment' );

			// Deactivate plugin via Plugins screen and verify readable static HTML remains intact.
			await page.goto( '/wp-admin/plugins.php' );
			await page
				.locator(
					'tr[data-plugin="article-changelog-block/article-changelog-block.php"] span.deactivate a'
				)
				.click();
			await expect(
				page.locator(
					'tr[data-plugin="article-changelog-block/article-changelog-block.php"] span.activate a'
				)
			).toBeVisible();

			await page.goto( publishedUrl );
			const deactivatedSection = page.locator(
				'section.wp-block-article-changelog-block-ledger'
			);
			await expect( deactivatedSection ).toBeVisible();
			await expect(
				deactivatedSection.locator( 'h3' )
			).toHaveText( 'Editorial revisions' );
			await expect(
				deactivatedSection.locator( 'time.dt-updated' )
			).toHaveCount( 2 );
			await expect(
				deactivatedSection.locator(
					'a[href="https://example.org/dataset"]'
				)
			).toHaveText( 'dataset' );
			await expect( page.locator( 'script.acl-schema' ) ).toHaveCount(
				0
			);
		} finally {
			if ( ! page.isClosed() ) {
				await page.goto( '/wp-admin/plugins.php' );
				const activateLink = page.locator(
					'tr[data-plugin="article-changelog-block/article-changelog-block.php"] span.activate a'
				);
				if ( ( await activateLink.count() ) > 0 ) {
					await activateLink.click();
				}
			}
		}
	} );

	test( 'deduplicates instanceId when duplicated, renders collapseAfter disclosure, and omits wrapper aria-labelledby when heading is empty', async ( {
		page,
	} ) => {
		test.setTimeout( 120 * 1000 );
		await page.setViewportSize( { width: 1440, height: 900 } );
		await loginToAdmin( page );

		// 1. Duplication + collapseAfter + empty heading round-trip.
		const editorFrame = await openNewPostEditor( page );
		const titleBox = editorFrame.getByRole( 'textbox', {
			name: 'Add title',
		} );
		await titleBox.click();
		await titleBox.fill( 'Duplication Collapse Empty Heading Test' );

		// Block 1: empty heading, 3 entries, collapseAfter = 1.
		await insertArticleChangelogBlock( page );
		const firstBlock = editorFrame
			.locator( '.wp-block-article-changelog-block-ledger' )
			.first();
		await expect( firstBlock ).toBeVisible();

		const firstHeading = firstBlock.locator( '.acl-editor-heading' );
		await firstHeading.click();
		await firstHeading.fill( '' );

		await firstBlock.getByLabel( 'Date for entry 1' ).fill( '2026-03-01' );
		await firstBlock.getByLabel( 'Summary for entry 1' ).click();
		await page.keyboard.type( 'First block oldest item.' );

		await firstBlock.getByRole( 'button', { name: 'Add entry' } ).click();
		await firstBlock.getByLabel( 'Date for entry 2' ).fill( '2026-03-10' );
		await firstBlock.getByLabel( 'Summary for entry 2' ).click();
		await page.keyboard.type( 'First block middle item.' );

		await firstBlock.getByRole( 'button', { name: 'Add entry' } ).click();
		await firstBlock.getByLabel( 'Date for entry 3' ).fill( '2026-03-20' );
		await firstBlock.getByLabel( 'Summary for entry 3' ).click();
		await page.keyboard.type( 'First block newest item.' );

		const blockTab = page.getByRole( 'tab', { name: 'Block' } );
		if ( await blockTab.isVisible().catch( () => false ) ) {
			await blockTab.click();
		}
		const collapseSlider = page.getByRole( 'spinbutton', {
			name: 'Show before collapsing',
		} );
		await collapseSlider.fill( '1' );

		// Duplicate Block 1 via Block Options menu and give Block 2 and Block 3 headings to assert distinct instanceIds.
		await firstBlock.locator( '.acl-editor-heading' ).click();
		const blockToolbar = page.getByRole( 'toolbar', {
			name: 'Block tools',
		} );
		await blockToolbar.getByRole( 'button', { name: 'Options' } ).click();
		await page.getByRole( 'menuitem', { name: /Duplicate/i } ).click();

		const blocks = editorFrame.locator(
			'.wp-block-article-changelog-block-ledger'
		);
		await expect( blocks ).toHaveCount( 2 );

		// Give duplicated Block 2 a heading and duplicate it too so two headed blocks exist alongside the empty-heading div block.
		const secondBlock = blocks.nth( 1 );
		await secondBlock.locator( '.acl-editor-heading' ).click();
		await secondBlock
			.locator( '.acl-editor-heading' )
			.fill( 'Second ledger' );

		await page
			.getByRole( 'toolbar', { name: 'Block tools' } )
			.getByRole( 'button', { name: 'Options' } )
			.click();
		await page.getByRole( 'menuitem', { name: /Duplicate/i } ).click();
		await expect( blocks ).toHaveCount( 3 );

		const thirdBlock = blocks.nth( 2 );
		await thirdBlock.locator( '.acl-editor-heading' ).click();
		await thirdBlock
			.locator( '.acl-editor-heading' )
			.fill( 'Third ledger' );

		const publishedUrl = await publishCurrentPost( page );

		// Reload editor and confirm zero block recovery errors on empty-heading and collapsed blocks.
		await page.reload();
		await editorFrame
			.locator( '.wp-block-article-changelog-block-ledger' )
			.first()
			.waitFor( { state: 'visible', timeout: 20000 } );
		await assertNoBlockRecoveryWarning( page, editorFrame );

		await page.goto( publishedUrl );

		// Empty-heading block renders as <div> without aria-labelledby or heading tag, and <details> + <ol start="2">.
		const emptyHeadingBlock = page
			.locator( 'div.wp-block-article-changelog-block-ledger' )
			.first();
		await expect( emptyHeadingBlock ).toBeVisible();
		expect(
			await emptyHeadingBlock.getAttribute( 'aria-labelledby' )
		).toBeNull();
		await expect(
			emptyHeadingBlock.locator( 'h2, h3, h4' )
		).toHaveCount( 0 );
		await expect(
			emptyHeadingBlock.locator( '> ol.acl-list > li' )
		).toHaveCount( 1 );
		const details = emptyHeadingBlock.locator( 'details.acl-more' );
		await expect( details ).toBeVisible();
		await expect(
			details.locator( 'summary.acl-more-summary' )
		).toHaveText( 'Show 2 older entries' );
		await expect( details.locator( 'ol.acl-list--collapsed' ) ).toHaveAttribute(
			'start',
			'2'
		);
		await expect(
			details.locator( 'ol.acl-list--collapsed > li' )
		).toHaveCount( 2 );

		// Duplicated headed blocks must have distinct aria-labelledby and heading IDs.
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
	} );
} );
