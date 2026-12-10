'use strict';

const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );

test( 'domain model constants and normalization helpers validate strict bounds', async () => {
	const {
		ENTRY_KINDS,
		VALID_HEADING_LEVELS,
		VALID_DISPLAY_ORDERS,
		normalizeInstanceId,
		createInstanceId,
		normalizeHeadingLevel,
		normalizeDisplayOrder,
		normalizeCollapseAfter,
	} = await import( '../../src/model.js' );

	assert.deepEqual( Object.keys( ENTRY_KINDS ), [
		'correction',
		'update',
		'clarification',
		'addition',
	] );
	assert.deepEqual( VALID_HEADING_LEVELS, [ 2, 3, 4 ] );
	assert.deepEqual( VALID_DISPLAY_ORDERS, [ 'newest', 'oldest' ] );

	assert.equal( normalizeInstanceId( '  acl-123_ab!@#  ' ), 'acl-123_ab' );
	assert.equal( normalizeInstanceId( '   ' ), '' );
	assert.equal( normalizeInstanceId( null ), '' );

	const idA = createInstanceId();
	const idB = createInstanceId();
	assert.match( idA, /^[a-z0-9-]+$/ );
	assert.notEqual( idA, idB );

	assert.equal( normalizeHeadingLevel( 2 ), 2 );
	assert.equal( normalizeHeadingLevel( '3' ), 3 );
	assert.equal( normalizeHeadingLevel( 4 ), 4 );
	assert.equal( normalizeHeadingLevel( 1 ), 2 );
	assert.equal( normalizeHeadingLevel( 5 ), 2 );
	assert.equal( normalizeHeadingLevel( 'p' ), 2 );

	assert.equal( normalizeDisplayOrder( 'oldest' ), 'oldest' );
	assert.equal( normalizeDisplayOrder( 'newest' ), 'newest' );
	assert.equal( normalizeDisplayOrder( 'random' ), 'newest' );

	assert.equal( normalizeCollapseAfter( 0 ), 0 );
	assert.equal( normalizeCollapseAfter( 3 ), 3 );
	assert.equal( normalizeCollapseAfter( '4' ), 4 );
	assert.equal( normalizeCollapseAfter( 2.9 ), 2 );
	assert.equal( normalizeCollapseAfter( -3 ), 0 );
	assert.equal( normalizeCollapseAfter( 'abc' ), 0 );
	assert.equal( normalizeCollapseAfter( null ), 0 );
	assert.equal( normalizeCollapseAfter( true ), 0 );
} );

test( 'calendar date parsing rejects impossible Gregorian dates and avoids UTC shift', async () => {
	const {
		parseIsoDateParts,
		formatCalendarDate,
		getLocalTodayIsoDate,
	} = await import( '../../src/model.js' );

	assert.deepEqual( parseIsoDateParts( '2026-03-05' ), {
		year: 2026,
		month: 3,
		day: 5,
	} );
	assert.deepEqual( parseIsoDateParts( '2024-02-29' ), {
		year: 2024,
		month: 2,
		day: 29,
	} );
	assert.equal( parseIsoDateParts( '2026-02-29' ), null );
	assert.equal( parseIsoDateParts( '2026-02-30' ), null );
	assert.equal( parseIsoDateParts( '2026-04-31' ), null );
	assert.equal( parseIsoDateParts( '2026-13-01' ), null );
	assert.equal( parseIsoDateParts( '2026-3-5' ), null );
	assert.equal( parseIsoDateParts( '0000-01-01' ), null );
	assert.equal( parseIsoDateParts( null ), null );

	assert.equal( formatCalendarDate( '2026-01-01' ), 'January 1, 2026' );
	assert.equal( formatCalendarDate( '2026-12-31' ), 'December 31, 2026' );
	assert.equal(
		formatCalendarDate( '2026-03-01', [
			'Jan',
			'Feb',
			'Mar',
			'Apr',
			'May',
			'Jun',
			'Jul',
			'Aug',
			'Sep',
			'Oct',
			'Nov',
			'Dec',
		] ),
		'Mar 1, 2026'
	);
	assert.equal( formatCalendarDate( '2026-02-30' ), '' );

	const { formatAnchorFallback } = await import( '../../src/model.js' );
	assert.equal(
		formatAnchorFallback( '#data-sources_v2' ),
		'data sources v2'
	);
	assert.equal( formatAnchorFallback( 'javascript:alert(1)' ), '' );

	const fixedLocal = new Date( 2026, 2, 9, 23, 55, 0 );
	assert.equal( getLocalTodayIsoDate( fixedLocal ), '2026-03-09' );
} );

test( 'anchor sanitizer, HTML tag stripping, normalization, sorting, and partitioning work predictably', async () => {
	const {
		sanitizeAnchorId,
		stripHtmlTags,
		hasVisibleSummary,
		normalizeEntry,
		getRenderableEntries,
		sortEntries,
		partitionEntries,
	} = await import( '../../src/model.js' );

	assert.equal( sanitizeAnchorId( '#methodology' ), 'methodology' );
	assert.equal( sanitizeAnchorId( '  section_2-a  ' ), 'section_2-a' );
	assert.equal( sanitizeAnchorId( 'javascript:alert(1)' ), '' );
	assert.equal( sanitizeAnchorId( '#javascript:alert(1)' ), '' );
	assert.equal( sanitizeAnchorId( 'https://example.com#sec' ), '' );
	assert.equal( sanitizeAnchorId( '//evil.example/path' ), '' );
	assert.equal( sanitizeAnchorId( 'data:text/html,<script>' ), '' );
	assert.equal( sanitizeAnchorId( '#   ' ), '' );
	assert.equal( sanitizeAnchorId( '' ), '' );

	assert.equal( stripHtmlTags( '<p>&nbsp;<br></p>' ), '' );
	assert.equal(
		stripHtmlTags( 'Updated <a href="#data"><strong>CSV</strong> table</a>.' ),
		'Updated CSV table.'
	);
	assert.equal( hasVisibleSummary( '<p> &nbsp; </p>' ), false );
	assert.equal( hasVisibleSummary( '<em>Fixed typo</em>' ), true );

	const normalized = normalizeEntry( {
		id: 'row 1!',
		isoDate: '2026-03-14',
		kind: 'unknown-kind',
		summary: 'Updated <strong>table</strong>.',
		sectionLabel: '  Results  ',
		sectionAnchor: '#results-section',
	} );
	assert.deepEqual( normalized, {
		id: 'row1',
		isoDate: '2026-03-14',
		displayDate: 'March 14, 2026',
		kind: 'update',
		summary: 'Updated <strong>table</strong>.',
		sectionLabel: 'Results',
		sectionAnchor: 'results-section',
	} );

	const rawList = [
		{
			id: 'a',
			isoDate: '2026-03-01',
			kind: 'addition',
			summary: 'First added.',
		},
		{
			id: 'invalid-date',
			isoDate: '2026-02-30',
			kind: 'correction',
			summary: 'Should be excluded.',
		},
		{
			id: 'blank-summary',
			isoDate: '2026-03-05',
			kind: 'update',
			summary: '&nbsp;<br>',
		},
		{
			id: 'b1',
			isoDate: '2026-03-10',
			kind: 'correction',
			summary: 'Same-day entry 1.',
		},
		{
			id: 'b2',
			isoDate: '2026-03-10',
			kind: 'clarification',
			summary: 'Same-day entry 2.',
		},
	];

	const renderable = getRenderableEntries( rawList );
	assert.equal( renderable.length, 3 );
	assert.deepEqual(
		renderable.map( ( e ) => e.id ),
		[ 'a', 'b1', 'b2' ]
	);

	const newest = sortEntries( renderable, 'newest' );
	assert.deepEqual(
		newest.map( ( e ) => e.id ),
		[ 'b1', 'b2', 'a' ]
	);
	// Original array remains untouched.
	assert.deepEqual(
		renderable.map( ( e ) => e.id ),
		[ 'a', 'b1', 'b2' ]
	);

	const oldest = sortEntries( renderable, 'oldest' );
	assert.deepEqual(
		oldest.map( ( e ) => e.id ),
		[ 'a', 'b1', 'b2' ]
	);

	assert.deepEqual( partitionEntries( newest, 0 ), {
		visibleEntries: newest,
		collapsedEntries: [],
	} );
	assert.deepEqual( partitionEntries( newest, 5 ), {
		visibleEntries: newest,
		collapsedEntries: [],
	} );
	const split = partitionEntries( newest, 2 );
	assert.deepEqual(
		split.visibleEntries.map( ( e ) => e.id ),
		[ 'b1', 'b2' ]
	);
	assert.deepEqual(
		split.collapsedEntries.map( ( e ) => e.id ),
		[ 'a' ]
	);
} );
