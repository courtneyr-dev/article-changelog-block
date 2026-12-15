import { speak } from '@wordpress/a11y';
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
import {
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { formatLocalizedCalendarDate, getLocalizedKindLabels } from './i18n';
import {
	VALID_HEADING_LEVELS,
	createInstanceId,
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
		displayDate: formatLocalizedCalendarDate( isoDate ),
		kind: 'update',
		summary: '',
		sectionLabel: '',
		sectionAnchor: '',
	};
}

/**
 * Editor component for Trail Edits – Article Changelog.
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
		hasInitialized = false,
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
	const kindLabels = getLocalizedKindLabels();

	const [ anchorDrafts, setAnchorDrafts ] = useState( {} );
	const dateRefs = useRef( {} );
	const moveUpRefs = useRef( {} );
	const moveDownRefs = useRef( {} );
	const removeRefs = useRef( {} );
	const addButtonRef = useRef( null );
	const pendingFocusRef = useRef( null );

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

	// Guarantee a unique instanceId and seed exactly once for newly inserted blocks.
	useEffect( () => {
		const normalized = normalizeInstanceId( instanceId );
		const needsNewId = ! normalized || hasPrecedingDuplicate;
		const needsSeed =
			! hasInitialized &&
			! normalized &&
			( ! Array.isArray( entries ) || entries.length === 0 );

		if ( ! needsNewId && hasInitialized ) {
			return;
		}

		const patch = {};
		if ( needsNewId ) {
			const taken = new Set(
				allOtherIdsKey ? allOtherIdsKey.split( ',' ) : []
			);
			let nextId = createInstanceId();
			while ( nextId === normalized || taken.has( nextId ) ) {
				nextId = createInstanceId();
			}
			patch.instanceId = nextId;
		}
		if ( ! hasInitialized ) {
			patch.hasInitialized = true;
		}
		if ( needsSeed ) {
			patch.entries = [ createBlankEntry() ];
		}

		if ( Object.keys( patch ).length > 0 ) {
			setAttributes( patch );
		}
	}, [
		instanceId,
		hasInitialized,
		hasPrecedingDuplicate,
		allOtherIdsKey,
		entries,
		setAttributes,
	] );

	const safeEntries = useMemo(
		() => ( Array.isArray( entries ) ? entries : [] ),
		[ entries ]
	);

	// Restore keyboard focus cleanly after list mutations.
	useEffect( () => {
		const pending = pendingFocusRef.current;
		if ( ! pending ) {
			return;
		}
		pendingFocusRef.current = null;

		let target = null;
		if ( pending.type === 'add' ) {
			target = addButtonRef.current;
		} else if ( pending.type === 'date' ) {
			target = dateRefs.current[ pending.key ];
		} else if ( pending.type === 'moveUp' ) {
			target = moveUpRefs.current[ pending.key ];
		} else if ( pending.type === 'moveDown' ) {
			target = moveDownRefs.current[ pending.key ];
		} else if ( pending.type === 'remove' ) {
			target = removeRefs.current[ pending.key ];
		}

		if (
			target &&
			typeof target.focus === 'function' &&
			! target.disabled
		) {
			target.focus();
		} else if (
			addButtonRef.current &&
			typeof addButtonRef.current.focus === 'function'
		) {
			addButtonRef.current.focus();
		}
	}, [ safeEntries ] );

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

		const movedKey = moved.id || `entry-${ toIndex }`;
		const movingUp = toIndex < fromIndex;
		let focusType = movingUp ? 'moveUp' : 'moveDown';
		if ( movingUp && toIndex === 0 ) {
			focusType = 'moveDown';
		} else if ( ! movingUp && toIndex === nextEntries.length - 1 ) {
			focusType = 'moveUp';
		}

		pendingFocusRef.current = { type: focusType, key: movedKey };
		setAttributes( { entries: nextEntries } );
		speak(
			sprintf(
				/* translators: 1: new 1-based position, 2: total number of entries. */
				__(
					'Moved changelog entry to position %1$d of %2$d.',
					'trail-edits-article-changelog'
				),
				toIndex + 1,
				nextEntries.length
			),
			'polite'
		);
	};

	const removeEntry = ( index ) => {
		const removed = safeEntries[ index ];
		const removedKey = removed?.id || `entry-${ index }`;
		const nextEntries = safeEntries.filter(
			( _item, itemIndex ) => itemIndex !== index
		);

		if ( nextEntries.length > 0 ) {
			const targetIndex = Math.min( index, nextEntries.length - 1 );
			const targetEntry = nextEntries[ targetIndex ];
			pendingFocusRef.current = {
				type: 'remove',
				key: targetEntry.id || `entry-${ targetIndex }`,
			};
		} else {
			pendingFocusRef.current = { type: 'add' };
		}

		setAnchorDrafts( ( prev ) => {
			if ( ! Object.prototype.hasOwnProperty.call( prev, removedKey ) ) {
				return prev;
			}
			const next = { ...prev };
			delete next[ removedKey ];
			return next;
		} );

		setAttributes( { entries: nextEntries, hasInitialized: true } );
		speak(
			__( 'Removed changelog entry.', 'trail-edits-article-changelog' ),
			'polite'
		);
	};

	const addEntry = () => {
		const entry = createBlankEntry();
		pendingFocusRef.current = { type: 'date', key: entry.id };
		setAttributes( {
			entries: [ ...safeEntries, entry ],
			hasInitialized: true,
		} );
		speak(
			sprintf(
				/* translators: %d: total number of entries after adding. */
				__(
					'Added changelog entry %d.',
					'trail-edits-article-changelog'
				),
				safeEntries.length + 1
			),
			'polite'
		);
	};

	const handleAnchorChange = ( index, rowKey, rawValue ) => {
		setAnchorDrafts( ( prev ) => ( { ...prev, [ rowKey ]: rawValue } ) );
		const trimmed = rawValue.trim();
		if ( trimmed === '' || /^#?[A-Za-z0-9_-]*$/.test( trimmed ) ) {
			updateEntry( index, {
				sectionAnchor: sanitizeAnchorId( rawValue ),
			} );
		}
	};

	const handleAnchorBlur = ( index, rowKey, rawValue ) => {
		updateEntry( index, {
			sectionAnchor: sanitizeAnchorId( rawValue ),
		} );
		setAnchorDrafts( ( prev ) => {
			if ( ! Object.prototype.hasOwnProperty.call( prev, rowKey ) ) {
				return prev;
			}
			const next = { ...prev };
			delete next[ rowKey ];
			return next;
		} );
	};

	return (
		<>
			<BlockControls group="block">
				<ToolbarGroup
					label={ __(
						'Heading level',
						'trail-edits-article-changelog'
					) }
				>
					{ VALID_HEADING_LEVELS.map( ( level ) => (
						<ToolbarButton
							key={ level }
							isPressed={ safeHeadingLevel === level }
							label={ sprintf(
								/* translators: %1$d: HTML heading level (2, 3, or 4). */
								__(
									'H%1$d — Heading %1$d',
									'trail-edits-article-changelog'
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
						'trail-edits-article-changelog'
					) }
					initialOpen={ true }
				>
					<SelectControl
						label={ __(
							'Display order',
							'trail-edits-article-changelog'
						) }
						value={ safeDisplayOrder }
						options={ [
							{
								label: __(
									'Newest first',
									'trail-edits-article-changelog'
								),
								value: 'newest',
							},
							{
								label: __(
									'Oldest first',
									'trail-edits-article-changelog'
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
							'trail-edits-article-changelog'
						) }
						value={ safeCollapseAfter }
						min={ 0 }
						max={ 10 }
						help={ __(
							'Number of entries shown before remaining entries collapse into a disclosure toggle. Set to 0 to show all entries.',
							'trail-edits-article-changelog'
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
							'trail-edits-article-changelog'
						) }
						help={ __(
							'Opt in to emit Schema.org CorrectionComment structured data on singular views.',
							'trail-edits-article-changelog'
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
					disableLineBreaks
					value={ heading }
					placeholder={ __(
						'Optional changelog heading',
						'trail-edits-article-changelog'
					) }
					aria-label={ __(
						'Changelog heading',
						'trail-edits-article-changelog'
					) }
					onChange={ ( nextHeading ) =>
						setAttributes( { heading: nextHeading } )
					}
				/>

				{ safeEntries.length === 0 ? (
					<p className="acl-editor-empty">
						{ __(
							'No changelog entries yet. Add an entry below to render this ledger on the published article.',
							'trail-edits-article-changelog'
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
									kindLabels,
									entry.kind
								)
									? entry.kind
									: 'update';
							const anchorValue =
								Object.prototype.hasOwnProperty.call(
									anchorDrafts,
									rowKey
								)
									? anchorDrafts[ rowKey ]
									: entry.sectionAnchor || '';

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
													'trail-edits-article-changelog'
												) }
											</label>
											<input
												ref={ ( node ) => {
													dateRefs.current[ rowKey ] =
														node;
												} }
												id={ `${ rowFieldId }-date` }
												type="date"
												className="acl-editor-input acl-editor-input--date"
												value={ entry.isoDate || '' }
												aria-label={ sprintf(
													/* translators: %d: 1-based entry row number. */
													__(
														'Date for entry %d',
														'trail-edits-article-changelog'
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
															? formatLocalizedCalendarDate(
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
													'trail-edits-article-changelog'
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
														'trail-edits-article-changelog'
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
													kindLabels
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
													'trail-edits-article-changelog'
												) }
											</label>
											<RichText
												id={ `${ rowFieldId }-section-label` }
												tagName="span"
												className="acl-editor-input acl-editor-input--section-label acl-editor-richtext-input"
												allowedFormats={ [] }
												disableLineBreaks
												value={
													entry.sectionLabel || ''
												}
												placeholder={ __(
													'Human-readable section name',
													'trail-edits-article-changelog'
												) }
												aria-label={ sprintf(
													/* translators: %d: 1-based entry row number. */
													__(
														'Section label for entry %d',
														'trail-edits-article-changelog'
													),
													entryNumber
												) }
												onChange={ ( nextLabel ) =>
													updateEntry( index, {
														sectionLabel: nextLabel,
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
													'trail-edits-article-changelog'
												) }
											</label>
											<input
												id={ `${ rowFieldId }-section-anchor` }
												type="text"
												className="acl-editor-input acl-editor-input--section-anchor"
												value={ anchorValue }
												placeholder={ __(
													'section-id',
													'trail-edits-article-changelog'
												) }
												aria-label={ sprintf(
													/* translators: %d: 1-based entry row number. */
													__(
														'Section anchor for entry %d',
														'trail-edits-article-changelog'
													),
													entryNumber
												) }
												onChange={ ( event ) =>
													handleAnchorChange(
														index,
														rowKey,
														event.target.value
													)
												}
												onBlur={ ( event ) =>
													handleAnchorBlur(
														index,
														rowKey,
														event.target.value
													)
												}
											/>
										</div>
									</div>

									<div className="acl-editor-summary-wrap">
										<label
											htmlFor={ `${ rowFieldId }-summary` }
											className="acl-editor-label"
										>
											{ __(
												'Summary',
												'trail-edits-article-changelog'
											) }
										</label>
										<RichText
											id={ `${ rowFieldId }-summary` }
											tagName="div"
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
												'trail-edits-article-changelog'
											) }
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Summary for entry %d',
													'trail-edits-article-changelog'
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
											ref={ ( node ) => {
												moveUpRefs.current[ rowKey ] =
													node;
											} }
											variant="secondary"
											size="compact"
											disabled={ index === 0 }
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Move up (entry %d)',
													'trail-edits-article-changelog'
												),
												entryNumber
											) }
											onClick={ () =>
												moveEntry( index, index - 1 )
											}
										>
											{ __(
												'Move up',
												'trail-edits-article-changelog'
											) }
										</Button>
										<Button
											ref={ ( node ) => {
												moveDownRefs.current[ rowKey ] =
													node;
											} }
											variant="secondary"
											size="compact"
											disabled={
												index === safeEntries.length - 1
											}
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Move down (entry %d)',
													'trail-edits-article-changelog'
												),
												entryNumber
											) }
											onClick={ () =>
												moveEntry( index, index + 1 )
											}
										>
											{ __(
												'Move down',
												'trail-edits-article-changelog'
											) }
										</Button>
										<Button
											ref={ ( node ) => {
												removeRefs.current[ rowKey ] =
													node;
											} }
											variant="tertiary"
											size="compact"
											isDestructive
											aria-label={ sprintf(
												/* translators: %d: 1-based entry row number. */
												__(
													'Remove (entry %d)',
													'trail-edits-article-changelog'
												),
												entryNumber
											) }
											onClick={ () =>
												removeEntry( index )
											}
										>
											{ __(
												'Remove',
												'trail-edits-article-changelog'
											) }
										</Button>
									</div>
								</li>
							);
						} ) }
					</ol>
				) }

				<div className="acl-editor-footer">
					<Button
						ref={ addButtonRef }
						variant="secondary"
						onClick={ addEntry }
					>
						{ __( 'Add entry', 'trail-edits-article-changelog' ) }
					</Button>
				</div>
			</div>
		</>
	);
}
