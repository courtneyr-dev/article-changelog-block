import { __, _x } from '@wordpress/i18n';
import { ENTRY_KINDS, formatCalendarDate } from './model';

/**
 * Returns translated calendar month names for the active WordPress locale.
 *
 * @return {string[]} 12 localized month names.
 */
export function getLocalizedMonthNames() {
	return [
		__( 'January', 'article-changelog-block' ),
		__( 'February', 'article-changelog-block' ),
		__( 'March', 'article-changelog-block' ),
		__( 'April', 'article-changelog-block' ),
		_x( 'May', 'full month name', 'article-changelog-block' ),
		__( 'June', 'article-changelog-block' ),
		__( 'July', 'article-changelog-block' ),
		__( 'August', 'article-changelog-block' ),
		__( 'September', 'article-changelog-block' ),
		__( 'October', 'article-changelog-block' ),
		__( 'November', 'article-changelog-block' ),
		__( 'December', 'article-changelog-block' ),
	];
}

/**
 * Formats an ISO date using translated month names without timezone shifting.
 *
 * @param {unknown} isoDate Candidate ISO `YYYY-MM-DD` string.
 * @return {string} Localized calendar date or empty string when invalid.
 */
export function formatLocalizedCalendarDate( isoDate ) {
	return formatCalendarDate( isoDate, getLocalizedMonthNames() );
}

/**
 * Returns localized entry kind labels keyed by canonical kind token.
 *
 * @return {Object<string, string>} Kind labels map.
 */
export function getLocalizedKindLabels() {
	return {
		correction: __( 'Correction', 'article-changelog-block' ),
		update: __( 'Update', 'article-changelog-block' ),
		clarification: __( 'Clarification', 'article-changelog-block' ),
		addition: __( 'Addition', 'article-changelog-block' ),
	};
}

/**
 * Returns the localized badge label for an entry kind key.
 *
 * @param {unknown} kind Entry kind token.
 * @return {string} Localized kind label.
 */
export function getLocalizedKindLabel( kind ) {
	const labels = getLocalizedKindLabels();
	if (
		typeof kind === 'string' &&
		Object.prototype.hasOwnProperty.call( labels, kind )
	) {
		return labels[ kind ];
	}

	return ENTRY_KINDS.update;
}
