<?php
/**
 * PHPUnit bootstrap and WordPress test doubles for unit tests.
 *
 * @package ArticleChangelogBlock\Tests
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/../../' );
}

if ( ! defined( 'ACLB_VERSION' ) ) {
	define( 'ACLB_VERSION', '0.1.0' );
}

if ( ! defined( 'ACLB_PLUGIN_FILE' ) ) {
	define( 'ACLB_PLUGIN_FILE', dirname( __DIR__, 2 ) . '/trail-edits-article-changelog.php' );
}

if ( ! defined( 'ACLB_PLUGIN_DIR' ) ) {
	define( 'ACLB_PLUGIN_DIR', dirname( __DIR__, 2 ) . '/' );
}

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';

/**
 * Minimal WordPress runtime state store for unit tests.
 */
final class ACLB_Test_State {
	/** @var array<string, mixed> */
	public static array $globals = [];
	/** @var array<string, array<int, array<int, array{callback: callable, accepted_args: int}>>> */
	public static array $filters = [];
	/** @var array<int, WP_Post> */
	public static array $posts = [];
	/** @var array<int, string> */
	public static array $permalinks = [];

	public static function reset(): void {
		self::$globals = [
			'is_admin'              => false,
			'is_feed'               => false,
			'is_embed'              => false,
			'wp_doing_ajax'         => false,
			'wp_doing_cron'         => false,
			'is_singular'           => true,
			'queried_object_id'     => 1,
			'password_required_ids' => [],
		];
		self::$filters    = [];
		self::$posts      = [];
		self::$permalinks = [];
	}
}

ACLB_Test_State::reset();

if ( ! class_exists( 'WP_Post' ) ) {
	class WP_Post {
		public int $ID = 0;
		public string $post_content = '';

		public function __construct( int $id = 0, string $post_content = '' ) {
			$this->ID           = $id;
			$this->post_content = $post_content;
		}
	}
}

if ( ! class_exists( 'WP_HTML_Tag_Processor' ) ) {
	/**
	 * Deterministic attribute-editing HTML tag processor double for unit tests.
	 */
	class WP_HTML_Tag_Processor {
		private string $html;
		/** @var array<int, array{start:int,end:int,tag:string,attrs:array<string,string>,self_closing:bool}> */
		private array $tags = [];
		private int $cursor = -1;

		public function __construct( string $html ) {
			$this->html = $html;
			$this->parse_tags();
		}

		private function parse_tags(): void {
			$this->tags = [];
			if ( ! preg_match_all( '/<([a-zA-Z][a-zA-Z0-9:-]*)(\s[^>]*?)?(\/?)>/', $this->html, $matches, PREG_OFFSET_CAPTURE ) ) {
				return;
			}
			foreach ( $matches[0] as $idx => $full_match ) {
				$raw_tag     = $full_match[0];
				$start       = (int) $full_match[1];
				$end         = $start + strlen( $raw_tag );
				$tag_name    = strtoupper( $matches[1][ $idx ][0] );
				$attr_string = $matches[2][ $idx ][0] ?? '';
				$self_close  = '/' === ( $matches[3][ $idx ][0] ?? '' );
				$attrs       = [];
				if ( '' !== $attr_string && preg_match_all( '/([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s"\'=<>`]+)))?/', $attr_string, $attr_matches, PREG_SET_ORDER ) ) {
					foreach ( $attr_matches as $am ) {
						$name           = strtolower( $am[1] );
						$val            = $am[2] ?? ( $am[3] ?? ( $am[4] ?? '' ) );
						$attrs[ $name ] = html_entity_decode( $val, ENT_QUOTES, 'UTF-8' );
					}
				}
				$this->tags[] = [
					'start'        => $start,
					'end'          => $end,
					'tag'          => $tag_name,
					'attrs'        => $attrs,
					'self_closing' => $self_close,
				];
			}
		}

		/**
		 * @param array<string, string>|string|null $query
		 */
		public function next_tag( $query = null ): bool {
			$target_tag   = null;
			$target_class = null;
			if ( is_string( $query ) ) {
				$target_tag = strtoupper( $query );
			} elseif ( is_array( $query ) ) {
				if ( isset( $query['tag_name'] ) ) {
					$target_tag = strtoupper( (string) $query['tag_name'] );
				}
				if ( isset( $query['class_name'] ) ) {
					$target_class = (string) $query['class_name'];
				}
			}

			$count = count( $this->tags );
			for ( $i = $this->cursor + 1; $i < $count; $i++ ) {
				$entry = $this->tags[ $i ];
				if ( null !== $target_tag && $entry['tag'] !== $target_tag ) {
					continue;
				}
				if ( null !== $target_class ) {
					$classes = preg_split( '/\s+/', trim( $entry['attrs']['class'] ?? '' ) ) ?: [];
					if ( ! in_array( $target_class, $classes, true ) ) {
						continue;
					}
				}
				$this->cursor = $i;
				return true;
			}
			return false;
		}

		public function get_tag(): ?string {
			return $this->tags[ $this->cursor ]['tag'] ?? null;
		}

		public function get_attribute( string $name ): ?string {
			$key = strtolower( $name );
			return $this->tags[ $this->cursor ]['attrs'][ $key ] ?? null;
		}

		public function set_attribute( string $name, string $value ): bool {
			if ( ! isset( $this->tags[ $this->cursor ] ) ) {
				return false;
			}
			$this->tags[ $this->cursor ]['attrs'][ strtolower( $name ) ] = $value;
			return true;
		}

		public function get_updated_html(): string {
			$result = $this->html;
			for ( $i = count( $this->tags ) - 1; $i >= 0; $i-- ) {
				$entry     = $this->tags[ $i ];
				$attr_html = '';
				foreach ( $entry['attrs'] as $k => $v ) {
					$attr_html .= ' ' . $k . '="' . htmlspecialchars( $v, ENT_QUOTES, 'UTF-8' ) . '"';
				}
				$replacement = '<' . strtolower( $entry['tag'] ) . $attr_html . ( $entry['self_closing'] ? ' /' : '' ) . '>';
				$result      = substr_replace( $result, $replacement, $entry['start'], $entry['end'] - $entry['start'] );
			}
			return $result;
		}
	}
}

function add_filter( string $hook_name, callable $callback, int $priority = 10, int $accepted_args = 1 ): bool {
	ACLB_Test_State::$filters[ $hook_name ][ $priority ][] = [
		'callback'      => $callback,
		'accepted_args' => $accepted_args,
	];
	return true;
}

function add_action( string $hook_name, callable $callback, int $priority = 10, int $accepted_args = 1 ): bool {
	return add_filter( $hook_name, $callback, $priority, $accepted_args );
}

function apply_filters( string $hook_name, mixed $value, mixed ...$args ): mixed {
	if ( empty( ACLB_Test_State::$filters[ $hook_name ] ) ) {
		return $value;
	}
	ksort( ACLB_Test_State::$filters[ $hook_name ] );
	foreach ( ACLB_Test_State::$filters[ $hook_name ] as $callbacks ) {
		foreach ( $callbacks as $entry ) {
			$pass  = array_merge( [ $value ], $args );
			$pass  = array_slice( $pass, 0, $entry['accepted_args'] );
			$value = call_user_func_array( $entry['callback'], $pass );
		}
	}
	return $value;
}

function wp_json_encode( mixed $data, int $flags = 0, int $depth = 512 ): string|false {
	return json_encode( $data, $flags, $depth );
}

function wp_strip_all_tags( string $text, bool $remove_breaks = false ): string {
	$text = (string) preg_replace( '@<(script|style)[^>]*?>.*?</\\1>@si', '', $text );
	$text = strip_tags( $text );
	if ( $remove_breaks ) {
		$text = (string) preg_replace( '/[\r\n\t ]+/', ' ', $text );
	}
	return trim( $text );
}

function is_admin(): bool {
	return (bool) ( ACLB_Test_State::$globals['is_admin'] ?? false );
}

function is_feed(): bool {
	return (bool) ( ACLB_Test_State::$globals['is_feed'] ?? false );
}

function is_embed(): bool {
	return (bool) ( ACLB_Test_State::$globals['is_embed'] ?? false );
}

function wp_doing_ajax(): bool {
	return (bool) ( ACLB_Test_State::$globals['wp_doing_ajax'] ?? false );
}

function wp_doing_cron(): bool {
	return (bool) ( ACLB_Test_State::$globals['wp_doing_cron'] ?? false );
}

function is_singular(): bool {
	return (bool) ( ACLB_Test_State::$globals['is_singular'] ?? false );
}

function get_queried_object_id(): int {
	return (int) ( ACLB_Test_State::$globals['queried_object_id'] ?? 0 );
}

function post_password_required( int|WP_Post|null $post = null ): bool {
	$id = $post instanceof WP_Post ? $post->ID : (int) $post;
	return in_array( $id, ACLB_Test_State::$globals['password_required_ids'] ?? [], true );
}

function get_post( int $post_id ): ?WP_Post {
	return ACLB_Test_State::$posts[ $post_id ] ?? null;
}

function get_permalink( int $post_id ): string|false {
	if ( isset( ACLB_Test_State::$permalinks[ $post_id ] ) ) {
		return ACLB_Test_State::$permalinks[ $post_id ];
	}
	return 'https://example.org/post-' . $post_id . '/';
}

/**
 * Deterministic Gutenberg block comment parser test double supporting nested innerBlocks.
 *
 * @param string $content Raw post_content.
 * @return array<int, array<string, mixed>>
 */
function parse_blocks( string $content ): array {
	$root  = [];
	$stack = [];
	$len   = strlen( $content );
	$pos   = 0;

	while ( $pos < $len ) {
		$comment_start = strpos( $content, '<!--', $pos );
		if ( false === $comment_start ) {
			break;
		}

		$cursor = $comment_start + 4;
		while ( $cursor < $len && ctype_space( $content[ $cursor ] ) ) {
			$cursor++;
		}

		$is_closing = false;
		if ( $cursor < $len && '/' === $content[ $cursor ] ) {
			$is_closing = true;
			$cursor++;
		}

		if ( substr( $content, $cursor, 3 ) !== 'wp:' ) {
			$pos = $comment_start + 4;
			continue;
		}
		$cursor += 3;

		$name_start = $cursor;
		while (
			$cursor < $len &&
			! ctype_space( $content[ $cursor ] ) &&
			'-->' !== substr( $content, $cursor, 3 ) &&
			'/-->' !== substr( $content, $cursor, 4 )
		) {
			$cursor++;
		}

		$raw_name = substr( $content, $name_start, $cursor - $name_start );
		if ( '' === $raw_name ) {
			$pos = $comment_start + 4;
			continue;
		}
		$block_name = str_contains( $raw_name, '/' ) ? $raw_name : 'core/' . $raw_name;

		while ( $cursor < $len && ctype_space( $content[ $cursor ] ) ) {
			$cursor++;
		}

		$attrs = [];
		if ( ! $is_closing && $cursor < $len && '{' === $content[ $cursor ] ) {
			$json_start = $cursor;
			$depth      = 0;
			$in_string  = false;
			$escaped    = false;

			while ( $cursor < $len ) {
				$ch = $content[ $cursor ];
				if ( $in_string ) {
					if ( $escaped ) {
						$escaped = false;
					} elseif ( '\\' === $ch ) {
						$escaped = true;
					} elseif ( '"' === $ch ) {
						$in_string = false;
					}
				} elseif ( '"' === $ch ) {
					$in_string = true;
				} elseif ( '{' === $ch ) {
					$depth++;
				} elseif ( '}' === $ch ) {
					$depth--;
					if ( 0 === $depth ) {
						$cursor++;
						break;
					}
				}
				$cursor++;
			}

			$json_raw = substr( $content, $json_start, $cursor - $json_start );
			$decoded  = json_decode( $json_raw, true );
			if ( is_array( $decoded ) ) {
				$attrs = $decoded;
			}
		}

		$comment_end = strpos( $content, '-->', $cursor );
		if ( false === $comment_end ) {
			break;
		}

		$between      = trim( substr( $content, $cursor, $comment_end - $cursor ) );
		$self_closing = ! $is_closing && '/' === $between;
		$pos          = $comment_end + 3;

		if ( $is_closing ) {
			if ( [] !== $stack ) {
				$completed = array_pop( $stack );
				if ( [] !== $stack ) {
					$stack[ count( $stack ) - 1 ]['innerBlocks'][] = $completed;
				} else {
					$root[] = $completed;
				}
			}
			continue;
		}

		$node = [
			'blockName'   => $block_name,
			'attrs'       => $attrs,
			'innerBlocks' => [],
		];

		if ( $self_closing ) {
			if ( [] !== $stack ) {
				$stack[ count( $stack ) - 1 ]['innerBlocks'][] = $node;
			} else {
				$root[] = $node;
			}
		} else {
			$stack[] = $node;
		}
	}

	while ( [] !== $stack ) {
		$remaining = array_pop( $stack );
		if ( [] !== $stack ) {
			$stack[ count( $stack ) - 1 ]['innerBlocks'][] = $remaining;
		} else {
			$root[] = $remaining;
		}
	}

	return $root;
}

require_once dirname( __DIR__, 2 ) . '/includes/class-schema.php';
