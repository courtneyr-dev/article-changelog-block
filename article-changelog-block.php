<?php
/**
 * Plugin Name:       Article Changelog Block
 * Plugin URI:        https://github.com/courtneyr-dev/article-changelog-block
 * Description:       Standalone WordPress Block Directory plugin for dated article changelogs, corrections, and clarifications with accessible static HTML.
 * Version:           0.1.0
 * Requires at least: 6.7
 * Tested up to:      7.2
 * Requires PHP:      8.2
 * Author:            Courtney Robertson
 * Author URI:        https://courtneyr.dev
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       article-changelog-block
 *
 * @package ArticleChangelogBlock
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'ACL_VERSION', '0.1.0' );
define( 'ACL_PLUGIN_FILE', __FILE__ );
define( 'ACL_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );

require_once ACL_PLUGIN_DIR . 'includes/class-schema.php';

/**
 * Registers the Article Changelog block from compiled metadata.
 */
function acl_register_block(): void {
	$block_dir = ACL_PLUGIN_DIR . 'build';
	if ( ! file_exists( $block_dir . '/block.json' ) ) {
		return;
	}

	register_block_type( $block_dir );
}
add_action( 'init', 'acl_register_block' );

\ArticleChangelogBlock\Schema::register();
