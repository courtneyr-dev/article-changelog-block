const { test, expect } = require( '@playwright/test' );
const AxeBuilder = require( '@axe-core/playwright' ).default;

const AXE_TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa' ];

test.describe( 'WCAG 2.2 AA, Light/Dark Modes, RTL, Theme Cascade, Reflow, Keyboard & Print', () => {
	test( 'passes Axe WCAG 2.2 AA scans across light, dark, RTL, and cascade modes with >= 12px sizing and 24px links', async ( {
		page,
	} ) => {
		const routes = [
			'/changelog-demo/',
			'/changelog-collapsed-demo/',
			'/changelog-demo/?aclb_test_dark=1',
			'/changelog-collapsed-demo/?aclb_test_dark=1',
			'/changelog-demo/?aclb_test_cascade=1',
			'/changelog-rtl-demo/?aclb_test_rtl=1',
		];

		for ( const url of routes ) {
			await page.setViewportSize( { width: 1440, height: 900 } );
			await page.goto( url );

			const ledger = page.locator(
				'.wp-block-article-changelog-block-ledger'
			);
			await expect( ledger ).toBeVisible();

			if ( url.includes( 'aclb_test_rtl=1' ) ) {
				await expect( page.locator( 'html' ) ).toHaveAttribute(
					'dir',
					'rtl'
				);
			}

			const results = await new AxeBuilder( { page } )
				.include( '.wp-block-article-changelog-block-ledger' )
				.withTags( AXE_TAGS )
				.analyze();
			expect( results.violations, `Axe violations on ${ url }` ).toEqual(
				[]
			);

			const metrics = await page.evaluate( () => {
				const selectors = [
					'.acl-date',
					'.acl-kind',
					'.acl-section-link',
					'.acl-more-summary',
					'.acl-summary',
				];
				const fonts = selectors.flatMap( ( selector ) =>
					Array.from( document.querySelectorAll( selector ) ).map(
						( el ) => ( {
							selector,
							px: parseFloat(
								window.getComputedStyle( el ).fontSize
							),
						} )
					)
				);
				const linkTargets = Array.from(
					document.querySelectorAll(
						'.wp-block-article-changelog-block-ledger .acl-section-link'
					)
				).map( ( el ) => {
					const rect = el.getBoundingClientRect();
					return {
						width: rect.width,
						height: rect.height,
					};
				} );
				return { fonts, linkTargets };
			} );

			for ( const item of metrics.fonts ) {
				expect(
					item.px,
					`${ item.selector } font-size on ${ url }`
				).toBeGreaterThanOrEqual( 12 );
			}
			for ( const box of metrics.linkTargets ) {
				expect( box.height ).toBeGreaterThanOrEqual( 24 );
				expect( box.width ).toBeGreaterThanOrEqual( 24 );
			}
		}

		// Verify courtneyr-child cascade protections under ?aclb_test_cascade=1.
		await page.goto( '/changelog-collapsed-demo/?aclb_test_cascade=1' );
		const cascadeCheck = await page.evaluate( () => {
			const block = document.querySelector(
				'.wp-block-article-changelog-block-ledger'
			);
			const list = block.querySelector( 'ol.acl-list' );
			const details = block.querySelector( 'details.acl-more' );
			const summary = block.querySelector( 'summary.acl-more-summary' );
			const blockStyle = window.getComputedStyle( block );
			const listRect = list.getBoundingClientRect();
			const blockRect = block.getBoundingClientRect();
			const detailsStyle = window.getComputedStyle( details );
			const summaryStyle = window.getComputedStyle( summary );
			return {
				blockInnerWidth:
					blockRect.width -
					parseFloat( blockStyle.paddingLeft ) -
					parseFloat( blockStyle.paddingRight ) -
					parseFloat( blockStyle.borderLeftWidth ) -
					parseFloat( blockStyle.borderRightWidth ),
				listWidth: listRect.width,
				detailsMarginBottom: detailsStyle.marginBottom,
				detailsRadius: detailsStyle.borderTopLeftRadius,
				summaryColor: summaryStyle.color,
			};
		} );
		expect(
			Math.abs( cascadeCheck.blockInnerWidth - cascadeCheck.listWidth )
		).toBeLessThanOrEqual( 2 );
		expect( cascadeCheck.detailsMarginBottom ).toBe( '0px' );
		expect( cascadeCheck.detailsRadius ).toBe( '0px' );

		// Focus ring must reset theme box-shadow halo to none.
		const summaryControl = page.locator( 'summary.acl-more-summary' );
		await summaryControl.focus();
		const summaryFocus = await summaryControl.evaluate( ( el ) => ( {
			boxShadow: window.getComputedStyle( el ).boxShadow,
			outlineStyle: window.getComputedStyle( el ).outlineStyle,
		} ) );
		expect( summaryFocus.boxShadow ).toBe( 'none' );
		expect( summaryFocus.outlineStyle ).not.toBe( 'none' );
	} );

	test( 'avoids horizontal overflow at 390px mobile and honors forced-colors mode', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 390, height: 844 } );
		await page.goto( '/changelog-demo/' );

		const overflow = await page.evaluate( () => ( {
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth,
		} ) );
		expect( overflow.scrollWidth ).toBeLessThanOrEqual(
			overflow.clientWidth + 1
		);

		await page.setViewportSize( { width: 1280, height: 800 } );
		await page.emulateMedia( { forcedColors: 'active' } );
		await page.goto( '/changelog-demo/' );

		const sectionLink = page.locator( '.acl-section-link' ).first();
		await sectionLink.focus();
		await expect( sectionLink ).toBeFocused();

		const styles = await page.evaluate( () => {
			const block = document.querySelector(
				'.wp-block-article-changelog-block-ledger'
			);
			const link = document.querySelector( '.acl-section-link' );
			const badge = document.querySelector( '.acl-kind' );
			const blockStyle = window.getComputedStyle( block );
			const linkStyle = window.getComputedStyle( link );
			const badgeStyle = window.getComputedStyle( badge );
			return {
				blockBorderWidth: parseFloat( blockStyle.borderTopWidth ),
				blockBackground: blockStyle.backgroundColor,
				badgeBackground: badgeStyle.backgroundColor,
				linkOutlineStyle: linkStyle.outlineStyle,
				linkOutlineWidth: parseFloat( linkStyle.outlineWidth ),
			};
		} );

		expect( styles.blockBorderWidth ).toBeGreaterThan( 0 );
		expect( styles.blockBackground ).toMatch(
			/^(transparent|rgba\(\d+,\s*\d+,\s*\d+,\s*0\))$/
		);
		expect( styles.badgeBackground ).toMatch(
			/^(transparent|rgba\(\d+,\s*\d+,\s*\d+,\s*0\))$/
		);
		expect( styles.linkOutlineStyle ).not.toBe( 'none' );
		expect( styles.linkOutlineWidth ).toBeGreaterThan( 0 );

		await page.emulateMedia( { forcedColors: 'none' } );
	} );

	test( 'toggles collapsed disclosure via keyboard Enter and Space and expands/restores on print', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1280, height: 800 } );
		await page.goto( '/changelog-collapsed-demo/' );

		const details = page.locator( 'details.acl-more' );
		const summary = details.locator( 'summary.acl-more-summary' );
		await expect( summary ).toBeVisible();

		const summaryBox = await summary.boundingBox();
		expect( summaryBox ).not.toBeNull();
		expect( summaryBox.height ).toBeGreaterThanOrEqual( 44 );

		await summary.focus();
		await expect( summary ).toBeFocused();
		expect( await details.evaluate( ( el ) => el.open ) ).toBe( false );

		await summary.press( 'Enter' );
		await expect( details ).toHaveAttribute( 'open', '' );

		await summary.press( 'Space' );
		expect( await details.evaluate( ( el ) => el.open ) ).toBe( false );

		await page.evaluate( () => {
			window.dispatchEvent( new Event( 'beforeprint' ) );
		} );
		await expect( details ).toHaveAttribute( 'open', '' );
		await expect( details ).toHaveAttribute( 'data-acl-print-opened', '1' );

		await page.evaluate( () => {
			window.dispatchEvent( new Event( 'afterprint' ) );
		} );
		expect( await details.evaluate( ( el ) => el.open ) ).toBe( false );
		expect(
			await details.getAttribute( 'data-acl-print-opened' )
		).toBeNull();

		await summary.press( 'Enter' );
		await expect( details ).toHaveAttribute( 'open', '' );
		await page.evaluate( () => {
			window.dispatchEvent( new Event( 'beforeprint' ) );
			window.dispatchEvent( new Event( 'afterprint' ) );
		} );
		await expect( details ).toHaveAttribute( 'open', '' );
	} );
} );
