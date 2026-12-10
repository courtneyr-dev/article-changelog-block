<?php
/**
 * E2E test-only MU helper allowing per-request RTL, dark-mode, and theme-cascade switches.
 * Never shipped in the distributable plugin.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( isset( $_GET['aclb_test_rtl'] ) && '1' === $_GET['aclb_test_rtl'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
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

if ( isset( $_GET['aclb_test_dark'] ) && '1' === $_GET['aclb_test_dark'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	add_action(
		'wp_head',
		static function (): void {
			echo '<style id="aclb-test-dark-mode">html { color-scheme: dark; } html, body, .wp-site-blocks { background: #141619 !important; color: #f0f3f6 !important; } a { color: #8ab4f8 !important; }</style>';
		},
		99
	);
}

if ( isset( $_GET['aclb_test_cascade'] ) && '1' === $_GET['aclb_test_cascade'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	add_action(
		'wp_head',
		static function (): void {
			echo '<style id="aclb-test-theme-cascade">'
				. 'details { margin: 16px 0; border-radius: 8px; background: #fff; }'
				. 'summary:hover { color: #ffb703; }'
				. 'ol { max-width: 65ch; }'
				. 'a:focus-visible { box-shadow: 0 0 0 7px rgba(0, 0, 0, 0.35); }'
				. 'code { font-size: 0.9em; }'
				. '</style>';
		},
		99
	);
}
