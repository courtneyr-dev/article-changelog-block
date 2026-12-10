const { test, expect } = require( '@playwright/test' );
const AxeBuilder = require( '@axe-core/playwright' ).default;

const AXE_TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa' ];

test.describe( 'WCAG 2.2 AA, Light/Dark Modes, RTL, Reflow, Keyboard & Print', () => {
	test( 'passes Axe WCAG 2.2 AA scans across light, dark, and RTL modes with >= 12px meta sizing', async ( {
		page,
	} ) => {
		const routes = [
			'/changelog-demo/',
			'/changelog-collapsed-demo/',
			'/changelog-demo/?acl_test_dark=1',
			'/changelog-collapsed-demo/?acl_test_dark=1',
			'/changelog-rtl-demo/?acl_test_rtl=1',
		];

		for ( const url of routes ) {
			await page.setViewportSize( { width: 1440, height: 900 } );
			await page.goto( url );

			const ledger = page.locator(
				'.wp-block-article-changelog-block-ledger'
			);
			await expect( ledger ).toBeVisible();

			if ( url.includes( 'acl_test_rtl=1' ) ) {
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

			const fontSizes = await page.evaluate( () => {
				const selectors = [
					'.acl-date',
					'.acl-kind',
					'.acl-section-link',
					'.acl-more-summary',
				];
				return selectors.flatMap( ( selector ) =>
					Array.from( document.querySelectorAll( selector ) ).map(
						( el ) => ( {
							selector,
							px: parseFloat(
								window.getComputedStyle( el ).fontSize
							),
						} )
					)
				);
			} );

			for ( const item of fontSizes ) {
				expect(
					item.px,
					`${ item.selector } font-size on ${ url }`
				).toBeGreaterThanOrEqual( 12 );
			}
		}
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
				badgeBackground: badgeStyle.backgroundColor,
				linkOutlineStyle: linkStyle.outlineStyle,
				linkOutlineWidth: parseFloat( linkStyle.outlineWidth ),
			};
		} );

		expect( styles.blockBorderWidth ).toBeGreaterThan( 0 );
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

		// Keyboard toggle via Enter and Space.
		await summary.focus();
		await expect( summary ).toBeFocused();
		expect(
			await details.evaluate( ( el ) => el.open )
		).toBe( false );

		await summary.press( 'Enter' );
		await expect( details ).toHaveAttribute( 'open', '' );

		await summary.press( 'Space' );
		expect(
			await details.evaluate( ( el ) => el.open )
		).toBe( false );

		// beforeprint expands closed disclosure and marks data-acl-print-opened="1"; afterprint restores it.
		await page.evaluate( () => {
			window.dispatchEvent( new Event( 'beforeprint' ) );
		} );
		await expect( details ).toHaveAttribute( 'open', '' );
		await expect( details ).toHaveAttribute( 'data-acl-print-opened', '1' );

		await page.evaluate( () => {
			window.dispatchEvent( new Event( 'afterprint' ) );
		} );
		expect(
			await details.evaluate( ( el ) => el.open )
		).toBe( false );
		expect(
			await details.getAttribute( 'data-acl-print-opened' )
		).toBeNull();

		// A disclosure that was already open stays open after beforeprint/afterprint.
		await summary.press( 'Enter' );
		await expect( details ).toHaveAttribute( 'open', '' );
		await page.evaluate( () => {
			window.dispatchEvent( new Event( 'beforeprint' ) );
			window.dispatchEvent( new Event( 'afterprint' ) );
		} );
		await expect( details ).toHaveAttribute( 'open', '' );
	} );
} );
