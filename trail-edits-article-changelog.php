<?php
/**
 * Plugin Name:       Trail Edits – Article Changelog
 * Plugin URI:        https://github.com/courtneyr-dev/article-changelog-block
 * Description:       Standalone WordPress Block Directory plugin for dated article changelogs, corrections, and clarifications with accessible static HTML.
 * Version:           0.1.0
 * Requires at least: 6.7
 * Requires PHP:      8.2
 * Author:            Courtney Robertson
 * Author URI:        https://courtneyr.dev
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       trail-edits-article-changelog
 *
 * @package TrailEdits
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Let the original plugin handle existing blocks when both copies are active.
 */
function trail_edits_load(): void {
	if ( function_exists( 'aclb_register_block' ) ) {
		return;
	}

	require_once __DIR__ . '/includes/class-schema.php';
	\TrailEdits\Schema::register();
	add_action( 'init', 'trail_edits_register_block' );
}
add_action( 'plugins_loaded', 'trail_edits_load' );

/**
 * Registers the Article Changelog block from compiled metadata.
 */
function trail_edits_register_block(): void {
	$block_dir = __DIR__ . '/build';
	if ( file_exists( $block_dir . '/block.json' ) ) {
		register_block_type( $block_dir );
	}
}
