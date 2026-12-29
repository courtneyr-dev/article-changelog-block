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

		$checkout   = 'git checkout 61b6b0595fa66a4f360d0026afc9102f77ffb4a7';
		$site_guide = (string) file_get_contents( $root . '/docs/site/index.html' );
		$dev_guide  = (string) file_get_contents( $root . '/docs/src/content/docs/development.md' );
		$this->assertStringContainsString( "    {$checkout}\n    npm ci && npm run build", $readme );
		$this->assertStringContainsString( "<code>{$checkout}</code>", $site_guide );
		$this->assertStringContainsString( $checkout, $dev_guide );

		$this->assertSame( $this->extract_header( $main_php, 'Version' ), $this->extract_header( $readme, 'Stable tag' ) );
		$this->assertSame( $this->extract_header( $main_php, 'Requires at least' ), $this->extract_header( $readme, 'Requires at least' ) );
		$this->assertSame( '', $this->extract_header( $main_php, 'Tested up to' ) );
		$this->assertNotSame( '', $this->extract_header( $readme, 'Tested up to' ) );
		$this->assertSame( $this->extract_header( $main_php, 'Requires PHP' ), $this->extract_header( $readme, 'Requires PHP' ) );
	}

	public function test_readme_names_every_screenshot_reference(): void {
		$root   = dirname( __DIR__, 3 );
		$readme = (string) file_get_contents( $root . '/readme.txt' );

		$sections = [];
		preg_match_all( '/^==\s*([^=]+?)\s*==\s*$(.*?)(?=^==\s*[^=]+?\s*==\s*$|\z)/ms', $readme, $matches, PREG_SET_ORDER );
		foreach ( $matches as $match ) {
			$sections[ strtolower( trim( $match[1] ) ) ] = trim( $match[2] );
		}

		$this->assertArrayHasKey( 'screenshots', $sections );
		preg_match_all( '/^(\d+)\.\s+\S/m', $sections['screenshots'], $caption_matches );
		$screenshot_count = count( $caption_matches[1] );
		$this->assertGreaterThan( 0, $screenshot_count );

		$prose = implode(
			"\n",
			[
				$sections['description'] ?? '',
				$sections['installation'] ?? '',
				$sections['frequently asked questions'] ?? '',
			]
		);

		$this->assertDoesNotMatchRegularExpression(
			'/(?<!\S)\(\d{1,2}(?:,\s*\d{1,2})*\)/',
			$prose,
			'Readme prose must name screenshot references instead of using bare numbers like (1).'
		);

		preg_match_all( '/\(screenshots?\s+(\d+(?:\s+and\s+\d+)*)\)/i', $prose, $ref_matches );
		$referenced = [];
		foreach ( $ref_matches[1] as $group ) {
			foreach ( preg_split( '/\s+and\s+/i', $group ) ?: [] as $num ) {
				$referenced[] = (int) $num;
			}
		}

		$this->assertNotEmpty( $referenced, 'Readme prose should reference at least one numbered screenshot.' );
		foreach ( $referenced as $num ) {
			$this->assertGreaterThanOrEqual( 1, $num );
			$this->assertLessThanOrEqual( $screenshot_count, $num, "Referenced screenshot {$num} exceeds {$screenshot_count} captions." );
		}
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
