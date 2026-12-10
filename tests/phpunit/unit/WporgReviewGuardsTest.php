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
		$files = [ $root . '/article-changelog-block.php' ];
		foreach ( glob( $root . '/includes/*.php' ) ?: [] as $file ) {
			$files[] = $file;
		}
		return $files;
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
			'/\badd_menu_page\s*\(/i'                            => 'add_menu_page()',
			'/\badd_options_page\s*\(/i'                         => 'add_options_page()',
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

	public function test_all_compiled_assets_exist_on_disk(): void {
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
	}

	public function test_readme_declares_block_tag_and_source_code_section(): void {
		$root   = dirname( __DIR__, 3 );
		$readme = file_get_contents( $root . '/readme.txt' );

		$this->assertIsString( $readme );
		$this->assertMatchesRegularExpression( '/^Tags:.*\bblock\b/im', $readme );
		$this->assertMatchesRegularExpression( '/^== Source [Cc]ode ==$/m', $readme );
		$this->assertStringContainsString( 'https://github.com/courtneyr-dev/article-changelog-block', $readme );
		$this->assertStringContainsString( 'npm install && npm run build', $readme );
	}

	public function test_blueprint_sets_target_folder_name_matching_seed_path(): void {
		$root      = dirname( __DIR__, 3 );
		$raw       = file_get_contents( $root . '/blueprint.json' );
		$blueprint = json_decode( (string) $raw, true );

		$this->assertIsArray( $blueprint );
		$steps         = $blueprint['steps'] ?? [];
		$install_step  = $steps[0] ?? [];
		$target_folder = $install_step['options']['targetFolderName'] ?? null;

		$this->assertSame( 'article-changelog-block', $target_folder );
	}
}
