<?php
/**
 * Schema.org CorrectionComment JSON-LD emitter and section ID deduplicator.
 *
 * @package ArticleChangelogBlock
 */

declare(strict_types=1);

namespace ArticleChangelogBlock;

use WP_HTML_Tag_Processor;
use WP_Post;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Handles opt-in CorrectionComment JSON-LD and unique heading IDs.
 */
final class Schema {

	private const KINDS = [ 'correction', 'update', 'clarification', 'addition' ];

	/**
	 * Handled post IDs.
	 *
	 * @var array<int, bool>
	 */
	private static array $handled = [];

	/**
	 * Seen heading IDs.
	 *
	 * @var array<string, bool>
	 */
	private static array $seen_ids = [];

	/**
	 * Registers hooks.
	 */
	public static function register(): void {
		add_filter( 'render_block_article-changelog-block/ledger', [ self::class, 'deduplicate_heading_ids' ] );
		add_filter( 'wpseo_schema_article', [ self::class, 'filter_yoast_article' ], 20, 2 );
		add_action( 'wp_footer', [ self::class, 'render_footer_jsonld' ], 20 );
	}

	/**
	 * Resets request state.
	 */
	public static function reset(): void {
		self::$handled  = [];
		self::$seen_ids = [];
	}

	/**
	 * Deduplicates section heading IDs per request.
	 *
	 * @param string $html Rendered block HTML.
	 */
	public static function deduplicate_heading_ids( string $html ): string {
		if ( '' === $html || ! class_exists( WP_HTML_Tag_Processor::class ) ) {
			return $html;
		}
		$tags = new WP_HTML_Tag_Processor( $html );
		if ( ! $tags->next_tag(
			[
				'tag_name'   => 'SECTION',
				'class_name' => 'wp-block-article-changelog-block-ledger',
			]
		) ) {
			return $html;
		}
		$id = $tags->get_attribute( 'aria-labelledby' );
		if ( ! is_string( $id ) || '' === $id ) {
			return $html;
		}
		if ( empty( self::$seen_ids[ $id ] ) ) {
			self::$seen_ids[ $id ] = true;
			return $html;
		}
		$n = 2;
		do {
			$next_id = $id . '-' . $n;
			++$n;
		} while ( ! empty( self::$seen_ids[ $next_id ] ) );
		self::$seen_ids[ $next_id ] = true;
		$tags->set_attribute( 'aria-labelledby', $next_id );
		while ( $tags->next_tag() ) {
			if ( in_array( $tags->get_tag(), [ 'H2', 'H3', 'H4' ], true ) && $tags->get_attribute( 'id' ) === $id ) {
				$tags->set_attribute( 'id', $next_id );
				break;
			}
		}
		return $tags->get_updated_html();
	}

	/**
	 * Checks whether JSON-LD output is eligible for a post.
	 *
	 * @param int $post_id Post ID.
	 */
	public static function is_eligible_context( int $post_id ): bool {
		if ( $post_id <= 0 || is_admin() || is_feed() || is_embed() || wp_doing_ajax() || wp_doing_cron() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
			return false;
		}
		return is_singular() && ! post_password_required( $post_id );
	}

	/**
	 * Merges CorrectionComment entries into Yoast Article schema.
	 *
	 * @param array<string, mixed> $data    Schema node.
	 * @param mixed                $context Optional context.
	 * @return array<string, mixed>
	 */
	public static function filter_yoast_article( array $data, mixed $context = null ): array {
		$queried = (int) get_queried_object_id();
		$post_id = ( is_object( $context ) && isset( $context->post->ID ) ) ? (int) $context->post->ID : $queried;
		if ( ( $queried > 0 && $post_id !== $queried ) || ! empty( self::$handled[ $post_id ] ) || ! self::is_eligible_context( $post_id ) ) {
			return $data;
		}
		$comments = self::get_corrections_for_post( $post_id );
		if ( [] === $comments ) {
			return $data;
		}
		self::$handled[ $post_id ] = true;
		$existing                  = [];
		if ( isset( $data['correction'] ) ) {
			if ( is_array( $data['correction'] ) ) {
				$existing = array_is_list( $data['correction'] ) ? $data['correction'] : [ $data['correction'] ];
			} elseif ( is_string( $data['correction'] ) && '' !== trim( $data['correction'] ) ) {
				$existing = [ $data['correction'] ];
			}
		}
		$data['correction'] = array_merge( $existing, $comments );
		return $data;
	}

	/**
	 * Prints standalone JSON-LD in wp_footer when Yoast is inactive.
	 */
	public static function render_footer_jsonld(): void {
		$post_id = (int) get_queried_object_id();
		if ( ! self::is_eligible_context( $post_id ) || ! empty( self::$handled[ $post_id ] ) ) {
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
		$url     = get_permalink( $post_id );
		if ( is_string( $url ) && '' !== $url ) {
			$payload['@id'] = $url;
			$payload['url'] = $url;
		}
		$flags = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES;
		if ( false === wp_json_encode( $payload, $flags ) ) {
			return;
		}
		echo '<script type="application/ld+json" class="acl-schema">' . wp_json_encode( $payload, $flags ) . "</script>\n";
	}

	/**
	 * Extracts CorrectionComment entries for opted-in ledger blocks.
	 *
	 * @param int $post_id Post ID.
	 * @return array<int, array<string, string>>
	 */
	public static function get_corrections_for_post( int $post_id ): array {
		$post = get_post( $post_id );
		if ( ! $post instanceof WP_Post || '' === $post->post_content ) {
			return [];
		}
		$queue  = parse_blocks( $post->post_content );
		$blocks = [];
		while ( [] !== $queue ) {
			$b = array_shift( $queue );
			if ( ! is_array( $b ) ) {
				continue;
			}
			if ( 'article-changelog-block/ledger' === ( $b['blockName'] ?? '' ) ) {
				$blocks[] = $b;
			}
			if ( ! empty( $b['innerBlocks'] ) && is_array( $b['innerBlocks'] ) ) {
				array_splice( $queue, 0, 0, $b['innerBlocks'] );
			}
		}
		if ( [] === $blocks ) {
			return [];
		}
		$url      = get_permalink( $post_id );
		$base_url = is_string( $url ) ? $url : '';
		$comments = [];
		foreach ( $blocks as $block ) {
			$attrs = is_array( $block['attrs'] ?? null ) ? $block['attrs'] : [];
			if ( true !== ( $attrs['emitSchema'] ?? false ) ) {
				continue;
			}
			$order = ( 'oldest' === ( $attrs['displayOrder'] ?? 'newest' ) ) ? 'oldest' : 'newest';
			$items = [];
			foreach ( ( is_array( $attrs['entries'] ?? null ) ? $attrs['entries'] : [] ) as $i => $entry ) {
				if ( ! is_array( $entry ) ) {
					continue;
				}
				$date = is_string( $entry['isoDate'] ?? null ) ? trim( $entry['isoDate'] ) : '';
				$rawk = is_string( $entry['kind'] ?? null ) ? trim( $entry['kind'] ) : '';
				$kind = '' === $rawk ? 'update' : $rawk;
				if ( 1 !== preg_match( '/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m ) || (int) $m[1] < 1 || ! checkdate( (int) $m[2], (int) $m[3], (int) $m[1] ) || ! in_array( $kind, self::KINDS, true ) ) {
					continue;
				}
				$raw     = is_string( $entry['summary'] ?? null ) ? $entry['summary'] : '';
				$decoded = html_entity_decode( wp_strip_all_tags( (string) preg_replace( '/<br\s*\/?>/i', ' ', $raw ) ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
				$text    = trim( (string) preg_replace( '/[\s\x{00A0}]+/u', ' ', $decoded ) );
				if ( '' === $text ) {
					continue;
				}
				$item = [
					'@type'         => 'CorrectionComment',
					'datePublished' => $date,
					'text'          => $text,
				];
				$s    = trim( ltrim( trim( is_string( $entry['sectionAnchor'] ?? null ) ? $entry['sectionAnchor'] : '' ), '#' ) );
				if ( '' !== $s && 1 !== preg_match( '/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i', $s ) && 1 !== preg_match( '/[:\/\\\\?<>()\'"`]/', $s ) ) {
					$anchor = (string) preg_replace( '/[^A-Za-z0-9_-]/', '', $s );
					if ( '' !== $anchor && '' !== $base_url ) {
						$item['url'] = $base_url . '#' . $anchor;
					}
				}
				$items[] = [
					'i'    => $i,
					'item' => $item,
				];
			}
			usort(
				$items,
				static function ( array $a, array $b ) use ( $order ): int {
					$cmp = strcmp( $a['item']['datePublished'], $b['item']['datePublished'] );
					if ( 0 !== $cmp ) {
						return ( 'oldest' === $order ) ? $cmp : -$cmp;
					}
					return $a['i'] <=> $b['i'];
				}
			);
			foreach ( $items as $row ) {
				$comments[] = $row['item'];
			}
		}
		return $comments;
	}
}
