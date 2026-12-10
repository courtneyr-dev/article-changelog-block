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

if ( ! defined( 'ACL_VERSION' ) ) {
	define( 'ACL_VERSION', '0.1.0' );
}

if ( ! defined( 'ACL_PLUGIN_FILE' ) ) {
	define( 'ACL_PLUGIN_FILE', dirname( __DIR__, 2 ) . '/article-changelog-block.php' );
}

if ( ! defined( 'ACL_PLUGIN_DIR' ) ) {
	define( 'ACL_PLUGIN_DIR', dirname( __DIR__, 2 ) . '/' );
}

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';

/**
 * Minimal WordPress runtime state store for unit tests.
 */
final class ACL_Test_State {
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
			'the_id'                => 1,
			'password_required_ids' => [],
		];
		self::$filters    = [];
		self::$posts      = [];
		self::$permalinks = [];
	}
}

ACL_Test_State::reset();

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

function add_filter( string $hook_name, callable $callback, int $priority = 10, int $accepted_args = 1 ): bool {
	ACL_Test_State::$filters[ $hook_name ][ $priority ][] = [
		'callback'      => $callback,
		'accepted_args' => $accepted_args,
	];
	return true;
}

function add_action( string $hook_name, callable $callback, int $priority = 10, int $accepted_args = 1 ): bool {
	return add_filter( $hook_name, $callback, $priority, $accepted_args );
}

function apply_filters( string $hook_name, mixed $value, mixed ...$args ): mixed {
	if ( empty( ACL_Test_State::$filters[ $hook_name ] ) ) {
		return $value;
	}
	ksort( ACL_Test_State::$filters[ $hook_name ] );
	foreach ( ACL_Test_State::$filters[ $hook_name ] as $callbacks ) {
		foreach ( $callbacks as $entry ) {
			$pass  = array_merge( [ $value ], $args );
			$pass  = array_slice( $pass, 0, $entry['accepted_args'] );
			$value = call_user_func_array( $entry['callback'], $pass );
		}
	}
	return $value;
}

function do_action( string $hook_name, mixed ...$args ): void {
	if ( empty( ACL_Test_State::$filters[ $hook_name ] ) ) {
		return;
	}
	ksort( ACL_Test_State::$filters[ $hook_name ] );
	foreach ( ACL_Test_State::$filters[ $hook_name ] as $callbacks ) {
		foreach ( $callbacks as $entry ) {
			$pass = array_slice( $args, 0, $entry['accepted_args'] );
			call_user_func_array( $entry['callback'], $pass );
		}
	}
}

function absint( mixed $maybeint ): int {
	return abs( (int) $maybeint );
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
	return (bool) ( ACL_Test_State::$globals['is_admin'] ?? false );
}

function is_feed(): bool {
	return (bool) ( ACL_Test_State::$globals['is_feed'] ?? false );
}

function is_embed(): bool {
	return (bool) ( ACL_Test_State::$globals['is_embed'] ?? false );
}

function wp_doing_ajax(): bool {
	return (bool) ( ACL_Test_State::$globals['wp_doing_ajax'] ?? false );
}

function wp_doing_cron(): bool {
	return (bool) ( ACL_Test_State::$globals['wp_doing_cron'] ?? false );
}

function is_singular(): bool {
	return (bool) ( ACL_Test_State::$globals['is_singular'] ?? false );
}

function get_queried_object_id(): int {
	return (int) ( ACL_Test_State::$globals['queried_object_id'] ?? 0 );
}

function get_the_ID(): int|false {
	return (int) ( ACL_Test_State::$globals['the_id'] ?? 0 );
}

function post_password_required( int|WP_Post|null $post = null ): bool {
	$id = $post instanceof WP_Post ? $post->ID : (int) $post;
	return in_array( $id, ACL_Test_State::$globals['password_required_ids'] ?? [], true );
}

function get_post( int $post_id ): ?WP_Post {
	return ACL_Test_State::$posts[ $post_id ] ?? null;
}

function get_permalink( int $post_id ): string|false {
	if ( isset( ACL_Test_State::$permalinks[ $post_id ] ) ) {
		return ACL_Test_State::$permalinks[ $post_id ];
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
