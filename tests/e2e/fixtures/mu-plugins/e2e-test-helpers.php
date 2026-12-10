<?php
/**
 * E2E test-only MU helper allowing per-request RTL and dark-mode switches.
 * Never shipped in the distributable plugin.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( isset( $_GET['acl_test_rtl'] ) && '1' === $_GET['acl_test_rtl'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	add_filter(
		'language_attributes',
		static function (): string {
			return 'dir="rtl" lang="ar"';
		}
	);
	add_action(
		'init',
		static function (): void {
			global $wp_locale;
			if ( is_object( $wp_locale ) ) {
				$wp_locale->text_direction = 'rtl';
			}
		},
		1
	);
}

if ( isset( $_GET['acl_test_dark'] ) && '1' === $_GET['acl_test_dark'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	add_action(
		'wp_head',
		static function (): void {
			echo '<style id="acl-test-dark-mode">html { color-scheme: dark; } html, body, .wp-site-blocks { background: #141619 !important; color: #f0f3f6 !important; } a { color: #8ab4f8 !important; }</style>';
		},
		99
	);
}
