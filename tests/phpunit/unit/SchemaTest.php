<?php
/**
 * Unit tests for TrailEdits\Schema.
 *
 * @package ArticleChangelogBlock\Tests
 */

declare(strict_types=1);

namespace ArticleChangelogBlock\Tests;

use ACLB_Test_State;
use TrailEdits\Schema;
use PHPUnit\Framework\TestCase;
use WP_Post;

final class SchemaTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		ACLB_Test_State::reset();
		Schema::reset();
	}

	public function test_is_eligible_context_blocks_feeds_admin_embeds_ajax_cron_non_singular_and_locked_posts(): void {
		$this->assertTrue( Schema::is_eligible_context( 10 ) );
		$this->assertFalse( Schema::is_eligible_context( 0 ) );

		$flags = [ 'is_admin', 'is_feed', 'is_embed', 'wp_doing_ajax', 'wp_doing_cron' ];
		foreach ( $flags as $flag ) {
			ACLB_Test_State::reset();
			ACLB_Test_State::$globals[ $flag ] = true;
			$this->assertFalse( Schema::is_eligible_context( 10 ), "Expected false when {$flag} is true" );
		}

		ACLB_Test_State::reset();
		ACLB_Test_State::$globals['is_singular'] = false;
		$this->assertFalse( Schema::is_eligible_context( 10 ) );

		ACLB_Test_State::reset();
		ACLB_Test_State::$globals['password_required_ids'] = [ 10 ];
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
						'kind'          => 'correction',
						'summary'       => 'Second chronologically.<br>Second sentence.',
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

		ACLB_Test_State::$posts[42]      = new WP_Post( 42, $content );
		ACLB_Test_State::$permalinks[42] = 'https://example.org/deep-dive/';

		$comments = Schema::get_corrections_for_post( 42 );

		$this->assertCount( 2, $comments );
		$this->assertSame( '2026-03-05', $comments[0]['datePublished'] );
		$this->assertSame( 'First chronologically.', $comments[0]['text'] );
		$this->assertArrayNotHasKey( 'url', $comments[0] );

		$this->assertSame( '2026-03-20', $comments[1]['datePublished'] );
		$this->assertSame( 'Second chronologically. Second sentence.', $comments[1]['text'] );
		$this->assertSame( 'https://example.org/deep-dive/#methods', $comments[1]['url'] );
	}

	public function test_invalid_dates_and_kinds_and_blank_summaries_are_filtered_out(): void {
		$attrs = wp_json_encode(
			[
				'emitSchema' => true,
				'entries'    => [
					[
						'isoDate' => '2026-03-12',
						'kind'    => 'addition',
						'summary' => 'Added a map.',
					],
					[
						'isoDate' => '2026-03-12',
						'kind'    => 'clarification',
						'summary' => 'Added a map.',
					],
					[
						'isoDate' => '2026-03-12',
						'kind'    => 'update',
						'summary' => 'Added a map.',
					],
					[
						'isoDate' => '2026-03-12',
						'kind'    => '',
						'summary' => 'Added a map.',
					],
					[
						'isoDate' => '2026-03-12',
						'summary' => 'Added a map.',
					],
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
						'kind'    => 'correction',
						'summary' => '<p>&nbsp;  </p>',
					],
					[
						'isoDate' => '2024-02-29',
						'kind'    => 'correction',
						'summary' => 'Valid leap day correction.',
					],
				],
			]
		);

		ACLB_Test_State::$posts[5] = new WP_Post(
			5,
			'<!-- wp:article-changelog-block/ledger ' . $attrs . ' /-->'
		);

		$comments = Schema::get_corrections_for_post( 5 );
		$this->assertCount( 1, $comments );
		$this->assertSame( '2024-02-29', $comments[0]['datePublished'] );
		$this->assertSame( 'Valid leap day correction.', $comments[0]['text'] );
	}

	public function test_yoast_schema_filter_normalizes_associative_correction_and_deduplicates_repeat_calls(): void {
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

		ACLB_Test_State::$globals['queried_object_id'] = 7;
		ACLB_Test_State::$posts[7]                     = new WP_Post(
			7,
			'<!-- wp:article-changelog-block/ledger ' . $attrs . ' /-->'
		);

		$context    = (object) [ 'post' => ACLB_Test_State::$posts[7] ];
		$yoast_data = Schema::filter_yoast_article(
			[
				'@type'      => 'Article',
				'correction' => [
					'@type' => 'CorrectionComment',
					'text'  => 'Pre-existing single associative item.',
				],
			],
			$context
		);

		$this->assertTrue( array_is_list( $yoast_data['correction'] ) );
		$this->assertCount( 2, $yoast_data['correction'] );
		$this->assertSame( 'Pre-existing single associative item.', $yoast_data['correction'][0]['text'] );
		$this->assertSame( 'Yoast dedupe entry.', $yoast_data['correction'][1]['text'] );

		// Second filter call on same post must not duplicate CorrectionComment items.
		$second_pass = Schema::filter_yoast_article( $yoast_data, $context );
		$this->assertCount( 2, $second_pass['correction'] );

		// Footer output must remain suppressed after Yoast handled the post.
		ob_start();
		Schema::render_footer_jsonld();
		$footer_output = (string) ob_get_clean();
		$this->assertSame( '', $footer_output );
	}

	public function test_secondary_query_post_mismatch_is_rejected_and_footer_requires_queried_id(): void {
		$attrs = wp_json_encode(
			[
				'emitSchema' => true,
				'entries'    => [
					[
						'isoDate' => '2026-03-14',
						'kind'    => 'correction',
						'summary' => 'Primary entry.',
					],
				],
			]
		);

		ACLB_Test_State::$globals['queried_object_id'] = 10;
		ACLB_Test_State::$posts[20]                    = new WP_Post(
			20,
			'<!-- wp:article-changelog-block/ledger ' . $attrs . ' /-->'
		);

		$result = Schema::filter_yoast_article(
			[ '@type' => 'Article' ],
			(object) [ 'post' => ACLB_Test_State::$posts[20] ]
		);
		$this->assertArrayNotHasKey( 'correction', $result );

		// Unset queried_object_id (0) emits nothing rather than leaking another query's post ID.
		ACLB_Test_State::$globals['queried_object_id'] = 0;
		ob_start();
		Schema::render_footer_jsonld();
		$this->assertSame( '', (string) ob_get_clean() );
	}

	public function test_footer_jsonld_escapes_script_breakout_and_handles_invalid_utf8_cleanly(): void {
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

		ACLB_Test_State::$globals['queried_object_id'] = 9;
		ACLB_Test_State::$posts[9]                     = new WP_Post(
			9,
			'<!-- wp:article-changelog-block/ledger ' . $attrs . ' /-->'
		);
		ACLB_Test_State::$permalinks[9] = 'https://example.org/xss-test/';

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

		// Malformed UTF-8 causing wp_json_encode() to return false must emit nothing.
		ACLB_Test_State::$posts[9]->post_content = '<!-- wp:article-changelog-block/ledger {"emitSchema":true,"entries":[{"isoDate":"2026-03-14","kind":"correction","summary":"Valid"}]} /-->';
		ACLB_Test_State::$permalinks[9]          = "https://example.org/\xB1\x31/";
		ob_start();
		Schema::render_footer_jsonld();
		$this->assertSame( '', (string) ob_get_clean() );
	}

	public function test_deduplicate_heading_ids_rewrites_colliding_empty_or_synced_pattern_sections(): void {
		$block_one = '<section class="wp-block-article-changelog-block-ledger" aria-labelledby="acl-heading"><h2 id="acl-heading" class="acl-heading">First</h2></section>';
		$block_two = '<section class="wp-block-article-changelog-block-ledger" aria-labelledby="acl-heading"><h2 id="acl-heading" class="acl-heading">Second</h2></section>';
		$block_three = '<section class="wp-block-article-changelog-block-ledger" aria-labelledby="acl-heading"><h3 id="acl-heading" class="acl-heading">Third</h3></section>';

		$out_one   = Schema::deduplicate_heading_ids( $block_one );
		$out_two   = Schema::deduplicate_heading_ids( $block_two );
		$out_three = Schema::deduplicate_heading_ids( $block_three );

		$this->assertSame( $block_one, $out_one );
		$this->assertStringContainsString( 'aria-labelledby="acl-heading-2"', $out_two );
		$this->assertStringContainsString( 'id="acl-heading-2"', $out_two );
		$this->assertStringContainsString( 'aria-labelledby="acl-heading-3"', $out_three );
		$this->assertStringContainsString( 'id="acl-heading-3"', $out_three );
	}
}
