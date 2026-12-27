'use strict';
const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );
const vm = require( 'node:vm' );

// Runs the committed editor script with stand-ins for WordPress, approves a
// first entry in the Trail Edits panel, and returns the post's block names.
// CI fails when build/ doesn't match src/, so this covers the source too.
function approveFirstEntry( names ) {
	const blocks = names.map( ( name ) => ( { name } ) );
	const stores = {
		'core/preferences': { get: () => ( { 'post:7': true } ), set() {} },
		'core/notices': { createNotice() {}, removeNotice() {} },
		core: { getTaxonomies: () => [] },
		'core/editor': {
			getCurrentPostType: () => 'post',
			getCurrentPostId: () => 7,
			getCurrentPostAttribute: ( key ) =>
				key === 'status' ? 'publish' : 'Before the edit',
			getEditedPostAttribute: () => 'After the edit',
			getEditedPostContent: () => JSON.stringify( blocks ),
			isEditedPostDirty: () => true,
		},
		'core/block-editor': {
			getBlocks: () => blocks,
			getBlockCount: () => blocks.length,
			getBlocksByName: ( name ) =>
				blocks.filter( ( block ) => block.name === name ),
			insertBlock: ( block, index ) => blocks.splice( index, 0, block ),
		},
	};
	const select = ( name ) => stores[ name ];

	// Enough of React's hooks to render one component until it settles.
	const slots = [];
	let cursor, effects, changed;
	const useMemo = ( create, deps ) => {
		const old = slots[ cursor ];
		if ( ! old || deps.some( ( dep, i ) => dep !== old.deps[ i ] ) ) {
			slots[ cursor ] = { deps, value: create() };
		}
		return slots[ cursor++ ].value;
	};
	const useState = ( initial ) => {
		const slot = ( slots[ cursor++ ] ??= { value: initial } );
		return [
			slot.value,
			( value ) => {
				changed ||= value !== slot.value;
				slot.value = value;
			},
		];
	};
	const useEffect = ( effect, deps ) =>
		useMemo( () => effects.push( effect ), deps );
	const render = ( { type, props } ) => {
		let tree;
		do {
			cursor = 0;
			effects = [];
			changed = false;
			tree = type( props );
			effects.forEach( ( effect ) => effect() );
		} while ( changed );
		return tree;
	};
	const find = ( node, type ) =>
		node?.type === type
			? node
			: [ node?.props?.children ]
					.flat( Infinity )
					.reduce(
						( found, child ) =>
							found || ( child && find( child, type ) ),
						undefined
					);

	let Workflow;
	const jsx = ( type, props ) => ( { type, props } );
	vm.runInNewContext(
		readFileSync( join( __dirname, '../../build/index.js' ), 'utf8' ),
		{
			window: {
				location: { pathname: '/wp-admin/post.php' },
				ReactJSXRuntime: { jsx, jsxs: jsx, Fragment: 'Fragment' },
				wp: {
					a11y: {},
					blockEditor: {},
					blocks: {
						registerBlockType() {},
						createBlock: ( name, attributes ) => ( {
							name,
							attributes,
						} ),
					},
					components: {
						Button: 'Button',
						SelectControl: 'SelectControl',
						TextareaControl: 'TextareaControl',
						ToggleControl: 'ToggleControl',
					},
					data: {
						select,
						useDispatch: select,
						useSelect: ( callback ) => callback( select ),
					},
					date: { dateI18n: () => '2026-03-10' },
					editor: { PluginDocumentSettingPanel: 'Panel' },
					element: { useState, useEffect, useMemo },
					escapeHtml: { escapeHTML: ( text ) => text },
					i18n: { __: ( text ) => text, sprintf: ( text ) => text },
					plugins: {
						registerPlugin: ( name, settings ) => {
							Workflow = settings.render;
						},
					},
				},
			},
			document: {
				createElement: () => ( {
					set innerHTML( html ) {
						this.content = {
							textContent: html,
							querySelectorAll: () => [],
						};
					},
				} ),
			},
			setTimeout: ( callback ) => callback(),
			clearTimeout() {},
		}
	);

	const panel = Workflow();
	find( render( panel ), 'TextareaControl' ).props.onChange( 'New figures.' );
	find( render( panel ), 'Button' ).props.onClick();
	return blocks.map( ( { name } ) => name );
}

test( 'tracking requires opt-in, keeps taxonomies separate and respects post overrides', async () => {
	const { tracksPost } = await import( '../../src/workflow.js' );
	const terms = [ 'series:1175', 'category:42' ];
	const rules = { 'series:1175': true, 'post:9': false, 'post:3': true };
	assert.equal( tracksPost( {}, 1, terms ), false );
	assert.equal( tracksPost( rules, 1, terms ), true );
	assert.equal( tracksPost( rules, 9, terms ), false );
	assert.equal( tracksPost( rules, 3, [] ), true );
	assert.equal( tracksPost( rules, 2, [ 'category:1175' ] ), false );
} );

test( 'the first approved entry goes directly before Footnotes, or last without them', () => {
	const changelog = 'article-changelog-block/ledger';
	assert.deepEqual(
		approveFirstEntry( [
			'core/paragraph',
			'core/heading',
			'core/footnotes',
			'core/buttons',
		] ),
		[
			'core/paragraph',
			'core/heading',
			changelog,
			'core/footnotes',
			'core/buttons',
		]
	);
	assert.deepEqual(
		approveFirstEntry( [ 'core/paragraph', 'core/heading' ] ),
		[ 'core/paragraph', 'core/heading', changelog ]
	);
} );
