<?php
/**
 * Deterministic WordPress.org Block Directory and security guard tests.
 *
 * @package ArticleChangelogBlock\Tests
 */

declare(strict_types=1);

namespace ArticleChangelogBlock\Tests;

use PHPUnit\Framework\TestCase;

final class WporgReviewGuardsTest extends TestCase {

	/**
	 * @return string[]
	 */
	private function get_shipped_php_files(): array {
		$root  = dirname( __DIR__, 3 );
		$files = [ $root . '/trail-edits-article-changelog.php' ];
		foreach ( glob( $root . '/includes/*.php' ) ?: [] as $file ) {
			$files[] = $file;
		}
		return $files;
	}

	private function extract_header( string $text, string $field ): string {
		$quoted = preg_quote( $field, '/' );
		if ( 1 === preg_match( '/^\s*(?:\*\s*)?' . $quoted . ':\s*(.+)$/im', $text, $match ) ) {
			return trim( $match[1] );
		}
		return '';
	}

	public function test_every_shipped_php_file_has_abspath_guard(): void {
		foreach ( $this->get_shipped_php_files() as $file ) {
			$src = file_get_contents( $file );
			$this->assertIsString( $src );
			$this->assertMatchesRegularExpression(
				"/defined\(\s*'ABSPATH'\s*\)/",
				$src,
				"Missing ABSPATH guard in {$file}"
			);
		}
	}

	public function test_shipped_php_size_stays_under_ten_kilobytes(): void {
		$total = 0;
		foreach ( $this->get_shipped_php_files() as $file ) {
			$size = filesize( $file );
			$this->assertIsInt( $size );
			$total += $size;
		}
		foreach ( glob( dirname( __DIR__, 3 ) . '/build/*.asset.php' ) ?: [] as $asset_file ) {
			$size = filesize( $asset_file );
			$this->assertIsInt( $size );
			$total += $size;
		}

		$this->assertLessThan( 10240, $total, "Shipped PHP size {$total} must stay under 10240 bytes." );
	}

	public function test_shipped_php_has_no_forbidden_calls_or_security_suppressions(): void {
		$forbidden_patterns = [
			'/\beval\s*\(/i'                                     => 'eval()',
			'/\bcreate_function\s*\(/i'                          => 'create_function()',
			'/\bextract\s*\(/i'                                  => 'extract()',
			'/\bwp_localize_script\s*\(/i'                       => 'wp_localize_script()',
			'/\bwp_add_inline_script\s*\(/i'                     => 'wp_add_inline_script()',
			'/\badd_shortcode\s*\(/i'                            => 'add_shortcode()',
			'/\bheader\s*\(/i'                                   => 'header()',
			'/\bwp_redirect\s*\(/i'                              => 'wp_redirect()',
			'/\bwp_safe_redirect\s*\(/i'                         => 'wp_safe_redirect()',
			'/\badd_menu_page\s*\(/i'                            => 'add_menu_page()',
			'/\badd_submenu_page\s*\(/i'                         => 'add_submenu_page()',
			'/\badd_options_page\s*\(/i'                         => 'add_options_page()',
			'/\badd_management_page\s*\(/i'                      => 'add_management_page()',
			'/\bregister_setting\s*\(/i'                         => 'register_setting()',
			'/phpcs:(?:ignore|disable).*EscapeOutput/'           => 'EscapeOutput suppression',
			'/phpcs:(?:ignore|disable).*NonceVerification/'      => 'NonceVerification suppression',
			'/phpcs:(?:ignore|disable).*ValidatedSanitizedInput/' => 'ValidatedSanitizedInput suppression',
			'/phpcs:(?:ignore|disable).*PreparedSQL/'            => 'PreparedSQL suppression',
		];

		foreach ( $this->get_shipped_php_files() as $file ) {
			$src = file_get_contents( $file );
			$this->assertIsString( $src );

			foreach ( $forbidden_patterns as $regex => $label ) {
				$this->assertDoesNotMatchRegularExpression(
					$regex,
					$src,
					"Forbidden {$label} found in {$file}"
				);
			}
		}
	}

	public function test_no_raw_superglobal_reads_exist_in_shipped_php(): void {
		foreach ( $this->get_shipped_php_files() as $file ) {
			$src    = file_get_contents( $file );
			$tokens = token_get_all( (string) $src );
			foreach ( $tokens as $token ) {
				if ( is_array( $token ) && T_VARIABLE === $token[0] ) {
					$this->assertNotContains(
						$token[1],
						[ '$_GET', '$_POST', '$_REQUEST', '$_COOKIE', '$_SERVER', '$_FILES' ],
						"Unexpected superglobal {$token[1]} in {$file}"
					);
				}
			}
		}
	}

	public function test_compiled_assets_and_block_json_match_source(): void {
		$root     = dirname( __DIR__, 3 );
		$expected = [
			'build/block.json',
			'build/index.js',
			'build/index.css',
			'build/index-rtl.css',
			'build/index.asset.php',
			'build/style-index.css',
			'build/style-index-rtl.css',
			'build/view.js',
			'build/view.asset.php',
		];

		foreach ( $expected as $relative ) {
			$this->assertFileExists( $root . '/' . $relative );
		}

		$this->assertSame(
			json_decode( (string) file_get_contents( $root . '/src/block.json' ), true ),
			json_decode( (string) file_get_contents( $root . '/build/block.json' ), true )
		);
	}

	public function test_readme_declares_block_tag_source_code_and_matching_headers(): void {
		$root     = dirname( __DIR__, 3 );
		$readme   = (string) file_get_contents( $root . '/readme.txt' );
		$main_php = (string) file_get_contents( $root . '/trail-edits-article-changelog.php' );

		$this->assertMatchesRegularExpression( '/^Tags:.*\bblock\b/im', $readme );
		$this->assertMatchesRegularExpression( '/^== Source [Cc]ode ==$/m', $readme );
		$this->assertStringContainsString( 'https://github.com/courtneyr-dev/article-changelog-block', $readme );
		$this->assertStringContainsString( "    git checkout 8fa5d584e3a5a20e5d2daced9fbf8465ed88fe75\n    npm ci && npm run build", $readme );

		$this->assertSame( $this->extract_header( $main_php, 'Version' ), $this->extract_header( $readme, 'Stable tag' ) );
		$this->assertSame( $this->extract_header( $main_php, 'Requires at least' ), $this->extract_header( $readme, 'Requires at least' ) );
		$this->assertSame( '', $this->extract_header( $main_php, 'Tested up to' ) );
		$this->assertNotSame( '', $this->extract_header( $readme, 'Tested up to' ) );
		$this->assertSame( $this->extract_header( $main_php, 'Requires PHP' ), $this->extract_header( $readme, 'Requires PHP' ) );
	}

	public function test_blueprint_sets_target_folder_and_seed_uses_slashed_attributes(): void {
		$root      = dirname( __DIR__, 3 );
		$raw       = (string) file_get_contents( $root . '/blueprint.json' );
		$blueprint = json_decode( $raw, true );

		$this->assertIsArray( $blueprint );
		$steps         = $blueprint['steps'] ?? [];
		$install_step  = $steps[0] ?? [];
		$target_folder = $install_step['options']['targetFolderName'] ?? null;

		$this->assertSame( 'trail-edits-article-changelog', $target_folder );

		$seed_php = (string) file_get_contents( $root . '/examples/seed-demo.php' );
		$this->assertStringContainsString( 'serialize_block_attributes', $seed_php );
		$this->assertStringContainsString( 'wp_slash', $seed_php );
	}
}
