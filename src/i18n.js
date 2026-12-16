import { __, _x } from '@wordpress/i18n';
import { ENTRY_KINDS, formatCalendarDate } from './model';

/**
 * Returns translated calendar month names for the active WordPress locale.
 *
 * @return {string[]} 12 localized month names.
 */
export function getLocalizedMonthNames() {
	return [
		__( 'January', 'trail-edits-article-changelog' ),
		__( 'February', 'trail-edits-article-changelog' ),
		__( 'March', 'trail-edits-article-changelog' ),
		__( 'April', 'trail-edits-article-changelog' ),
		_x( 'May', 'full month name', 'trail-edits-article-changelog' ),
		__( 'June', 'trail-edits-article-changelog' ),
		__( 'July', 'trail-edits-article-changelog' ),
		__( 'August', 'trail-edits-article-changelog' ),
		__( 'September', 'trail-edits-article-changelog' ),
		__( 'October', 'trail-edits-article-changelog' ),
		__( 'November', 'trail-edits-article-changelog' ),
		__( 'December', 'trail-edits-article-changelog' ),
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
		correction: __( 'Correction', 'trail-edits-article-changelog' ),
		update: __( 'Update', 'trail-edits-article-changelog' ),
		clarification: __( 'Clarification', 'trail-edits-article-changelog' ),
		addition: __( 'Addition', 'trail-edits-article-changelog' ),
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
