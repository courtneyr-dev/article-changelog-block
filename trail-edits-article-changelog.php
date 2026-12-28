<?php
/**
 * Plugin Name: Trail Edits – Article Changelog
 * Plugin URI: https://github.com/courtneyr-dev/article-changelog-block
 * Description: Standalone WordPress Block Directory plugin for dated article changelogs, corrections, and clarifications with accessible static HTML.
 * Version: 0.2.0
 * Requires at least: 6.7
 * Requires PHP: 8.2
 * Author: Courtney Robertson
 * Author URI: https://courtneyr.dev
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: trail-edits-article-changelog
 *
 * @package TrailEdits
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Prefer the original if active.
 */
function trail_edits_load(): void {
	if ( function_exists( 'aclb_register_block' ) ) {
		return;
	}

	require_once __DIR__ . '/includes/class-schema.php';
	\TrailEdits\Schema::register();
	add_action( 'init', 'trail_edits_register_block' );

	// Mark our dates while WordPress 6.7 filters at priority 10.
	if ( isset( $GLOBALS['allowedposttags']['time'] ) ) {
		return;
	}
	$key  = uniqid( '-' );
	$ok   = fn( $t ) => ! isset( $t['time'] ) && true === ( $t['ins']['class'] ?? null ) && true === ( $t['ins']['datetime'] ?? null );
	$swap = fn( $tag, $pre, $to, $add ) => fn( $c ) => ! is_string( $c ) || ! $ok( wp_kses_allowed_html( 'post' ) ) ? $c : preg_replace_callback(
		'~<!-- wp:(article-changelog-block/ledger) (?:{[^<>]*} )?-->(?:(?!<!--).)*+<!-- /wp:\1 -->~s',
		fn( $m ) => preg_replace( "~<div class=\\\\\"acl-meta\\\\\"><\K$tag( class=\\\\\"dt-updated acl-date)$pre(\\\\\" datetime=\\\\\"\d{4}-\d\d-\d\d\\\\\">[^<>]*</)$tag>~", "$to$1$add$2$to>", $m[0] ) ?? $m[0],
		$c
	) ?? $c;
	add_filter( 'content_save_pre', $swap( 'time', '', 'ins', $key ), 9 );
	add_filter( 'content_save_pre', $swap( 'ins', $key, 'time', '' ), 11 );
}
add_action( 'plugins_loaded', 'trail_edits_load' );

/**
 * Register the block.
 */
function trail_edits_register_block(): void {
	$block_dir = __DIR__ . '/build';
	if ( file_exists( $block_dir . '/block.json' ) ) {
		register_block_type( $block_dir );
	}
}
