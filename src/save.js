import { RichText, useBlockProps } from '@wordpress/block-editor';
import { __, _n, sprintf } from '@wordpress/i18n';
import {
	ENTRY_KINDS,
	getRenderableEntries,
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
	const kindLabel = ENTRY_KINDS[ entry.kind ] || ENTRY_KINDS.update;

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
					{ entry.displayDate }
				</time>
				<span className="acl-kind">{ kindLabel }</span>
				{ entry.sectionAnchor ? (
					<a
						className="acl-section-link"
						href={ `#${ entry.sectionAnchor }` }
					>
						{ entry.sectionLabel || `#${ entry.sectionAnchor }` }
					</a>
				) : (
					entry.sectionLabel && (
						<span className="acl-section-label">
							{ entry.sectionLabel }
						</span>
					)
				) }
			</div>
			<RichText.Content
				tagName="p"
				className="p-summary acl-summary"
				value={ entry.summary }
			/>
		</li>
	);
}

/**
 * Static save serializer for Article Changelog Block.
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

	const sortedEntries = sortEntries( renderableEntries, displayOrder );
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
	const summaryLabel =
		collapsedCount === 1
			? __( 'Show 1 older entry', 'article-changelog-block' )
			: sprintf(
					/* translators: %d: number of hidden changelog entries. */
					_n(
						'Show %d older entry',
						'Show %d older entries',
						collapsedCount,
						'article-changelog-block'
					),
					collapsedCount
				);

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
