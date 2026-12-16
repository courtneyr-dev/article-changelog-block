/**
 * Pure domain model for Trail Edits – Article Changelog.
 * Zero WordPress runtime imports so Node test runner executes directly.
 */

export const ENTRY_KINDS = Object.freeze( {
	correction: 'Correction',
	update: 'Update',
	clarification: 'Clarification',
	addition: 'Addition',
} );

export const VALID_HEADING_LEVELS = Object.freeze( [ 2, 3, 4 ] );

export const VALID_DISPLAY_ORDERS = Object.freeze( [ 'newest', 'oldest' ] );

const MONTH_NAMES = Object.freeze( [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
] );

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Normalizes a block or entry instance ID to safe identifier characters.
 *
 * @param {unknown} raw Raw instance identifier.
 * @return {string} Sanitized identifier or empty string.
 */
export function normalizeInstanceId( raw ) {
	if ( typeof raw !== 'string' ) {
		return '';
	}

	const cleaned = raw.trim().replace( /[^A-Za-z0-9_-]/g, '' );
	if ( ! cleaned ) {
		return '';
	}

	return cleaned.slice( 0, 64 );
}

/**
 * Generates a unique safe identifier for a block instance or entry row.
 *
 * @return {string} Safe unique identifier.
 */
export function createInstanceId() {
	const cryptoApi =
		typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;

	if ( cryptoApi && typeof cryptoApi.randomUUID === 'function' ) {
		return `acl-${ cryptoApi.randomUUID().slice( 0, 12 ) }`;
	}

	const timePart = Date.now().toString( 36 );
	const randPart = Math.random().toString( 36 ).slice( 2, 8 );
	return `acl-${ timePart }-${ randPart }`;
}

/**
 * Normalizes the heading level attribute strictly to 2, 3, or 4.
 *
 * @param {unknown} raw Raw heading level.
 * @return {number} Valid heading level (`2`, `3`, or `4`).
 */
export function normalizeHeadingLevel( raw ) {
	const parsed =
		typeof raw === 'number' ||
		( typeof raw === 'string' && raw.trim() !== '' )
			? Number( raw )
			: NaN;

	if (
		Number.isInteger( parsed ) &&
		VALID_HEADING_LEVELS.includes( parsed )
	) {
		return parsed;
	}

	return 2;
}

/**
 * Normalizes the chronological display order attribute.
 *
 * @param {unknown} raw Raw display order.
 * @return {'newest'|'oldest'} Normalized display order.
 */
export function normalizeDisplayOrder( raw ) {
	if ( typeof raw === 'string' && VALID_DISPLAY_ORDERS.includes( raw ) ) {
		return raw;
	}

	return 'newest';
}

/**
 * Normalizes the collapse threshold into a non-negative integer (`0` disables collapsing).
 *
 * @param {unknown} raw Raw collapse threshold.
 * @return {number} Non-negative integer.
 */
export function normalizeCollapseAfter( raw ) {
	if (
		typeof raw !== 'number' &&
		( typeof raw !== 'string' || raw.trim() === '' )
	) {
		return 0;
	}

	const parsed = Number( raw );
	if ( ! Number.isFinite( parsed ) || parsed <= 0 ) {
		return 0;
	}

	return Math.floor( parsed );
}

/**
 * Parses and validates an ISO `YYYY-MM-DD` date string against the Gregorian calendar.
 *
 * @param {unknown} isoDate Candidate ISO date string.
 * @return {{ year: number, month: number, day: number } | null} Parsed parts or null when invalid.
 */
export function parseIsoDateParts( isoDate ) {
	if ( typeof isoDate !== 'string' ) {
		return null;
	}

	const match = ISO_DATE_PATTERN.exec( isoDate.trim() );
	if ( ! match ) {
		return null;
	}

	const year = Number( match[ 1 ] );
	const month = Number( match[ 2 ] );
	const day = Number( match[ 3 ] );

	if ( year < 1 || month < 1 || month > 12 || day < 1 || day > 31 ) {
		return null;
	}

	const utc = new Date( Date.UTC( year, month - 1, day ) );
	utc.setUTCFullYear( year );

	if (
		utc.getUTCFullYear() !== year ||
		utc.getUTCMonth() !== month - 1 ||
		utc.getUTCDate() !== day
	) {
		return null;
	}

	return { year, month, day };
}

/**
 * Deterministically formats an ISO `YYYY-MM-DD` date as `Month D, YYYY`
 * using integer calendar parts so local timezones never shift the day.
 *
 * @param {unknown}       isoDate    Candidate ISO date string.
 * @param {Array<string>} monthNames Optional localized month names (12 entries).
 * @return {string} Formatted calendar date or empty string when invalid.
 */
export function formatCalendarDate( isoDate, monthNames = MONTH_NAMES ) {
	const parts = parseIsoDateParts( isoDate );
	if ( ! parts ) {
		return '';
	}

	const months =
		Array.isArray( monthNames ) && monthNames.length === 12
			? monthNames
			: MONTH_NAMES;

	return `${ months[ parts.month - 1 ] } ${ parts.day }, ${ parts.year }`;
}

/**
 * Returns today's local calendar date formatted as `YYYY-MM-DD`.
 *
 * @param {Date} [now=new Date()] Optional Date instance.
 * @return {string} Local `YYYY-MM-DD` date string.
 */
export function getLocalTodayIsoDate( now = new Date() ) {
	const date =
		now instanceof Date && ! Number.isNaN( now.getTime() )
			? now
			: new Date();
	const year = String( date.getFullYear() ).padStart( 4, '0' );
	const month = String( date.getMonth() + 1 ).padStart( 2, '0' );
	const day = String( date.getDate() ).padStart( 2, '0' );

	return `${ year }-${ month }-${ day }`;
}

/**
 * Sanitizes an optional same-page fragment anchor ID.
 * Strips leading `#`, keeps `[A-Za-z0-9_-]`, and rejects URLs, schemes, or empty values.
 *
 * @param {unknown} raw Raw section anchor input.
 * @return {string} Clean fragment ID without `#`, or empty string when invalid.
 */
export function sanitizeAnchorId( raw ) {
	if ( typeof raw !== 'string' ) {
		return '';
	}

	const trimmed = raw.trim();
	if ( ! trimmed ) {
		return '';
	}

	const candidate = trimmed.replace( /^#+/, '' ).trim();
	if ( ! candidate ) {
		return '';
	}

	if (
		/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test( candidate ) ||
		/[:/\\?<>()'"`]/.test( candidate )
	) {
		return '';
	}

	const cleaned = candidate.replace( /[^A-Za-z0-9_-]/g, '' );
	return cleaned || '';
}

/**
 * Strips HTML tags and decodes whitespace entities (`&nbsp;`) to determine visible text.
 *
 * @param {unknown} raw Raw HTML or plain text string.
 * @return {string} Plain normalized text.
 */
export function stripHtmlTags( raw ) {
	if ( typeof raw !== 'string' ) {
		return '';
	}

	return raw
		.replace( /<br\s*\/?>/gi, ' ' )
		.replace( /<[^>]*>/g, '' )
		.replace( /&nbsp;|&#160;|&#x0*a0;/gi, ' ' )
		.replace( /\s+/g, ' ' )
		.trim();
}

/**
 * Checks whether a summary contains visible non-whitespace text after tag stripping.
 *
 * @param {unknown} raw Raw rich-text summary string.
 * @return {boolean} True when summary has visible text.
 */
export function hasVisibleSummary( raw ) {
	return stripHtmlTags( raw ).length > 0;
}

/**
 * Formats a fallback human-readable label for a section anchor when no explicit label is set.
 *
 * @param {string} anchorId Sanitized section anchor ID without `#`.
 * @return {string} Human-readable section fallback phrase.
 */
export function formatAnchorFallback( anchorId ) {
	const clean = sanitizeAnchorId( anchorId );
	if ( ! clean ) {
		return '';
	}

	return clean.replace( /[-_]+/g, ' ' ).trim();
}

/**
 * Normalizes a single changelog entry object.
 *
 * @param {unknown} raw Raw entry data.
 * @return {Object} Normalized entry object.
 */
export function normalizeEntry( raw ) {
	const entry = raw && typeof raw === 'object' ? raw : {};
	const parts = parseIsoDateParts( entry.isoDate );
	const isoDate = parts
		? `${ String( parts.year ).padStart( 4, '0' ) }-${ String(
				parts.month
			).padStart( 2, '0' ) }-${ String( parts.day ).padStart( 2, '0' ) }`
		: '';
	const kind =
		typeof entry.kind === 'string' &&
		Object.prototype.hasOwnProperty.call( ENTRY_KINDS, entry.kind )
			? entry.kind
			: 'update';

	return {
		id: normalizeInstanceId( entry.id ),
		isoDate,
		displayDate: isoDate ? formatCalendarDate( isoDate ) : '',
		kind,
		summary: typeof entry.summary === 'string' ? entry.summary : '',
		sectionLabel:
			typeof entry.sectionLabel === 'string'
				? entry.sectionLabel.trim()
				: '',
		sectionAnchor: sanitizeAnchorId( entry.sectionAnchor ),
	};
}

/**
 * Filters and normalizes entries down to those valid for public rendering.
 *
 * @param {unknown} entries Raw entries array.
 * @return {Array<Object>} Renderable normalized entries.
 */
export function getRenderableEntries( entries ) {
	if ( ! Array.isArray( entries ) ) {
		return [];
	}

	return entries
		.map( normalizeEntry )
		.filter(
			( entry ) =>
				entry.isoDate !== '' && hasVisibleSummary( entry.summary )
		);
}

/**
 * Returns a new sorted copy of entries in chronological order without mutating input.
 * Ties preserve the original relative order.
 *
 * @param {Array<Object>} entries      Entries array.
 * @param {unknown}       displayOrder Display order (`'newest'` or `'oldest'`).
 * @return {Array<Object>} Sorted copy of entries.
 */
export function sortEntries( entries, displayOrder ) {
	if ( ! Array.isArray( entries ) ) {
		return [];
	}

	const order = normalizeDisplayOrder( displayOrder );

	return entries
		.map( ( entry, index ) => ( { entry, index } ) )
		.sort( ( a, b ) => {
			const aValid = Boolean( parseIsoDateParts( a.entry?.isoDate ) );
			const bValid = Boolean( parseIsoDateParts( b.entry?.isoDate ) );

			if ( aValid !== bValid ) {
				return aValid ? -1 : 1;
			}

			if ( aValid && bValid ) {
				const aDate = String( a.entry.isoDate ).trim();
				const bDate = String( b.entry.isoDate ).trim();
				if ( aDate !== bDate ) {
					if ( order === 'oldest' ) {
						return aDate < bDate ? -1 : 1;
					}
					return aDate > bDate ? -1 : 1;
				}
			}

			return a.index - b.index;
		} )
		.map( ( item ) => item.entry );
}

/**
 * Partitions entries into always-visible items and items tucked inside `<details>`.
 *
 * @param {Array<Object>} entries       Ordered entries array.
 * @param {unknown}       collapseAfter Number of visible entries (`0` shows all).
 * @return {{ visibleEntries: Array<Object>, collapsedEntries: Array<Object> }} Partitioned entries.
 */
export function partitionEntries( entries, collapseAfter ) {
	if ( ! Array.isArray( entries ) || entries.length === 0 ) {
		return {
			visibleEntries: [],
			collapsedEntries: [],
		};
	}

	const limit = normalizeCollapseAfter( collapseAfter );
	if ( limit === 0 || entries.length <= limit ) {
		return {
			visibleEntries: [ ...entries ],
			collapsedEntries: [],
		};
	}

	return {
		visibleEntries: entries.slice( 0, limit ),
		collapsedEntries: entries.slice( limit ),
	};
}
