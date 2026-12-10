import {
	BlockControls,
	InspectorControls,
	RichText,
	store as blockEditorStore,
	useBlockProps,
} from '@wordpress/block-editor';
import {
	Button,
	PanelBody,
	RangeControl,
	SelectControl,
	ToggleControl,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { useEffect, useId, useRef } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import {
	ENTRY_KINDS,
	VALID_HEADING_LEVELS,
	createInstanceId,
	formatCalendarDate,
	getLocalTodayIsoDate,
	normalizeCollapseAfter,
	normalizeDisplayOrder,
	normalizeHeadingLevel,
	normalizeInstanceId,
	parseIsoDateParts,
	sanitizeAnchorId,
} from './model';

const BLOCK_NAME = 'article-changelog-block/ledger';

/**
 * Collects ledger instance IDs appearing before the target block in document order.
 *
 * @param {Array<Object>} blocks         Editor block tree.
 * @param {string}        targetClientId Current block clientId.
 * @return {Set<string>} Set of preceding instance IDs.
 */
function findPrecedingInstanceIds( blocks, targetClientId ) {
	const seen = new Set();
	let foundTarget = false;

	function walk( list ) {
		if ( ! Array.isArray( list ) || foundTarget ) {
			return;
		}
		for ( const block of list ) {
			if ( foundTarget ) {
				return;
			}
			if ( block.clientId === targetClientId ) {
				foundTarget = true;
				return;
			}
			if ( block.name === BLOCK_NAME ) {
				const id = normalizeInstanceId( block.attributes?.instanceId );
				if ( id ) {
					seen.add( id );
				}
			}
			if (
				Array.isArray( block.innerBlocks ) &&
				block.innerBlocks.length > 0
			) {
				walk( block.innerBlocks );
			}
		}
	}

	walk( blocks );
	return seen;
}

/**
 * Collects all ledger instance IDs across the block tree excluding the current block.
 *
 * @param {Array<Object>} blocks          Editor block tree.
 * @param {string}        excludeClientId Current block clientId.
 * @param {Set<string>}   [acc]           Accumulator set.
 * @return {Set<string>} Set of existing instance IDs.
 */
function collectAllOtherInstanceIds(
	blocks,
	excludeClientId,
	acc = new Set()
) {
	if ( ! Array.isArray( blocks ) ) {
		return acc;
	}

	for ( const block of blocks ) {
		if ( block.name === BLOCK_NAME && block.clientId !== excludeClientId ) {
			const id = normalizeInstanceId( block.attributes?.instanceId );
			if ( id ) {
				acc.add( id );
			}
		}
		if (
			Array.isArray( block.innerBlocks ) &&
			block.innerBlocks.length > 0
		) {
			collectAllOtherInstanceIds(
				block.innerBlocks,
				excludeClientId,
				acc
			);
		}
	}

	return acc;
}

/**
 * Creates a fresh blank entry seeded with today's local calendar date.
 *
 * @return {Object} Starter changelog entry object.
 */
function createBlankEntry() {
	const isoDate = getLocalTodayIsoDate();
	return {
		id: createInstanceId(),
		isoDate,
		displayDate: formatCalendarDate( isoDate ),
		kind: 'update',
		summary: '',
		sectionLabel: '',
		sectionAnchor: '',
	};
}

/**
 * Editor component for Article Changelog Block.
 *
 * @param {Object}                 props               Block editor props.
 * @param {Object}                 props.attributes    Block attributes.
 * @param {function(Object): void} props.setAttributes Attribute setter.
 * @param {string}                 props.clientId      Gutenberg block client ID.
 * @return {Object} Block editor UI.
 */
export default function Edit( { attributes, setAttributes, clientId } ) {
	const {
		instanceId = '',
		heading = 'Article changelog',
		headingLevel = 2,
		displayOrder = 'newest',
		collapseAfter = 0,
		emitSchema = false,
		entries = [],
	} = attributes;

	const safeHeadingLevel = normalizeHeadingLevel( headingLevel );
	const safeDisplayOrder = normalizeDisplayOrder( displayOrder );
	const safeCollapseAfter = normalizeCollapseAfter( collapseAfter );
	const headingTag = `h${ safeHeadingLevel }`;
	const fieldIdPrefix = useId();
	const hasSeededRef = useRef( false );

	const blockProps = useBlockProps( {
		className: 'acl-editor',
	} );

	const { hasPrecedingDuplicate, allOtherIdsKey } = useSelect(
		( select ) => {
			const normalized = normalizeInstanceId( instanceId );
			const blocks = select( blockEditorStore ).getBlocks();
			const preceding = normalized
				? findPrecedingInstanceIds( blocks, clientId )
				: new Set();
			const others = collectAllOtherInstanceIds( blocks, clientId );

			return {
				hasPrecedingDuplicate: Boolean(
					normalized && preceding.has( normalized )
				),
				allOtherIdsKey: Array.from( others ).join( ',' ),
			};
		},
		[ clientId, instanceId ]
	);

	// Guarantee a unique instanceId on mount and deduplicate duplicated blocks.
	useEffect( () => {
		const normalized = normalizeInstanceId( instanceId );
		if ( ! normalized || hasPrecedingDuplicate ) {
			const taken = new Set(
				allOtherIdsKey ? allOtherIdsKey.split( ',' ) : []
			);
			let nextId = createInstanceId();
			while ( nextId === normalized || taken.has( nextId ) ) {
				nextId = createInstanceId();
			}
			setAttributes( { instanceId: nextId } );
		}
	}, [ instanceId, hasPrecedingDuplicate, allOtherIdsKey, setAttributes ] );

	// Seed one starter entry on first mount when entries start empty.
	useEffect( () => {
		if ( hasSeededRef.current ) {
			return;
		}
		hasSeededRef.current = true;
		if ( ! Array.isArray( entries ) || entries.length === 0 ) {
			setAttributes( {
				entries: [ createBlankEntry() ],
			} );
		}
	}, [ entries, setAttributes ] );

	const safeEntries = Array.isArray( entries ) ? entries : [];

	const updateEntry = ( index, patch ) => {
		const nextEntries = safeEntries.map( ( item, itemIndex ) =>
			itemIndex === index ? { ...item, ...patch } : item
		);
		setAttributes( { entries: nextEntries } );
	};

	const moveEntry = ( fromIndex, toIndex ) => {
		if (
			toIndex < 0 ||
			toIndex >= safeEntries.length ||
			fromIndex === toIndex
		) {
			return;
		}
		const nextEntries = [ ...safeEntries ];
		const [ moved ] = nextEntries.splice( fromIndex, 1 );
		nextEntries.splice( toIndex, 0, moved );
		setAttributes( { entries: nextEntries } );
	};

	const removeEntry = ( index ) => {
		const nextEntries = safeEntries.filter(
			( _item, itemIndex ) => itemIndex !== index
		);
		setAttributes( { entries: nextEntries } );
	};

	const addEntry = () => {
		setAttributes( {
			entries: [ ...safeEntries, createBlankEntry() ],
		} );
	};

	return (
		<>
			<BlockControls group="block">
				<ToolbarGroup
					label={ __( 'Heading level', 'article-changelog-block' ) }
				>
					{ VALID_HEADING_LEVELS.map( ( level ) => (
						<ToolbarButton
							key={ level }
							isPressed={ safeHeadingLevel === level }
							label={ sprintf(
								/* translators: %1$d: HTML heading level (2, 3, or 4). */
								__(
									'H%1$d — Heading %1$d',
									'article-changelog-block'
								),
								level
							) }
							onClick={ () =>
								setAttributes( { headingLevel: level } )
							}
						>
							{ `H${ level }` }
						</ToolbarButton>
					) ) }
				</ToolbarGroup>
			</BlockControls>

			<InspectorControls>
				<PanelBody
					title={ __(
						'Display settings',
						'article-changelog-block'
					) }
					initialOpen={ true }
				>
					<SelectControl
						label={ __(
							'Display order',
							'article-changelog-block'
						) }
						value={ safeDisplayOrder }
						options={ [
							{
								label: __(
									'Newest first',
									'article-changelog-block'
								),
								value: 'newest',
							},
							{
								label: __(
									'Oldest first',
									'article-changelog-block'
								),
								value: 'oldest',
							},
						] }
						onChange={ ( nextOrder ) =>
							setAttributes( {
								displayOrder:
									normalizeDisplayOrder( nextOrder ),
							} )
						}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>

					<RangeControl
						label={ __(
							'Show before collapsing',
							'article-changelog-block'
						) }
						value={ safeCollapseAfter }
						min={ 0 }
						max={ 10 }
						help={ __(
							'Number of entries shown before older entries collapse into a disclosure toggle. Set to 0 to show all entries.',
							'article-changelog-block'
						) }
						onChange={ ( nextCount ) =>
							setAttributes( {
								collapseAfter: normalizeCollapseAfter(
									nextCount ?? 0
								),
							} )
						}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>

					<ToggleControl
						label={ __(
							'Structured data (CorrectionComment JSON-LD)',
							'article-changelog-block'
						) }
						help={ __(
							'Opt in to emit Schema.org CorrectionComment structured data on singular views.',
							'article-changelog-block'
						) }
						checked={ Boolean( emitSchema ) }
						onChange={ ( nextEmit ) =>
							setAttributes( {
								emitSchema: Boolean( nextEmit ),
							} )
						}
						__nextHasNoMarginBottom
					/>
				</PanelBody>
			</InspectorControls>

			<div { ...blockProps }>
				<RichText
					tagName={ headingTag }
					className="acl-heading acl-editor-heading"
					allowedFormats={ [] }
					value={ heading }
					placeholder={ __(
						'Optional changelog heading',
						'article-changelog-block'
					) }
					aria-label={ __(
						'Changelog heading',
						'article-changelog-block'
					) }
					onChange={ ( nextHeading ) =>
						setAttributes( { heading: nextHeading } )
					}
				/>

				{ safeEntries.length === 0 ? (
					<p className="acl-editor-empty">
						{ __(
							'No changelog entries yet. Add an entry below to render this ledger on the published article.',
							'article-changelog-block'
						) }
					</p>
				) : (
					<ol className="acl-editor-list">
						{ safeEntries.map( ( entry, index ) => {
							const rowKey = entry.id || `entry-${ index }`;
							const rowFieldId = `${ fieldIdPrefix }-${ index }`;
							const entryNumber = index + 1;
							const safeKind =
								typeof entry.kind === 'string' &&
								Object.prototype.hasOwnProperty.call(
									ENTRY_KINDS,
									entry.kind
								)
									? entry.kind
									: 'update';

							return (
								<li key={ rowKey } className="acl-editor-row">
									<div className="acl-editor-fields">
										<div className="acl-editor-field">
											<label
												htmlFor={ `${ rowFieldId }-date` }
												className="acl-editor-label"
											>
												{ __(
													'Date',
													'article-changelog-block'
												) }
											</label>
											<input
												id={ `${ rowFieldId }-date` }
												type="date"
												className="acl-editor-input acl-editor-input--date"
												value={ entry.isoDate || '' }
												aria-label={ sprintf(
													/* translators: %d: 1-based entry row number. */
													__(
														'Date for entry %d',
														'article-changelog-block'
													),
													entryNumber
												) }
												onChange={ ( event ) => {
													const rawDate =
														event.target.value;
													const parts =
														parseIsoDateParts(
															rawDate
														);
													updateEntry( index, {
														isoDate: parts
															? rawDate
															: '',
														displayDate: parts
															? formatCalendarDate(
																	rawDate
																)
															: '',
													} );
												} }
											/>
										</div>

										<div className="acl-editor-field">
											<label
												htmlFor={ `${ rowFieldId }-kind` }
												className="acl-editor-label"
											>
												{ __(
													'Kind',
													'article-changelog-block'
												) }
											</label>
											<select
												id={ `${ rowFieldId }-kind` }
												className="acl-editor-input acl-editor-input--kind"
												value={ safeKind }
												aria-label={ sprintf(
													/* translators: %d: 1-based entry row number. */
													__(
														'Kind for entry %d',
														'article-changelog-block'
													),
													entryNumber
												) }
												onChange={ ( event ) =>
													updateEntry( index, {
														kind: event.target
															.value,
													} )
												}
											>
												{ Object.entries(
													ENTRY_KINDS
												).map( ( [ value, label ] ) => (
													<option
														key={ value }
														value={ value }
													>
														{ label }
													</option>
												) ) }
											</select>
										</div>

										<div className="acl-editor-field">
											<label
												htmlFor={ `${ rowFieldId }-section-label` }
												className="acl-editor-label"
											>
												{ __(
													'Section label',
													'article-changelog-block'
												) }
											</label>
											<input
												id={ `${ rowFieldId }-section-label` }
												type="text"
												className="acl-editor-input acl-editor-input--section-label"
												value={
													entry.sectionLabel || ''
												}
												placeholder={ __(
													'Optional section',
													'article-changelog-block'
												) }
												aria-label={ sprintf(
													/* translators: %d: 1-based entry row number. */
													__(
														'Section label for entry %d',
														'article-changelog-block'
													),
													entryNumber
												) }
												onChange={ ( event ) =>
													updateEntry( index, {
														sectionLabel:
															event.target.value,
													} )
												}
											/>
										</div>

										<div className="acl-editor-field">
											<label
												htmlFor={ `${ rowFieldId }-section-anchor` }
												className="acl-editor-label"
											>
												{ __(
													'Section anchor',
													'article-changelog-block'
												) }
											</label>
											<input
												id={ `${ rowFieldId }-section-anchor` }
												type="text"
												className="acl-editor-input acl-editor-input--section-anchor"
												value={
													entry.sectionAnchor || ''
												}
												placeholder={ __(
													'section-id',
													'article-changelog-block'
												) }
												aria-label={ sprintf(
													/* translators: %d: 1-based entry row number. */
													__(
														'Section anchor for entry %d',
														'article-changelog-block'
													),
													entryNumber
												) }
												onChange={ ( event ) =>
													updateEntry( index, {
														sectionAnchor:
															sanitizeAnchorId(
																event.target
																	.value
															),
													} )
												}
											/>
										</div>
									</div>

									<div className="acl-editor-summary-wrap">
										<span className="acl-editor-label">
											{ __(
												'Summary',
												'article-changelog-block'
											) }
										</span>
										<RichText
											tagName="p"
											className="acl-summary acl-editor-summary"
											allowedFormats={ [
												'core/link',
												'core/bold',
												'core/italic',
												'core/code',
											] }
											value={ entry.summary || '' }
											placeholder={ __(
												'Describe what changed or was corrected…',
												'article-changelog-block'
											) }
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Summary for entry %d',
													'article-changelog-block'
												),
												entryNumber
											) }
											onChange={ ( nextSummary ) =>
												updateEntry( index, {
													summary: nextSummary,
												} )
											}
										/>
									</div>

									<div className="acl-editor-actions">
										<Button
											variant="secondary"
											size="compact"
											disabled={ index === 0 }
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Move up (entry %d)',
													'article-changelog-block'
												),
												entryNumber
											) }
											onClick={ () =>
												moveEntry( index, index - 1 )
											}
										>
											{ __(
												'Move up',
												'article-changelog-block'
											) }
										</Button>
										<Button
											variant="secondary"
											size="compact"
											disabled={
												index === safeEntries.length - 1
											}
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Move down (entry %d)',
													'article-changelog-block'
												),
												entryNumber
											) }
											onClick={ () =>
												moveEntry( index, index + 1 )
											}
										>
											{ __(
												'Move down',
												'article-changelog-block'
											) }
										</Button>
										<Button
											variant="tertiary"
											size="compact"
											isDestructive
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Remove (entry %d)',
													'article-changelog-block'
												),
												entryNumber
											) }
											onClick={ () =>
												removeEntry( index )
											}
										>
											{ __(
												'Remove',
												'article-changelog-block'
											) }
										</Button>
									</div>
								</li>
							);
						} ) }
					</ol>
				) }

				<div className="acl-editor-footer">
					<Button variant="secondary" onClick={ addEntry }>
						{ __( 'Add entry', 'article-changelog-block' ) }
					</Button>
				</div>
			</div>
		</>
	);
}
