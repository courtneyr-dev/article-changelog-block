'use strict';
const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );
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
