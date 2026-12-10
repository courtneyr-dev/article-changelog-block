( function () {
	if ( typeof window === 'undefined' || typeof document === 'undefined' ) {
		return;
	}

	const DETAILS_SELECTOR =
		'.wp-block-article-changelog-block-ledger details.acl-more';
	const PRINT_OPENED_ATTR = 'data-acl-print-opened';

	/**
	 * Expands closed changelog disclosure panels before printing.
	 */
	function expandForPrint() {
		document.querySelectorAll( DETAILS_SELECTOR ).forEach( ( details ) => {
			if ( ! details.open ) {
				details.setAttribute( PRINT_OPENED_ATTR, '1' );
				details.open = true;
			}
		} );
	}

	/**
	 * Restores only disclosure panels opened specifically for printing.
	 */
	function restoreAfterPrint() {
		document
			.querySelectorAll(
				`${ DETAILS_SELECTOR }[${ PRINT_OPENED_ATTR }="1"]`
			)
			.forEach( ( details ) => {
				details.open = false;
				details.removeAttribute( PRINT_OPENED_ATTR );
			} );
	}

	window.addEventListener( 'beforeprint', expandForPrint );
	window.addEventListener( 'afterprint', restoreAfterPrint );

	if ( typeof window.matchMedia === 'function' ) {
		const printMedia = window.matchMedia( 'print' );
		if ( typeof printMedia.addEventListener === 'function' ) {
			printMedia.addEventListener( 'change', ( event ) => {
				if ( event.matches ) {
					expandForPrint();
				} else {
					restoreAfterPrint();
				}
			} );
		}
	}
} )();
