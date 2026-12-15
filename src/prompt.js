import { createBlock } from '@wordpress/blocks';
import {
	Button,
	SelectControl,
	TextareaControl,
	ToggleControl,
} from '@wordpress/components';
import { useDispatch, useSelect, select } from '@wordpress/data';
import { PluginDocumentSettingPanel } from '@wordpress/editor';
import { useState, useEffect, useMemo } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { escapeHTML } from '@wordpress/escape-html';
import { registerPlugin } from '@wordpress/plugins';
import { dateI18n } from '@wordpress/date';
import { createInstanceId, ENTRY_KINDS } from './model';
import { getLocalizedKindLabel } from './i18n';
import { articleSignature, tracksPost } from './workflow';
import metadata from './block.json';

const scope = 'trail-edits';
const pref = 'rules:' + window.location.pathname.split( '/wp-admin/' )[ 0 ];
const noRules = {};
const notice = 'trail-edits-review';

function Panel( { id } ) {
	const { set } = useDispatch( 'core/preferences' );
	const { createNotice, removeNotice } = useDispatch( 'core/notices' );
	const { insertBlock, updateBlockAttributes } =
		useDispatch( 'core/block-editor' );
	const [ summary, setSummary ] = useState( '' );
	const [ kind, setKind ] = useState( 'update' );
	const [ maintenance, setMaintenance ] = useState( false );
	const [ approved, setApproved ] = useState( '' );
	const [ message, setMessage ] = useState( '' );
	const {
		rules,
		termData,
		published,
		savedTitle,
		savedBody,
		title,
		body,
		dirty,
	} = useSelect(
		( get ) => {
			const editor = get( 'core/editor' );
			const core = get( 'core' );
			const list = [];
			for ( const tax of core.getTaxonomies( { type: 'post' } ) || [] ) {
				const ids = editor.getEditedPostAttribute( tax.rest_base );
				if ( ! Array.isArray( ids ) ) {
					continue;
				}
				for ( const termId of ids ) {
					if ( ! Number.isInteger( termId ) ) {
						continue;
					}
					const term = core.getEntityRecord(
						'taxonomy',
						tax.slug,
						termId
					);
					list.push( {
						key: tax.slug + ':' + termId,
						label: tax.name + ' — ' + ( term?.name || termId ),
					} );
				}
			}
			const choices =
				get( 'core/preferences' ).get( scope, pref ) || noRules;
			const tracking = tracksPost(
				choices,
				id,
				list.map( ( term ) => term.key )
			);
			return {
				rules: choices,
				termData: JSON.stringify( list ),
				published:
					editor.getCurrentPostAttribute( 'status' ) === 'publish',
				savedTitle: editor.getCurrentPostAttribute( 'title' ) || '',
				savedBody: editor.getCurrentPostAttribute( 'content' ) || '',
				title: editor.getEditedPostAttribute( 'title' ) || '',
				body: tracking ? editor.getEditedPostContent() || '' : '',
				dirty: editor.isEditedPostDirty(),
			};
		},
		[ id ]
	);
	const terms = useMemo( () => JSON.parse( termData ), [ termData ] );
	const postKey = 'post:' + id;
	function change( key, value ) {
		const next = { ...rules };
		if ( value === undefined ) {
			delete next[ key ];
		} else {
			next[ key ] = value;
		}
		set( scope, pref, next );
	}
	const enabled = tracksPost(
		rules,
		id,
		terms.map( ( term ) => term.key )
	);
	const eligible = published && enabled && dirty;
	const baseline = useMemo(
		() => ( eligible ? articleSignature( savedTitle, savedBody ) : '' ),
		[ eligible, savedTitle, savedBody ]
	);
	const [ current, setCurrent ] = useState( '' );
	useEffect( () => {
		if ( ! eligible ) {
			setCurrent( '' );
			setMaintenance( false );
			setApproved( '' );
			setSummary( '' );
			setKind( 'update' );
			setMessage( '' );
			return;
		}
		const timer = setTimeout(
			() => setCurrent( articleSignature( title, body ) ),
			350
		);
		return () => clearTimeout( timer );
	}, [ eligible, title, body ] );
	const pending =
		eligible &&
		Boolean( current ) &&
		baseline !== current &&
		! maintenance &&
		! approved;
	useEffect( () => {
		if ( ! pending ) {
			return;
		}
		createNotice(
			'info',
			__(
				'Article changed. Add an entry in the Trail Edits post panel or mark this as a maintenance edit.',
				'trail-edits-article-changelog'
			),
			{ id: notice }
		);
		return () => removeNotice( notice );
	}, [ pending, createNotice, removeNotice ] );

	function append() {
		const editor = select( 'core/editor' );
		if (
			! summary.trim() ||
			! pending ||
			articleSignature(
				editor.getEditedPostAttribute( 'title' ),
				editor.getEditedPostContent()
			) === baseline
		) {
			return;
		}
		const blocks = select( 'core/block-editor' );
		const ledgers = blocks.getBlocksByName( metadata.name );
		const ledger = ledgers.length && blocks.getBlock( ledgers[ 0 ] );
		if (
			ledgers.length > 1 ||
			( ledger &&
				( ! ledger.isValid ||
					blocks.getBlockRootClientId( ledger.clientId ) ) )
		) {
			setMessage(
				__(
					'Choose the existing changelog in the editor and add this entry there.',
					'trail-edits-article-changelog'
				)
			);
			return;
		}
		const entry = {
			id: createInstanceId(),
			isoDate: dateI18n( 'Y-m-d' ),
			kind,
			summary: escapeHTML( summary.trim() ),
		};
		if ( ledger ) {
			updateBlockAttributes( ledger.clientId, {
				entries: [ entry, ...ledger.attributes.entries ],
			} );
		} else {
			const footnotes = blocks
				.getBlocks()
				.findIndex( ( b ) => b.name === 'core/footnotes' );
			insertBlock(
				createBlock( metadata.name, {
					entries: [ entry ],
					instanceId: createInstanceId(),
					hasInitialized: true,
				} ),
				footnotes < 0 ? blocks.getBlockCount() : footnotes,
				'',
				false
			);
		}
		if (
			! select( 'core/editor' )
				.getEditedPostContent()
				.includes( entry.id )
		) {
			setMessage(
				__(
					'Could not add an entry. Check block permissions or template locks.',
					'trail-edits-article-changelog'
				)
			);
			return;
		}
		setApproved( entry.id );
		setSummary( '' );
		setMessage( '' );
	}
	useEffect( () => {
		if ( approved && ! body.includes( approved ) ) {
			setApproved( '' );
		}
	}, [ approved, body ] );
	return (
		<PluginDocumentSettingPanel
			name="workflow"
			title={ __( 'Trail Edits', 'trail-edits-article-changelog' ) }
		>
			<p>
				{ __(
					'Your account only. Prompt after publication when article text, links or images change. No entry appears until you approve it and save the post.',
					'trail-edits-article-changelog'
				) }
			</p>
			<SelectControl
				label={ __(
					'Track this post',
					'trail-edits-article-changelog'
				) }
				value={ String( rules[ postKey ] ) }
				options={ [
					{
						value: 'undefined',
						label: __(
							'Follow selected terms',
							'trail-edits-article-changelog'
						),
					},
					{
						value: 'true',
						label: __( 'Always', 'trail-edits-article-changelog' ),
					},
					{
						value: 'false',
						label: __( 'Never', 'trail-edits-article-changelog' ),
					},
				] }
				onChange={ ( v ) =>
					change(
						postKey,
						v === 'undefined' ? undefined : v === 'true'
					)
				}
			/>
			{ terms.map( ( t ) => (
				<ToggleControl
					key={ t.key }
					label={ sprintf(
						/* translators: %s: taxonomy and term name. */ __(
							'Track posts in %s',
							'trail-edits-article-changelog'
						),
						t.label
					) }
					checked={ rules[ t.key ] === true }
					onChange={ ( v ) => change( t.key, v || undefined ) }
				/>
			) ) }
			{ enabled && published && (
				<ToggleControl
					label={ __(
						'This is a maintenance edit',
						'trail-edits-article-changelog'
					) }
					checked={ maintenance }
					onChange={ setMaintenance }
				/>
			) }
			{ pending && (
				<>
					<SelectControl
						label={ __(
							'Change type',
							'trail-edits-article-changelog'
						) }
						value={ kind }
						options={ Object.keys( ENTRY_KINDS ).map(
							( value ) => ( {
								value,
								label: getLocalizedKindLabel( value ),
							} )
						) }
						onChange={ setKind }
					/>
					<TextareaControl
						label={ __(
							'What changed?',
							'trail-edits-article-changelog'
						) }
						value={ summary }
						onChange={ setSummary }
					/>
					<Button
						variant="primary"
						disabled={ ! summary.trim() }
						onClick={ append }
					>
						{ __(
							'Approve and append entry',
							'trail-edits-article-changelog'
						) }
					</Button>
				</>
			) }
			{ approved && (
				<p role="status">
					{ __(
						'Entry added. Save the post to publish it.',
						'trail-edits-article-changelog'
					) }
				</p>
			) }
			{ message && <p role="alert">{ message }</p> }
		</PluginDocumentSettingPanel>
	);
}

function Workflow() {
	const id = useSelect( ( get ) => {
		const editor = get( 'core/editor' );
		return (
			editor?.getCurrentPostType() === 'post' && editor.getCurrentPostId()
		);
	}, [] );
	return id ? <Panel key={ id } id={ id } /> : null;
}
registerPlugin( 'trail-edits', { render: Workflow } );
