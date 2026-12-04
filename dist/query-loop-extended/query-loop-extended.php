<?php
/*
 * Plugin Name: Query Loop Extended
 * Text Domain: query-loop-extended
 * Domain Path: /languages
 * Description: Extends the Query Loop block with extra filtering and ordering controls.
 * Version: 1.0
 * Plugin URI: https://mark.honeychurch.org/query-loop-extended
 * Author: Mark Honeychurch
 * Author URI: https://mark.honeychurch.org
 * Requires at least: 5.8
 * Requires PHP: 7.4
 * License: GPL2
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'QLE_NAMESPACE', 'honeychurch/query-loop-extended' );

/**
 * Load plugin translations.
 *
 * @return void
 */
function qle_load_textdomain() {
	load_plugin_textdomain( 'query-loop-extended', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
}
add_action( 'plugins_loaded', 'qle_load_textdomain' );

/**
 * Get a query value from either an array or query-like object.
 *
 * @param array|object $query Query args.
 * @param string       $key   Query key.
 * @param mixed        $default Default value.
 * @return mixed
 */
function qle_query_get( $query, $key, $default = null ) {
	if ( is_array( $query ) ) {
		return array_key_exists( $key, $query ) ? $query[ $key ] : $default;
	}

	if ( is_object( $query ) ) {
		if ( method_exists( $query, 'get' ) ) {
			$value = $query->get( $key );
			if ( null !== $value ) {
				return $value;
			}
		}

		if ( property_exists( $query, $key ) ) {
			return $query->{$key};
		}
	}

	return $default;
}

/**
 * Set a query value on either an array or query-like object.
 *
 * @param array|object $query Query args.
 * @param string       $key   Query key.
 * @param mixed        $value Query value.
 * @return array|object
 */
function qle_query_set( $query, $key, $value ) {
	if ( is_array( $query ) ) {
		$query[ $key ] = $value;
		return $query;
	}

	if ( is_object( $query ) ) {
		if ( method_exists( $query, 'set' ) ) {
			$query->set( $key, $value );
			return $query;
		}

		$query->{$key} = $value;
	}

	return $query;
}

/**
 * Normalize query value to array when possible.
 *
 * @param mixed $value Query value.
 * @return array
 */
function qle_normalize_array_value( $value ) {
	if ( is_array( $value ) ) {
		return $value;
	}

	if ( is_string( $value ) ) {
		$decoded = json_decode( $value, true );
		if ( is_array( $decoded ) ) {
			return $decoded;
		}
	}

	return array();
}

/**
 * Append a clause to a compound query key while preserving existing clauses.
 *
 * @param array|object $query Query vars.
 * @param string       $query_key Query key (for example: tax_query, meta_query).
 * @param array        $clause Query clause.
 * @return array|object
 */
function qle_add_compound_query_clause( $query, $query_key, $clause ) {
	$compound_query = qle_query_get( $query, $query_key, array() );
	if ( ! is_array( $compound_query ) ) {
		$compound_query = array();
	}

	if ( empty( $compound_query ) ) {
		$compound_query = array( $clause );
	} else {
		$relation = isset( $compound_query['relation'] ) ? $compound_query['relation'] : 'AND';
		unset( $compound_query['relation'] );

		$merged = array( 'relation' => $relation );
		foreach ( $compound_query as $existing_clause ) {
			$merged[] = $existing_clause;
		}
		$merged[] = $clause;
		$compound_query = $merged;
	}

	return qle_query_set( $query, $query_key, $compound_query );
}

/**
 * Normalize and flatten filter rules from grouped configuration.
 *
 * @param array|object $query Query vars.
 * @return array
 */
function qle_get_filter_rules( $query ) {
	$groups = qle_normalize_array_value( qle_query_get( $query, 'filter_groups', array() ) );
	if ( empty( $groups ) ) {
		return array();
	}

	$rules = array();
	foreach ( $groups as $group ) {
		if ( ! is_array( $group ) || empty( $group['rules'] ) || ! is_array( $group['rules'] ) ) {
			continue;
		}
		foreach ( $group['rules'] as $rule ) {
			if ( is_array( $rule ) && ! empty( $rule['type'] ) ) {
				$rules[] = $rule;
			}
		}
	}

	return $rules;
}

/**
 * Apply relationship rule.
 *
 * @param array|object $query Query vars.
 * @param WP_Post      $post  Current post context.
 * @param array        $rule  Filter rule.
 * @return array|object
 */
function qle_apply_relationship_rule( $query, $post, $rule ) {
	$relationship = isset( $rule['relationship'] ) ? (string) $rule['relationship'] : '';
	$relationship_intent = isset( $rule['relationship_intent'] ) && 'exclude' === $rule['relationship_intent'] ? 'exclude' : 'include';

	switch ( $relationship ) {
		case 'children':
			if ( 'exclude' === $relationship_intent ) {
				$parent_not_in = qle_query_get( $query, 'post_parent__not_in', array() );
				if ( ! is_array( $parent_not_in ) ) {
					$parent_not_in = array();
				}
				$parent_not_in[] = (int) $post->ID;
				$query = qle_query_set( $query, 'post_parent__not_in', array_values( array_unique( array_map( 'intval', $parent_not_in ) ) ) );
			} else {
				$query = qle_query_set( $query, 'post_parent', $post->ID );
			}
			break;
		case 'siblings':
			$parent_id = wp_get_post_parent_id( $post->ID );
			if ( $parent_id ) {
				if ( 'exclude' === $relationship_intent ) {
					$parent_not_in = qle_query_get( $query, 'post_parent__not_in', array() );
					if ( ! is_array( $parent_not_in ) ) {
						$parent_not_in = array();
					}
					$parent_not_in[] = (int) $parent_id;
					$query = qle_query_set( $query, 'post_parent__not_in', array_values( array_unique( array_map( 'intval', $parent_not_in ) ) ) );
				} else {
					$query = qle_query_set( $query, 'post_parent', $parent_id );
				}
			}
			break;
		case 'parent':
			$parent_id = wp_get_post_parent_id( $post->ID );
			if ( $parent_id ) {
				if ( 'exclude' === $relationship_intent ) {
					$existing_not_in = qle_query_get( $query, 'post__not_in', array() );
					if ( ! is_array( $existing_not_in ) ) {
						$existing_not_in = array();
					}
					$existing_not_in[] = (int) $parent_id;
					$query = qle_query_set( $query, 'post__not_in', array_values( array_unique( $existing_not_in ) ) );
				} else {
					$query = qle_query_set( $query, 'post__in', array( $parent_id ) );
				}
			}
			break;
	}

	return $query;
}

/**
 * Apply match rule.
 *
 * @param array|object $query Query vars.
 * @param WP_Post      $post  Current post context.
 * @param array        $rule  Filter rule.
 * @return array|object
 */
function qle_apply_match_rule( $query, $post, $rule ) {
	$match = isset( $rule['match'] ) ? (string) $rule['match'] : '';
	$match_mode = isset( $rule['match_mode'] ) && 'all' === $rule['match_mode'] ? 'all' : 'any';
	$match_intent = isset( $rule['match_intent'] ) && 'different' === $rule['match_intent'] ? 'different' : 'same';

	switch ( $match ) {
		case 'author':
			if ( 'different' === $match_intent ) {
				$author_not_in = qle_query_get( $query, 'author__not_in', array() );
				if ( ! is_array( $author_not_in ) ) {
					$author_not_in = array();
				}
				$author_not_in[] = (int) $post->post_author;
				$query = qle_query_set( $query, 'author__not_in', array_values( array_unique( $author_not_in ) ) );
			} else {
				$query = qle_query_set( $query, 'author', $post->post_author );
			}
			break;
		case 'category':
		case 'categories':
			$categories = wp_get_post_categories( $post->ID );
			if ( ! empty( $categories ) ) {
				if ( 'different' === $match_intent ) {
					if ( 'all' === $match_mode ) {
						$query = qle_add_compound_query_clause(
							$query,
							'tax_query',
							array(
								'taxonomy' => 'category',
								'field'    => 'term_id',
								'terms'    => $categories,
								'operator' => 'NOT IN',
							)
						);
					} else {
						$or_clause = array( 'relation' => 'OR' );
						foreach ( $categories as $term_id ) {
							$or_clause[] = array(
								'taxonomy' => 'category',
								'field'    => 'term_id',
								'terms'    => array( $term_id ),
								'operator' => 'NOT IN',
							);
						}
						$query = qle_add_compound_query_clause( $query, 'tax_query', $or_clause );
					}
				} elseif ( 'all' === $match_mode ) {
					$query = qle_query_set( $query, 'category__and', $categories );
				} else {
					$query = qle_query_set( $query, 'category__in', $categories );
				}
			}
			break;
		case 'tag':
		case 'tags':
			$tags = wp_get_post_tags( $post->ID );
			if ( ! empty( $tags ) ) {
				$tag_ids = wp_list_pluck( $tags, 'term_id' );
				if ( 'different' === $match_intent ) {
					if ( 'all' === $match_mode ) {
						$query = qle_add_compound_query_clause(
							$query,
							'tax_query',
							array(
								'taxonomy' => 'post_tag',
								'field'    => 'term_id',
								'terms'    => $tag_ids,
								'operator' => 'NOT IN',
							)
						);
					} else {
						$or_clause = array( 'relation' => 'OR' );
						foreach ( $tag_ids as $term_id ) {
							$or_clause[] = array(
								'taxonomy' => 'post_tag',
								'field'    => 'term_id',
								'terms'    => array( $term_id ),
								'operator' => 'NOT IN',
							);
						}
						$query = qle_add_compound_query_clause( $query, 'tax_query', $or_clause );
					}
				} elseif ( 'all' === $match_mode ) {
					$query = qle_query_set( $query, 'tag__and', $tag_ids );
				} else {
					$query = qle_query_set( $query, 'tag__in', $tag_ids );
				}
			}
			break;
	}

	return $query;
}

/**
 * Build a date_query clause from a date rule.
 *
 * @param WP_Post $post Current post context.
 * @param array   $rule Date filter rule.
 * @return array|null
 */
function qle_build_date_query_from_rule( $post, $rule ) {
	$date_unit = isset( $rule['date_unit'] ) ? (string) $rule['date_unit'] : '';
	$valid_units = array( 'day', 'week', 'month', 'year' );
	if ( ! in_array( $date_unit, $valid_units, true ) ) {
		return null;
	}

	$date_range = isset( $rule['date_range'] ) ? max( 1, absint( $rule['date_range'] ) ) : 1;
	$date_direction = isset( $rule['date_direction'] ) ? (string) $rule['date_direction'] : 'within';
	$date_relative = isset( $rule['date_relative'] ) ? (string) $rule['date_relative'] : 'post';
	$date_posts = isset( $rule['date_posts'] ) ? (string) $rule['date_posts'] : 'post_date';
	$post_date = $post->post_date;
	$post_modified = $post->post_modified;
	$today = current_time( 'mysql' );
	$date_compare_to = 'post' === $date_relative ? $post_date : ( 'modified' === $date_relative ? $post_modified : $today );
	$date_earlier = gmdate( 'Y-m-d H:i:s', strtotime( "{$date_compare_to} -{$date_range} {$date_unit}" ) );
	$date_later = gmdate( 'Y-m-d H:i:s', strtotime( "{$date_compare_to} +{$date_range} {$date_unit}" ) );

	if ( 'before' === $date_direction ) {
		return array(
			array(
				'column' => $date_posts,
				'after'  => $date_earlier,
				'before' => $date_compare_to,
			),
		);
	}

	if ( 'after' === $date_direction ) {
		return array(
			array(
				'column' => $date_posts,
				'after'  => $date_compare_to,
				'before' => $date_later,
			),
		);
	}

	return array(
		array(
			'column' => $date_posts,
			'after'  => $date_earlier,
			'before' => $date_later,
		),
	);
}

/**
 * Normalize order rules for SQL ordering.
 *
 * @param array $order_rules Raw order rules.
 * @return array
 */
function qle_normalize_order_rules( $order_rules ) {
	$normalized_order_rules = array();
	$valid_order_fields = array( 'menu_order', 'title', 'date', 'modified', 'author', 'rand', 'comment_count', 'tags', 'views', 'title_length', 'content_length' );
	foreach ( $order_rules as $order_rule ) {
		if ( ! is_array( $order_rule ) || empty( $order_rule['by'] ) ) {
			continue;
		}
		$by = (string) $order_rule['by'];
		if ( ! in_array( $by, $valid_order_fields, true ) ) {
			continue;
		}
		$dir = isset( $order_rule['dir'] ) ? strtoupper( (string) $order_rule['dir'] ) : 'DESC';
		if ( ! in_array( $dir, array( 'ASC', 'DESC' ), true ) ) {
			$dir = 'DESC';
		}
		$normalized_order_rules[] = array(
			'by'  => $by,
			'dir' => $dir,
		);
	}

	return $normalized_order_rules;
}

/**
 * Get custom query keys managed by this plugin.
 *
 * @return string[]
 */
function qle_get_custom_query_keys() {
	return array( 'filter_groups', 'order_rules' );
}

/**
 * Applies filtering rules to query vars.
 *
 * @param array|object   $query Query vars.
 * @param WP_Post|null   $post  Current post.
 * @return array|object
 */
function qle_apply_query_rules( $query, $post ) {
	$has_post_context = is_object( $post ) && isset( $post->ID );
	$filter_rules = qle_get_filter_rules( $query );
	$valid_compares = array( '=', '!=', '>', '>=', '<', '<=', 'LIKE', 'NOT LIKE', 'EXISTS', 'NOT EXISTS' );
	$valid_types = array( 'CHAR', 'NUMERIC', 'DATE', 'DATETIME', 'TIME' );
	$valid_length_fields = array(
		'title'   => 'post_title',
		'excerpt' => 'post_excerpt',
		'content' => 'post_content',
	);
	$normalized_meta_filters = array();
	$normalized_length_filters = array();

	foreach ( $filter_rules as $rule ) {
		if ( ! is_array( $rule ) || empty( $rule['type'] ) ) {
			continue;
		}

		switch ( $rule['type'] ) {
			case 'relationship':
				if ( ! $has_post_context ) {
					break;
				}
				$query = qle_apply_relationship_rule( $query, $post, $rule );
				break;
			case 'match':
				if ( ! $has_post_context ) {
					break;
				}
				$query = qle_apply_match_rule( $query, $post, $rule );
				break;
			case 'author':
				$author_value = isset( $rule['author'] ) ? (string) $rule['author'] : '';
				if ( '' === $author_value ) {
					break;
				}
				$author_intent = isset( $rule['author_intent'] ) && 'exclude' === $rule['author_intent'] ? 'exclude' : 'include';
				$author_ids = array_values( array_unique( array_filter( array_map( 'intval', explode( ',', $author_value ) ) ) ) );
				if ( empty( $author_ids ) ) {
					break;
				}
				if ( 'exclude' === $author_intent ) {
					$author_not_in = qle_query_get( $query, 'author__not_in', array() );
					if ( ! is_array( $author_not_in ) ) {
						$author_not_in = array();
					}
					$query = qle_query_set( $query, 'author__not_in', array_values( array_unique( array_merge( array_map( 'intval', $author_not_in ), $author_ids ) ) ) );
				} else {
					$query = qle_query_set( $query, 'author', implode( ',', $author_ids ) );
				}
				break;
			case 'keyword':
				$keyword_search = isset( $rule['search'] ) ? trim( (string) $rule['search'] ) : '';
				if ( '' === $keyword_search ) {
					break;
				}
				$keyword_intent = isset( $rule['keyword_intent'] ) && 'exclude' === $rule['keyword_intent'] ? 'exclude' : 'include';
				if ( 'exclude' === $keyword_intent ) {
					$query = qle_query_set( $query, 'qle_keyword_exclude', $keyword_search );
					$query = qle_query_set( $query, 'search', '' );
					$query = qle_query_set( $query, 's', '' );
				} else {
					$query = qle_query_set( $query, 's', $keyword_search );
				}
				break;
			case 'sticky':
				$sticky_mode = isset( $rule['sticky_mode'] ) ? (string) $rule['sticky_mode'] : '';
				if ( ! in_array( $sticky_mode, array( 'only', 'exclude' ), true ) ) {
					break;
				}
				$sticky_posts = get_option( 'sticky_posts', array() );
				if ( ! is_array( $sticky_posts ) ) {
					$sticky_posts = array();
				}
				$sticky_posts = array_values( array_unique( array_map( 'intval', $sticky_posts ) ) );
				if ( 'only' === $sticky_mode ) {
					$query = qle_query_set( $query, 'post__in', ! empty( $sticky_posts ) ? $sticky_posts : array( 0 ) );
					$query = qle_query_set( $query, 'ignore_sticky_posts', 1 );
				} elseif ( ! empty( $sticky_posts ) ) {
					$existing_not_in = qle_query_get( $query, 'post__not_in', array() );
					if ( ! is_array( $existing_not_in ) ) {
						$existing_not_in = array();
					}
					$query = qle_query_set( $query, 'post__not_in', array_values( array_unique( array_merge( $existing_not_in, $sticky_posts ) ) ) );
				}
				break;
			case 'pod_relationship':
				if ( ! $has_post_context || ! function_exists( 'pods' ) ) {
					break;
				}
				$pod_relationship = isset( $rule['pod_relationship'] ) ? (string) $rule['pod_relationship'] : '';
				if ( '' === $pod_relationship ) {
					break;
				}
				$pod = pods( $post->post_type, $post->ID, true );
				if ( $pod && $pod->valid() ) {
					$related = $pod->field( $pod_relationship );
					if ( is_array( $related ) ) {
						$ids = array();
						foreach ( $related as $item ) {
							if ( isset( $item['ID'] ) ) {
								$ids[] = $item['ID'];
							}
						}
						if ( ! empty( $ids ) ) {
							$query = qle_query_set( $query, 'post__in', $ids );
						}
					}
				}
				break;
			case 'exclude_current':
				if ( ! $has_post_context || empty( $rule['exclude_current'] ) ) {
					break;
				}
				$existing_not_in = qle_query_get( $query, 'post__not_in', array() );
				if ( ! is_array( $existing_not_in ) ) {
					$existing_not_in = array();
				}
				$existing_not_in[] = $post->ID;
				$query = qle_query_set( $query, 'post__not_in', array_values( array_unique( $existing_not_in ) ) );
				break;
			case 'date':
				if ( ! $has_post_context ) {
					break;
				}
				$date_query = qle_build_date_query_from_rule( $post, $rule );
				if ( is_array( $date_query ) ) {
					$query = qle_query_set( $query, 'date_query', $date_query );
				}
				break;
			case 'meta':
				$filter_key = isset( $rule['key'] ) ? trim( (string) $rule['key'] ) : '';
				if ( '' === $filter_key ) {
					break;
				}
				$filter_compare = isset( $rule['compare'] ) ? strtoupper( (string) $rule['compare'] ) : '=';
				if ( ! in_array( $filter_compare, $valid_compares, true ) ) {
					$filter_compare = '=';
				}
				$filter_type = isset( $rule['meta_type'] ) ? strtoupper( (string) $rule['meta_type'] ) : 'CHAR';
				if ( ! in_array( $filter_type, $valid_types, true ) ) {
					$filter_type = 'CHAR';
				}
				$normalized_clause = array(
					'key'     => $filter_key,
					'compare' => $filter_compare,
					'type'    => $filter_type,
				);
				if ( ! in_array( $filter_compare, array( 'EXISTS', 'NOT EXISTS' ), true ) ) {
					$normalized_clause['value'] = isset( $rule['value'] ) ? (string) $rule['value'] : '';
				}
				$normalized_meta_filters[] = $normalized_clause;
				$query = qle_add_compound_query_clause( $query, 'meta_query', $normalized_clause );
				break;
			case 'length':
				$field_key = isset( $rule['field'] ) ? (string) $rule['field'] : '';
				if ( ! isset( $valid_length_fields[ $field_key ] ) ) {
					break;
				}
				$min_value = isset( $rule['min'] ) && '' !== $rule['min'] && null !== $rule['min'] ? max( 0, absint( $rule['min'] ) ) : null;
				$max_value = isset( $rule['max'] ) && '' !== $rule['max'] && null !== $rule['max'] ? max( 0, absint( $rule['max'] ) ) : null;
				if ( null === $min_value && null === $max_value ) {
					break;
				}
				$normalized_length_filters[] = array(
					'column' => $valid_length_fields[ $field_key ],
					'min'    => $min_value,
					'max'    => $max_value,
				);
				break;
		}
	}

	if ( ! empty( $normalized_meta_filters ) ) {
		$query = qle_query_set( $query, 'qle_meta_filters', $normalized_meta_filters );
	}
	if ( ! empty( $normalized_length_filters ) ) {
		$query = qle_query_set( $query, 'qle_length_filters', $normalized_length_filters );
	}
	$order_rules = qle_normalize_array_value( qle_query_get( $query, 'order_rules', array() ) );
	$normalized_order_rules = qle_normalize_order_rules( $order_rules );
	if ( ! empty( $normalized_order_rules ) ) {
		$query = qle_query_set( $query, 'qle_order_rules', $normalized_order_rules );
	}

	return $query;
}

/**
 * Frontend Query Loop filter.
 *
 * @param array|object $query Query vars.
 * @param array|object $block Block data.
 * @return array|object
 */
function qle_filter_query_loop_vars( $query, $block ) {
	$attrs = array();
	$context_query = array();
	if ( is_array( $block ) && isset( $block['attrs'] ) && is_array( $block['attrs'] ) ) {
		$attrs = $block['attrs'];
		if ( isset( $block['context']['query'] ) && is_array( $block['context']['query'] ) ) {
			$context_query = $block['context']['query'];
		}
	} elseif ( is_object( $block ) ) {
		if ( isset( $block->parsed_block ) && is_array( $block->parsed_block ) && isset( $block->parsed_block['attrs'] ) && is_array( $block->parsed_block['attrs'] ) ) {
			$attrs = $block->parsed_block['attrs'];
		} elseif ( isset( $block->attributes ) && is_array( $block->attributes ) ) {
			$attrs = $block->attributes;
		}

		if ( isset( $block->parsed_block['context']['query'] ) && is_array( $block->parsed_block['context']['query'] ) ) {
			$context_query = $block->parsed_block['context']['query'];
		} elseif ( isset( $block->context ) && is_array( $block->context ) && isset( $block->context['query'] ) && is_array( $block->context['query'] ) ) {
			$context_query = $block->context['query'];
		}
	}

	$block_namespace = isset( $attrs['namespace'] ) ? $attrs['namespace'] : '';
	$block_query     = isset( $attrs['query'] ) && is_array( $attrs['query'] ) ? $attrs['query'] : array();
	if ( ! empty( $context_query ) ) {
		$block_query = array_merge( $context_query, $block_query );
	}
	$qle_keys        = qle_get_custom_query_keys();
	$has_qle_args    = false;

	foreach ( $qle_keys as $key ) {
		$current_value = array_key_exists( $key, $block_query ) ? $block_query[ $key ] : qle_query_get( $query, $key, null );
		if ( null !== $current_value && '' !== $current_value && array() !== $current_value && false !== $current_value ) {
			$has_qle_args = true;
		}

		if ( array_key_exists( $key, $block_query ) ) {
			$query = qle_query_set( $query, $key, $block_query[ $key ] );
		}
	}

	if ( QLE_NAMESPACE !== $block_namespace && ! $has_qle_args ) {
		return $query;
	}

	$post_id = get_the_ID();
	if ( ! $post_id && is_object( $block ) && isset( $block->context ) && is_array( $block->context ) && isset( $block->context['postId'] ) ) {
		$post_id = absint( $block->context['postId'] );
	}
	if ( ! $post_id ) {
		$post_id = get_queried_object_id();
	}

	$post = $post_id ? get_post( $post_id ) : null;
	return qle_apply_query_rules( $query, $post );
}
add_filter( 'query_loop_block_query_vars', 'qle_filter_query_loop_vars', 10, 2 );

/**
 * Resolve editor post context from a REST request.
 *
 * @param WP_REST_Request $request REST request.
 * @return int
 */
function qle_get_rest_request_post_id( $request ) {
	$post_id = absint( $request->get_param( 'post_id' ) );
	if ( $post_id ) {
		return $post_id;
	}

	$referer = (string) $request->get_header( 'referer' );
	if ( '' !== $referer ) {
		$query_string = wp_parse_url( $referer, PHP_URL_QUERY );
		if ( is_string( $query_string ) && '' !== $query_string ) {
			$referer_query = array();
			parse_str( $query_string, $referer_query );

			if ( isset( $referer_query['post'] ) ) {
				$post_id = absint( $referer_query['post'] );
				if ( $post_id ) {
					return $post_id;
				}
			}

			if ( isset( $referer_query['postId'] ) ) {
				$post_id = absint( $referer_query['postId'] );
				if ( $post_id ) {
					return $post_id;
				}
			}
		}
	}

	return 0;
}

/**
 * REST query filter.
 *
 * @param array           $args REST query args.
 * @param WP_REST_Request $request REST request.
 * @return array
 */
function qle_filter_rest_query_vars( $args, $request ) {
	$post_id = qle_get_rest_request_post_id( $request );
	$post = $post_id ? get_post( $post_id ) : null;

	$query_like = array();
	$can_check_param_presence = method_exists( $request, 'has_param' );
	foreach ( qle_get_custom_query_keys() as $param_key ) {
		if ( $can_check_param_presence && ! $request->has_param( $param_key ) ) {
			continue;
		}
		$query_like[ $param_key ] = $request->get_param( $param_key );
	}

	return qle_apply_query_rules( array_merge( $args, $query_like ), $post );
}

/**
 * Register REST filters for public post types.
 */
function qle_register_rest_filters() {
	$post_types = get_post_types( array( 'public' => true ), 'objects' );
	foreach ( $post_types as $post_type ) {
		add_filter( "rest_{$post_type->name}_query", 'qle_filter_rest_query_vars', 10, 2 );
	}
}
add_action( 'wp_loaded', 'qle_register_rest_filters', 20 );

/**
 * Apply custom SQL ordering.
 *
 * @param string   $orderby Current ORDER BY.
 * @param WP_Query $query   Current query.
 * @return string
 */
function qle_posts_orderby( $orderby, $query ) {
	global $wpdb;

	$order_rules = $query->get( 'qle_order_rules' );
	if ( is_array( $order_rules ) && ! empty( $order_rules ) ) {
		$order_sql_parts = array();
		foreach ( $order_rules as $rule ) {
			if ( ! is_array( $rule ) || empty( $rule['by'] ) ) {
				continue;
			}
			$by = $rule['by'];
			$dir = isset( $rule['dir'] ) && in_array( $rule['dir'], array( 'ASC', 'DESC' ), true ) ? $rule['dir'] : 'DESC';
			switch ( $by ) {
				case 'menu_order':
					$order_sql_parts[] = "{$wpdb->posts}.menu_order {$dir}";
					break;
				case 'title':
					$order_sql_parts[] = "{$wpdb->posts}.post_title {$dir}";
					break;
				case 'date':
					$order_sql_parts[] = "{$wpdb->posts}.post_date {$dir}";
					break;
				case 'modified':
					$order_sql_parts[] = "{$wpdb->posts}.post_modified {$dir}";
					break;
				case 'author':
					$order_sql_parts[] = "{$wpdb->posts}.post_author {$dir}";
					break;
				case 'rand':
					$order_sql_parts[] = 'RAND()';
					break;
				case 'comment_count':
					$order_sql_parts[] = "{$wpdb->posts}.comment_count {$dir}";
					break;
				case 'tags':
					$order_sql_parts[] = "(SELECT COUNT(*) FROM {$wpdb->term_relationships} qle_tr WHERE qle_tr.object_id = {$wpdb->posts}.ID) {$dir}";
					break;
				case 'views':
					$order_sql_parts[] = "(SELECT CAST(qle_pm.meta_value AS UNSIGNED) FROM {$wpdb->postmeta} qle_pm WHERE qle_pm.post_id = {$wpdb->posts}.ID AND qle_pm.meta_key = 'views_count' LIMIT 1) {$dir}";
					break;
				case 'title_length':
					$order_sql_parts[] = "CHAR_LENGTH({$wpdb->posts}.post_title) {$dir}";
					break;
				case 'content_length':
					$order_sql_parts[] = "CHAR_LENGTH({$wpdb->posts}.post_content) {$dir}";
					break;
			}
		}

		if ( ! empty( $order_sql_parts ) ) {
			return implode( ', ', $order_sql_parts );
		}
	}

	return $orderby;
}
add_filter( 'posts_orderby', 'qle_posts_orderby', 10, 2 );

/**
 * Apply custom length filtering.
 *
 * @param string   $where Current WHERE clause.
 * @param WP_Query $query Current query.
 * @return string
 */
function qle_posts_where( $where, $query ) {
	global $wpdb;

	$length_filters = $query->get( 'qle_length_filters' );
	$length_conditions = array();
	if ( is_array( $length_filters ) ) {
		foreach ( $length_filters as $length_filter ) {
			if ( ! is_array( $length_filter ) || empty( $length_filter['column'] ) ) {
				continue;
			}
			$length_column = $length_filter['column'];
			if ( ! in_array( $length_column, array( 'post_title', 'post_excerpt', 'post_content' ), true ) ) {
				continue;
			}
			$clause_parts = array();
			if ( isset( $length_filter['min'] ) && null !== $length_filter['min'] && '' !== $length_filter['min'] ) {
				$clause_parts[] = $wpdb->prepare( "CHAR_LENGTH({$wpdb->posts}.{$length_column}) >= %d", (int) $length_filter['min'] );
			}
			if ( isset( $length_filter['max'] ) && null !== $length_filter['max'] && '' !== $length_filter['max'] ) {
				$clause_parts[] = $wpdb->prepare( "CHAR_LENGTH({$wpdb->posts}.{$length_column}) <= %d", (int) $length_filter['max'] );
			}
			if ( ! empty( $clause_parts ) ) {
				$length_conditions[] = '(' . implode( ' AND ', $clause_parts ) . ')';
			}
		}
	}

	if ( ! empty( $length_conditions ) ) {
		$where .= ' AND (' . implode( ' AND ', $length_conditions ) . ')';
	}

	$keyword_exclude = $query->get( 'qle_keyword_exclude' );
	if ( is_string( $keyword_exclude ) ) {
		$keyword_exclude = trim( $keyword_exclude );
		if ( '' !== $keyword_exclude ) {
			$keyword_like = '%' . $wpdb->esc_like( $keyword_exclude ) . '%';
			$where .= $wpdb->prepare(
				" AND ({$wpdb->posts}.post_title NOT LIKE %s AND {$wpdb->posts}.post_excerpt NOT LIKE %s AND {$wpdb->posts}.post_content NOT LIKE %s)",
				$keyword_like,
				$keyword_like,
				$keyword_like
			);
		}
	}

	return $where;
}
add_filter( 'posts_where', 'qle_posts_where', 10, 2 );

/**
 * Enqueue editor script.
 */
function qle_enqueue_block_editor_assets() {
	$script_path = __DIR__ . '/query-loop-extended.js';
	$script_version = file_exists( $script_path ) ? (string) filemtime( $script_path ) : '1.0';

	wp_enqueue_script(
		'query-loop-extended',
		plugins_url( 'query-loop-extended.js', __FILE__ ),
		array( 'wp-blocks', 'wp-block-editor', 'wp-components', 'wp-element', 'wp-hooks', 'wp-data', 'wp-core-data', 'wp-i18n' ),
		$script_version,
		true
	);

	if ( function_exists( 'wp_set_script_translations' ) ) {
		wp_set_script_translations( 'query-loop-extended', 'query-loop-extended' );
	}
}
add_action( 'enqueue_block_editor_assets', 'qle_enqueue_block_editor_assets' );

/**
 * Counts post views for anonymous visitors.
 *
 * @return void
 */
function qle_count_post_views() {
	if ( ! is_single() || is_user_logged_in() ) {
		return;
	}

	global $post;
	if ( ! $post || ! isset( $post->ID ) ) {
		return;
	}

	$views = get_post_meta( $post->ID, 'views_count', true );
	if ( '' === $views ) {
		update_post_meta( $post->ID, 'views_count', 1 );
		return;
	}

	update_post_meta( $post->ID, 'views_count', (int) $views + 1 );
}
add_action( 'wp', 'qle_count_post_views' );
