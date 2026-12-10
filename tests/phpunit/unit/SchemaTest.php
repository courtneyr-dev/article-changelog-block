<?php
/**
 * Unit tests for ArticleChangelogBlock\Schema.
 *
 * @package ArticleChangelogBlock\Tests
 */

declare(strict_types=1);

namespace ArticleChangelogBlock\Tests;

use ACL_Test_State;
use ArticleChangelogBlock\Schema;
use PHPUnit\Framework\TestCase;
use WP_Post;

final class SchemaTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		ACL_Test_State::reset();
		Schema::reset();
	}

	public function test_is_eligible_context_blocks_feeds_admin_embeds_ajax_cron_non_singular_and_locked_posts(): void {
		$this->assertTrue( Schema::is_eligible_context( 10 ) );
		$this->assertFalse( Schema::is_eligible_context( 0 ) );

		$flags = [ 'is_admin', 'is_feed', 'is_embed', 'wp_doing_ajax', 'wp_doing_cron' ];
		foreach ( $flags as $flag ) {
			ACL_Test_State::reset();
			ACL_Test_State::$globals[ $flag ] = true;
			$this->assertFalse( Schema::is_eligible_context( 10 ), "Expected false when {$flag} is true" );
		}

		ACL_Test_State::reset();
		ACL_Test_State::$globals['is_singular'] = false;
		$this->assertFalse( Schema::is_eligible_context( 10 ) );

		ACL_Test_State::reset();
		ACL_Test_State::$globals['password_required_ids'] = [ 10 ];
		$this->assertFalse( Schema::is_eligible_context( 10 ) );
	}

	public function test_emit_schema_defaults_to_off_and_extracts_nested_inner_blocks_when_enabled(): void {
		$attrs_off = wp_json_encode(
			[
				'emitSchema' => false,
				'entries'    => [
					[
						'isoDate' => '2026-03-01',
						'kind'    => 'correction',
						'summary' => 'Should not emit.',
					],
				],
			]
		);

		$attrs_on = wp_json_encode(
			[
				'emitSchema'   => true,
				'displayOrder' => 'oldest',
				'entries'      => [
					[
						'isoDate'       => '2026-03-20',
						'kind'          => 'update',
						'summary'       => 'Second chronologically.',
						'sectionAnchor' => '#methods',
					],
					[
						'isoDate'       => '2026-03-05',
						'kind'          => 'correction',
						'summary'       => 'First <strong>chronologically</strong>.',
						'sectionAnchor' => 'javascript:alert(1)',
					],
				],
			]
		);

		$content = '<!-- wp:article-changelog-block/ledger ' . $attrs_off . ' /-->'
			. '<!-- wp:group --><div class="wp-block-group">'
			. '<!-- wp:columns --><div class="wp-block-columns">'
			. '<!-- wp:article-changelog-block/ledger ' . $attrs_on . ' --><section></section><!-- /wp:article-changelog-block/ledger -->'
			. '</div><!-- /wp:columns -->'
			. '</div><!-- /wp:group -->';

		ACL_Test_State::$posts[42]      = new WP_Post( 42, $content );
		ACL_Test_State::$permalinks[42] = 'https://example.org/deep-dive/';

		$comments = Schema::get_corrections_for_post( 42 );

		$this->assertCount( 2, $comments );
		$this->assertSame( '2026-03-05', $comments[0]['datePublished'] );
		$this->assertSame( 'First chronologically.', $comments[0]['text'] );
		$this->assertArrayNotHasKey( 'url', $comments[0] );

		$this->assertSame( '2026-03-20', $comments[1]['datePublished'] );
		$this->assertSame( 'Second chronologically.', $comments[1]['text'] );
		$this->assertSame( 'https://example.org/deep-dive/#methods', $comments[1]['url'] );
	}

	public function test_invalid_dates_and_kinds_and_blank_summaries_are_filtered_out(): void {
		$attrs = wp_json_encode(
			[
				'emitSchema' => true,
				'entries'    => [
					[
						'isoDate' => '2026-02-30',
						'kind'    => 'correction',
						'summary' => 'Impossible leap/month day.',
					],
					[
						'isoDate' => '2026-03-10',
						'kind'    => 'arbitrary',
						'summary' => 'Invalid kind must be dropped.',
					],
					[
						'isoDate' => '2026-03-10',
						'kind'    => 'clarification',
						'summary' => '<p>&nbsp;  </p>',
					],
					[
						'isoDate' => '2024-02-29',
						'kind'    => 'addition',
						'summary' => 'Valid leap day entry.',
					],
				],
			]
		);

		ACL_Test_State::$posts[5] = new WP_Post(
			5,
			'<!-- wp:article-changelog-block/ledger ' . $attrs . ' /-->'
		);

		$comments = Schema::get_corrections_for_post( 5 );
		$this->assertCount( 1, $comments );
		$this->assertSame( '2024-02-29', $comments[0]['datePublished'] );
		$this->assertSame( 'Valid leap day entry.', $comments[0]['text'] );
	}

	public function test_yoast_schema_filter_deduplicates_footer_jsonld_output(): void {
		$attrs = wp_json_encode(
			[
				'emitSchema' => true,
				'entries'    => [
					[
						'isoDate' => '2026-03-14',
						'kind'    => 'correction',
						'summary' => 'Yoast dedupe entry.',
					],
				],
			]
		);

		ACL_Test_State::$globals['queried_object_id'] = 7;
		ACL_Test_State::$posts[7]                     = new WP_Post(
			7,
			'<!-- wp:article-changelog-block/ledger ' . $attrs . ' /-->'
		);

		$yoast_data = Schema::filter_yoast_article(
			[ '@type' => 'Article' ],
			(object) [ 'post' => ACL_Test_State::$posts[7] ]
		);

		$this->assertArrayHasKey( 'correction', $yoast_data );
		$this->assertCount( 1, $yoast_data['correction'] );
		$this->assertSame( 'CorrectionComment', $yoast_data['correction'][0]['@type'] );

		ob_start();
		Schema::render_footer_jsonld();
		$footer_output = (string) ob_get_clean();

		$this->assertSame( '', $footer_output );
	}

	public function test_footer_jsonld_escapes_script_breakout_sequences(): void {
		$attrs = wp_json_encode(
			[
				'emitSchema' => true,
				'entries'    => [
					[
						'isoDate' => '2026-03-14',
						'kind'    => 'correction',
						'summary' => 'Escaped &lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; &amp; "quoted".',
					],
				],
			]
		);

		ACL_Test_State::$globals['queried_object_id'] = 9;
		ACL_Test_State::$posts[9]                     = new WP_Post(
			9,
			'<!-- wp:article-changelog-block/ledger ' . $attrs . ' /-->'
		);
		ACL_Test_State::$permalinks[9] = 'https://example.org/xss-test/';

		ob_start();
		Schema::render_footer_jsonld();
		$footer_output = (string) ob_get_clean();

		$this->assertStringContainsString( '<script type="application/ld+json" class="acl-schema">', $footer_output );
		$this->assertStringNotContainsString( '</script><script>', $footer_output );
		$this->assertStringContainsString( '\u003C/script\u003E', $footer_output );

		$matches = [];
		preg_match( '/<script[^>]*>(.*?)<\/script>/s', $footer_output, $matches );
		$decoded = json_decode( $matches[1] ?? '', true );

		$this->assertIsArray( $decoded );
		$this->assertSame( 'https://schema.org', $decoded['@context'] );
		$this->assertSame( 'Article', $decoded['@type'] );
		$this->assertSame( 'Escaped </script><script>alert(1)</script> & "quoted".', $decoded['correction'][0]['text'] );
	}
}
