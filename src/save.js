import { RichText, useBlockProps } from '@wordpress/block-editor';
import { __, _n, sprintf } from '@wordpress/i18n';
import { formatLocalizedCalendarDate, getLocalizedKindLabel } from './i18n';
import {
	formatAnchorFallback,
	getRenderableEntries,
	normalizeDisplayOrder,
	normalizeHeadingLevel,
	normalizeInstanceId,
	partitionEntries,
	sortEntries,
	stripHtmlTags,
} from './model';

/**
 * Renders a single serialized changelog entry list item.
 *
 * @param {Object} entry Normalized changelog entry.
 * @param {number} index Entry index in its rendered list.
 * @return {Object} Serialized list item.
 */
function renderEntry( entry, index ) {
	const kindLabel = getLocalizedKindLabel( entry.kind );
	const dateText =
		formatLocalizedCalendarDate( entry.isoDate ) || entry.displayDate;
	const hasSectionLabel = stripHtmlTags( entry.sectionLabel ) !== '';
	const fallbackSectionText = entry.sectionAnchor
		? sprintf(
				/* translators: %s: human-readable section identifier words. */
				__( 'Section: %s', 'trail-edits-article-changelog' ),
				formatAnchorFallback( entry.sectionAnchor )
			)
		: '';
	const hasSectionMeta = Boolean( entry.sectionAnchor || hasSectionLabel );

	return (
		<li
			key={ entry.id || `${ entry.isoDate }-${ index }` }
			className={ `acl-entry acl-entry--${ entry.kind }` }
		>
			<div className="acl-meta">
				<time
					className="dt-updated acl-date"
					dateTime={ entry.isoDate }
				>
					{ dateText }
				</time>{ ' ' }
				<span className="acl-meta-sep" aria-hidden="true">
					{ '· ' }
				</span>
				<span className="acl-kind">{ kindLabel }</span>
				{ hasSectionMeta && (
					<>
						{ ' ' }
						<span className="acl-meta-sep" aria-hidden="true">
							{ '· ' }
						</span>
					</>
				) }
				{ entry.sectionAnchor ? (
					<a
						className="acl-section-link"
						href={ `#${ entry.sectionAnchor }` }
					>
						{ hasSectionLabel ? (
							<RichText.Content
								value={ entry.sectionLabel.trim() }
							/>
						) : (
							fallbackSectionText
						) }
					</a>
				) : (
					hasSectionLabel && (
						<RichText.Content
							tagName="span"
							className="acl-section-label"
							value={ entry.sectionLabel.trim() }
						/>
					)
				) }
			</div>
			<RichText.Content
				tagName="div"
				className="p-summary acl-summary"
				value={ entry.summary }
			/>
		</li>
	);
}

/**
 * Static save serializer for Trail Edits – Article Changelog.
 *
 * @param {Object} props            Block save props.
 * @param {Object} props.attributes Block attributes.
 * @return {Object|null} Saved static HTML or null when empty.
 */
export default function save( { attributes } ) {
	const {
		instanceId = '',
		heading = 'Article changelog',
		headingLevel = 2,
		displayOrder = 'newest',
		collapseAfter = 0,
		entries = [],
	} = attributes;

	const renderableEntries = getRenderableEntries( entries );
	if ( renderableEntries.length === 0 ) {
		return null;
	}

	const blockProps = useBlockProps.save();

	const safeDisplayOrder = normalizeDisplayOrder( displayOrder );
	const sortedEntries = sortEntries( renderableEntries, safeDisplayOrder );
	const { visibleEntries, collapsedEntries } = partitionEntries(
		sortedEntries,
		collapseAfter
	);

	const trimmedHeading = typeof heading === 'string' ? heading.trim() : '';
	const hasHeading =
		trimmedHeading !== '' && stripHtmlTags( trimmedHeading ) !== '';
	const headingTag = `h${ normalizeHeadingLevel( headingLevel ) }`;
	const safeInstanceId = normalizeInstanceId( instanceId );
	const headingId = safeInstanceId
		? `acl-heading-${ safeInstanceId }`
		: 'acl-heading';

	const collapsedCount = collapsedEntries.length;
	let summaryLabel = '';
	if ( collapsedCount > 0 ) {
		if ( safeDisplayOrder === 'oldest' ) {
			summaryLabel = sprintf(
				/* translators: %d: number of hidden newer changelog entries. */
				_n(
					'Show %d newer entry',
					'Show %d newer entries',
					collapsedCount,
					'trail-edits-article-changelog'
				),
				collapsedCount
			);
		} else {
			summaryLabel = sprintf(
				/* translators: %d: number of hidden older changelog entries. */
				_n(
					'Show %d older entry',
					'Show %d older entries',
					collapsedCount,
					'trail-edits-article-changelog'
				),
				collapsedCount
			);
		}
	}

	const body = (
		<>
			<ol className="acl-list">
				{ visibleEntries.map( ( entry, index ) =>
					renderEntry( entry, index )
				) }
			</ol>
			{ collapsedCount > 0 && (
				<details className="acl-more">
					<summary className="acl-more-summary">
						{ summaryLabel }
					</summary>
					<ol
						className="acl-list acl-list--collapsed"
						start={ visibleEntries.length + 1 }
					>
						{ collapsedEntries.map( ( entry, index ) =>
							renderEntry( entry, visibleEntries.length + index )
						) }
					</ol>
				</details>
			) }
		</>
	);

	if ( hasHeading ) {
		return (
			<section { ...blockProps } aria-labelledby={ headingId }>
				<RichText.Content
					tagName={ headingTag }
					id={ headingId }
					className="acl-heading"
					value={ trimmedHeading }
				/>
				{ body }
			</section>
		);
	}

	return <div { ...blockProps }>{ body }</div>;
}
