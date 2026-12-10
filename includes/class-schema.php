<?php
/**
 * Opt-in Schema.org CorrectionComment JSON-LD emitter.
 *
 * @package ArticleChangelogBlock
 */

declare(strict_types=1);

namespace ArticleChangelogBlock;

use WP_Post;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Emits Schema.org CorrectionComment structured data for opted-in ledger blocks.
 */
final class Schema {

	private const ALLOWED_KINDS = [ 'correction', 'update', 'clarification', 'addition' ];

	/**
	 * Post IDs already enriched via Yoast SEO schema output.
	 *
	 * @var array<int, bool>
	 */
	private static array $handled_post_ids = [];

	/**
	 * Registers frontend schema hooks.
	 */
	public static function register(): void {
		add_filter( 'wpseo_schema_article', [ self::class, 'filter_yoast_article' ], 20, 2 );
		add_action( 'wp_footer', [ self::class, 'render_footer_jsonld' ], 20 );
	}

	/**
	 * Resets per-request deduplication state.
	 */
	public static function reset(): void {
		self::$handled_post_ids = [];
	}

	/**
	 * Checks whether the current request and post are eligible for JSON-LD output.
	 *
	 * @param int $post_id Target post ID.
	 */
	public static function is_eligible_context( int $post_id ): bool {
		if ( $post_id <= 0 ) {
			return false;
		}

		if (
			is_admin() ||
			is_feed() ||
			is_embed() ||
			wp_doing_ajax() ||
			wp_doing_cron() ||
			( defined( 'REST_REQUEST' ) && REST_REQUEST )
		) {
			return false;
		}

		if ( ! is_singular() || post_password_required( $post_id ) ) {
			return false;
		}

		return true;
	}

	/**
	 * Appends CorrectionComment items into Yoast SEO Article schema when active.
	 *
	 * @param array<string, mixed> $data    Yoast Article schema node.
	 * @param mixed                $context Optional Yoast schema context.
	 * @return array<string, mixed>
	 */
	public static function filter_yoast_article( array $data, mixed $context = null ): array {
		$post_id = ( is_object( $context ) && isset( $context->post->ID ) )
			? (int) $context->post->ID
			: (int) get_queried_object_id();

		if ( ! self::is_eligible_context( $post_id ) ) {
			return $data;
		}

		$comments = self::get_corrections_for_post( $post_id );
		if ( [] === $comments ) {
			return $data;
		}

		self::$handled_post_ids[ $post_id ] = true;
		$existing                           = ( isset( $data['correction'] ) && is_array( $data['correction'] ) )
			? $data['correction']
			: [];
		$data['correction']                 = array_merge( $existing, $comments );

		return $data;
	}

	/**
	 * Emits standalone Article CorrectionComment JSON-LD in wp_footer when Yoast did not handle it.
	 */
	public static function render_footer_jsonld(): void {
		$post_id = (int) get_queried_object_id();
		if ( $post_id <= 0 ) {
			$post_id = (int) get_the_ID();
		}

		if ( ! self::is_eligible_context( $post_id ) || ! empty( self::$handled_post_ids[ $post_id ] ) ) {
			return;
		}

		$comments = self::get_corrections_for_post( $post_id );
		if ( [] === $comments ) {
			return;
		}

		$payload = [
			'@context'   => 'https://schema.org',
			'@type'      => 'Article',
			'correction' => $comments,
		];

		$permalink = get_permalink( $post_id );
		if ( is_string( $permalink ) && '' !== $permalink ) {
			$payload['@id'] = $permalink;
			$payload['url'] = $permalink;
		}

		$flags = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES;

		echo '<script type="application/ld+json" class="acl-schema">' . wp_json_encode( $payload, $flags ) . "</script>\n";
	}

	/**
	 * Extracts CorrectionComment objects for all opted-in ledger blocks in a post.
	 *
	 * @param int $post_id Post ID.
	 * @return array<int, array<string, string>>
	 */
	public static function get_corrections_for_post( int $post_id ): array {
		$post = get_post( $post_id );
		if ( ! $post instanceof WP_Post || '' === $post->post_content ) {
			return [];
		}

		$ledger_blocks = self::extract_ledger_blocks( parse_blocks( $post->post_content ) );
		if ( [] === $ledger_blocks ) {
			return [];
		}

		$permalink = get_permalink( $post_id );
		$base_url  = is_string( $permalink ) ? $permalink : '';
		$comments  = [];

		foreach ( $ledger_blocks as $block ) {
			$attrs = is_array( $block['attrs'] ?? null ) ? $block['attrs'] : [];
			if ( true !== ( $attrs['emitSchema'] ?? false ) ) {
				continue;
			}

			$entries = is_array( $attrs['entries'] ?? null ) ? $attrs['entries'] : [];
			$order   = ( 'oldest' === ( $attrs['displayOrder'] ?? 'newest' ) ) ? 'oldest' : 'newest';
			$items   = [];

			foreach ( $entries as $index => $entry ) {
				if ( ! is_array( $entry ) ) {
					continue;
				}

				$iso_date = is_string( $entry['isoDate'] ?? null ) ? trim( $entry['isoDate'] ) : '';
				$kind     = is_string( $entry['kind'] ?? null ) ? $entry['kind'] : '';
				if ( ! self::is_valid_iso_date( $iso_date ) || ! in_array( $kind, self::ALLOWED_KINDS, true ) ) {
					continue;
				}

				$raw_summary = is_string( $entry['summary'] ?? null ) ? $entry['summary'] : '';
				$decoded     = html_entity_decode( wp_strip_all_tags( $raw_summary ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
				$text        = trim( (string) preg_replace( '/[\s\x{00A0}]+/u', ' ', $decoded ) );
				if ( '' === $text ) {
					continue;
				}

				$item = [
					'@type'         => 'CorrectionComment',
					'datePublished' => $iso_date,
					'text'          => $text,
				];

				$anchor = self::sanitize_anchor_id( is_string( $entry['sectionAnchor'] ?? null ) ? $entry['sectionAnchor'] : '' );
				if ( '' !== $anchor && '' !== $base_url ) {
					$item['url'] = $base_url . '#' . $anchor;
				}

				$items[] = [
					'index' => $index,
					'item'  => $item,
				];
			}

			usort(
				$items,
				static function ( array $a, array $b ) use ( $order ): int {
					$cmp = strcmp( $a['item']['datePublished'], $b['item']['datePublished'] );
					if ( 0 !== $cmp ) {
						return ( 'oldest' === $order ) ? $cmp : -$cmp;
					}
					return $a['index'] <=> $b['index'];
				}
			);

			foreach ( $items as $row ) {
				$comments[] = $row['item'];
			}
		}

		return $comments;
	}

	/**
	 * Recursively collects article-changelog-block/ledger blocks from parsed block trees.
	 *
	 * @param array<int, array<string, mixed>> $blocks Parsed blocks.
	 * @return array<int, array<string, mixed>>
	 */
	private static function extract_ledger_blocks( array $blocks ): array {
		$found = [];

		foreach ( $blocks as $block ) {
			if ( ! is_array( $block ) ) {
				continue;
			}
			if ( 'article-changelog-block/ledger' === ( $block['blockName'] ?? '' ) ) {
				$found[] = $block;
			}
			if ( ! empty( $block['innerBlocks'] ) && is_array( $block['innerBlocks'] ) ) {
				foreach ( self::extract_ledger_blocks( $block['innerBlocks'] ) as $nested ) {
					$found[] = $nested;
				}
			}
		}

		return $found;
	}

	/**
	 * Validates YYYY-MM-DD against the Gregorian calendar.
	 *
	 * @param string $iso_date Candidate date string.
	 */
	private static function is_valid_iso_date( string $iso_date ): bool {
		if ( 1 !== preg_match( '/^(\d{4})-(\d{2})-(\d{2})$/', $iso_date, $matches ) ) {
			return false;
		}

		$year = (int) $matches[1];
		return $year >= 1 && checkdate( (int) $matches[2], (int) $matches[3], $year );
	}

	/**
	 * Sanitizes an optional same-page fragment identifier.
	 *
	 * @param string $raw Raw section anchor string.
	 */
	private static function sanitize_anchor_id( string $raw ): string {
		$candidate = trim( ltrim( trim( $raw ), '#' ) );
		if ( '' === $candidate ) {
			return '';
		}

		if (
			1 === preg_match( '/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i', $candidate ) ||
			1 === preg_match( '/[:\/\\\\?<>()\'"`]/', $candidate )
		) {
			return '';
		}

		return (string) preg_replace( '/[^A-Za-z0-9_-]/', '', $candidate );
	}
}
