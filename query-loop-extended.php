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
$GLOBALS['namespace'] = QLE_NAMESPACE;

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
 * Append a clause to tax_query while preserving existing clauses.
 *
 * @param array|object $query Query vars.
 * @param array        $clause Tax query clause.
 * @return array|object
 */
function qle_add_tax_query_clause( $query, $clause ) {
	$tax_query = qle_query_get( $query, 'tax_query', array() );
	if ( ! is_array( $tax_query ) ) {
		$tax_query = array();
	}

	if ( empty( $tax_query ) ) {
		$tax_query = array( $clause );
	} else {
		$relation = isset( $tax_query['relation'] ) ? $tax_query['relation'] : 'AND';
		unset( $tax_query['relation'] );

		$merged = array( 'relation' => $relation );
		foreach ( $tax_query as $existing_clause ) {
			$merged[] = $existing_clause;
		}
		$merged[] = $clause;
		$tax_query = $merged;
	}

	return qle_query_set( $query, 'tax_query', $tax_query );
}

/**
 * Append a clause to meta_query while preserving existing clauses.
 *
 * @param array|object $query Query vars.
 * @param array        $clause Meta query clause.
 * @return array|object
 */
function qle_add_meta_query_clause( $query, $clause ) {
	$meta_query = qle_query_get( $query, 'meta_query', array() );
	if ( ! is_array( $meta_query ) ) {
		$meta_query = array();
	}

	if ( empty( $meta_query ) ) {
		$meta_query = array( $clause );
	} else {
		$relation = isset( $meta_query['relation'] ) ? $meta_query['relation'] : 'AND';
		unset( $meta_query['relation'] );

		$merged = array( 'relation' => $relation );
		foreach ( $meta_query as $existing_clause ) {
			$merged[] = $existing_clause;
		}
		$merged[] = $clause;
		$meta_query = $merged;
	}

	return qle_query_set( $query, 'meta_query', $meta_query );
}

/**
 * Applies filtering rules to query vars.
 *
 * @param array|object $query Query vars.
 * @param WP_Post      $post  Current post.
 * @return array|object
 */
function qle_apply_query_rules( $query, $post ) {
	$relationship = qle_query_get( $query, 'relationship', '' );
	switch ( $relationship ) {
		case 'children':
			$query = qle_query_set( $query, 'post_parent', $post->ID );
			break;
		case 'siblings':
			$parent_id = wp_get_post_parent_id( $post->ID );
			if ( $parent_id ) {
				$query = qle_query_set( $query, 'post_parent', $parent_id );
			}
			break;
		case 'parent':
			$parent_id = wp_get_post_parent_id( $post->ID );
			if ( $parent_id ) {
				$query = qle_query_set( $query, 'post__in', array( $parent_id ) );
			}
			break;
	}

	$match = qle_query_get( $query, 'match', '' );
	$match_mode = qle_query_get( $query, 'match_mode', 'any' );
	$match_intent = qle_query_get( $query, 'match_intent', 'same' );
	if ( 'all' !== $match_mode ) {
		$match_mode = 'any';
	}
	if ( 'different' !== $match_intent ) {
		$match_intent = 'same';
	}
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
						$query = qle_add_tax_query_clause(
							$query,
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
						$query = qle_add_tax_query_clause( $query, $or_clause );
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
						$query = qle_add_tax_query_clause(
							$query,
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
						$query = qle_add_tax_query_clause( $query, $or_clause );
					}
				} elseif ( 'all' === $match_mode ) {
					$query = qle_query_set( $query, 'tag__and', $tag_ids );
				} else {
					$query = qle_query_set( $query, 'tag__in', $tag_ids );
				}
			}
			break;
	}

	$sticky_mode = qle_query_get( $query, 'sticky_mode', '' );
	if ( in_array( $sticky_mode, array( 'only', 'exclude' ), true ) ) {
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
			$query = qle_query_set(
				$query,
				'post__not_in',
				array_values( array_unique( array_merge( $existing_not_in, $sticky_posts ) ) )
			);
		}
	}

	$meta_key = qle_query_get( $query, 'meta_filter_key', '' );
	if ( is_string( $meta_key ) ) {
		$meta_key = trim( $meta_key );
	}
	if ( ! empty( $meta_key ) ) {
		$meta_compare = strtoupper( (string) qle_query_get( $query, 'meta_filter_compare', '=' ) );
		$valid_compares = array( '=', '!=', '>', '>=', '<', '<=', 'LIKE', 'NOT LIKE', 'EXISTS', 'NOT EXISTS' );
		if ( ! in_array( $meta_compare, $valid_compares, true ) ) {
			$meta_compare = '=';
		}

		$meta_type = strtoupper( (string) qle_query_get( $query, 'meta_filter_type', 'CHAR' ) );
		$valid_types = array( 'CHAR', 'NUMERIC', 'DATE', 'DATETIME', 'TIME' );
		if ( ! in_array( $meta_type, $valid_types, true ) ) {
			$meta_type = 'CHAR';
		}

		$meta_clause = array(
			'key'     => $meta_key,
			'compare' => $meta_compare,
			'type'    => $meta_type,
		);

		if ( ! in_array( $meta_compare, array( 'EXISTS', 'NOT EXISTS' ), true ) ) {
			$meta_clause['value'] = (string) qle_query_get( $query, 'meta_filter_value', '' );
		}

		$query = qle_add_meta_query_clause( $query, $meta_clause );
	}

	$length_field = qle_query_get( $query, 'length_field', '' );
	$valid_length_fields = array(
		'title'   => 'post_title',
		'excerpt' => 'post_excerpt',
		'content' => 'post_content',
	);
	if ( isset( $valid_length_fields[ $length_field ] ) ) {
		$query = qle_query_set( $query, 'qle_length_field', $valid_length_fields[ $length_field ] );

		$length_min = qle_query_get( $query, 'length_min', '' );
		if ( '' !== $length_min && null !== $length_min ) {
			$query = qle_query_set( $query, 'qle_length_min', max( 0, absint( $length_min ) ) );
		}

		$length_max = qle_query_get( $query, 'length_max', '' );
		if ( '' !== $length_max && null !== $length_max ) {
			$query = qle_query_set( $query, 'qle_length_max', max( 0, absint( $length_max ) ) );
		}
	}

	$pod_relationship = qle_query_get( $query, 'pod_relationship', '' );
	if ( $pod_relationship && function_exists( 'pods' ) ) {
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
	}

	if ( qle_query_get( $query, 'exclude_current', false ) ) {
		$existing_not_in = qle_query_get( $query, 'post__not_in', array() );
		if ( ! is_array( $existing_not_in ) ) {
			$existing_not_in = array();
		}
		$existing_not_in[] = $post->ID;
		$query             = qle_query_set( $query, 'post__not_in', array_values( array_unique( $existing_not_in ) ) );
	}

	$date_unit = qle_query_get( $query, 'date_unit', '' );
	if ( $date_unit ) {
		$valid_units = array( 'day', 'week', 'month', 'year' );
		if ( in_array( $date_unit, $valid_units, true ) ) {
			$date_range     = max( 1, absint( qle_query_get( $query, 'date_range', 1 ) ) );
			$date_direction = qle_query_get( $query, 'date_direction', 'within' );
			$date_relative  = qle_query_get( $query, 'date_relative', 'post' );
			$date_posts     = qle_query_get( $query, 'date_posts', 'post_date' );

			$post_date     = $post->post_date;
			$post_modified = $post->post_modified;
			$today         = current_time( 'mysql' );

			$date_compare_to = 'post' === $date_relative ? $post_date : ( 'modified' === $date_relative ? $post_modified : $today );
			$date_earlier    = gmdate( 'Y-m-d H:i:s', strtotime( "{$date_compare_to} -{$date_range} {$date_unit}" ) );
			$date_later      = gmdate( 'Y-m-d H:i:s', strtotime( "{$date_compare_to} +{$date_range} {$date_unit}" ) );

			$date_query = array();
			if ( 'before' === $date_direction ) {
				$date_query[] = array(
					'column' => $date_posts,
					'after'  => $date_earlier,
					'before' => $date_compare_to,
				);
			} elseif ( 'after' === $date_direction ) {
				$date_query[] = array(
					'column' => $date_posts,
					'after'  => $date_compare_to,
					'before' => $date_later,
				);
			} else {
				$date_query[] = array(
					'column' => $date_posts,
					'after'  => $date_earlier,
					'before' => $date_later,
				);
			}

			$query = qle_query_set( $query, 'date_query', $date_query );
		}
	}

	$order_by = qle_query_get( $query, 'orderBy', '' );
	if ( 'views' === $order_by ) {
		$query = qle_query_set( $query, 'meta_key', 'views_count' );
		$query = qle_query_set( $query, 'orderby', 'meta_value_num' );
	} elseif ( 'tags' === $order_by ) {
		$query = qle_query_set( $query, 'qle_order_by_tags', true );
	} elseif ( 'title_length' === $order_by ) {
		$query = qle_query_set( $query, 'qle_order_by_length', 'post_title' );
	} elseif ( 'excerpt_length' === $order_by ) {
		$query = qle_query_set( $query, 'qle_order_by_length', 'post_excerpt' );
	} elseif ( 'content_length' === $order_by ) {
		$query = qle_query_set( $query, 'qle_order_by_length', 'post_content' );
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
	$qle_keys        = array( 'relationship', 'match', 'match_mode', 'match_intent', 'sticky_mode', 'meta_filter_key', 'meta_filter_compare', 'meta_filter_value', 'meta_filter_type', 'length_field', 'length_min', 'length_max', 'pod_relationship', 'exclude_current', 'date_unit', 'date_range', 'date_direction', 'date_relative', 'date_posts', 'orderBy' );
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
	if ( ! $post ) {
		return $query;
	}

	return qle_apply_query_rules( $query, $post );
}
add_filter( 'query_loop_block_query_vars', 'qle_filter_query_loop_vars', 10, 2 );

/**
 * REST query filter.
 *
 * @param array           $args REST query args.
 * @param WP_REST_Request $request REST request.
 * @return array
 */
function qle_filter_rest_query_vars( $args, $request ) {
	$post_id = absint( $request->get_param( 'post_id' ) );
	if ( ! $post_id ) {
		return $args;
	}

	$post = get_post( $post_id );
	if ( ! $post ) {
		return $args;
	}

	$query_like = array(
		'relationship'    => $request->get_param( 'relationship' ),
		'match'           => $request->get_param( 'match' ),
		'match_mode'      => $request->get_param( 'match_mode' ),
		'match_intent'    => $request->get_param( 'match_intent' ),
		'sticky_mode'     => $request->get_param( 'sticky_mode' ),
		'meta_filter_key' => $request->get_param( 'meta_filter_key' ),
		'meta_filter_compare' => $request->get_param( 'meta_filter_compare' ),
		'meta_filter_value' => $request->get_param( 'meta_filter_value' ),
		'meta_filter_type' => $request->get_param( 'meta_filter_type' ),
		'length_field'    => $request->get_param( 'length_field' ),
		'length_min'      => $request->get_param( 'length_min' ),
		'length_max'      => $request->get_param( 'length_max' ),
		'pod_relationship'=> $request->get_param( 'pod_relationship' ),
		'exclude_current' => $request->get_param( 'exclude_current' ),
		'date_unit'       => $request->get_param( 'date_unit' ),
		'date_range'      => $request->get_param( 'date_range' ),
		'date_direction'  => $request->get_param( 'date_direction' ),
		'date_relative'   => $request->get_param( 'date_relative' ),
		'date_posts'      => $request->get_param( 'date_posts' ),
		'orderBy'         => $request->get_param( 'orderBy' ),
	);

	$merged = array_merge( $args, $query_like );
	$merged = qle_apply_query_rules( $merged, $post );

	unset(
		$merged['relationship'],
		$merged['match'],
		$merged['match_mode'],
		$merged['match_intent'],
		$merged['sticky_mode'],
		$merged['meta_filter_key'],
		$merged['meta_filter_compare'],
		$merged['meta_filter_value'],
		$merged['meta_filter_type'],
		$merged['length_field'],
		$merged['length_min'],
		$merged['length_max'],
		$merged['pod_relationship'],
		$merged['exclude_current'],
		$merged['date_unit'],
		$merged['date_range'],
		$merged['date_direction'],
		$merged['date_relative'],
		$merged['date_posts']
	);

	return $merged;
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

	$length_column = $query->get( 'qle_order_by_length' );
	if ( $length_column && in_array( $length_column, array( 'post_title', 'post_excerpt', 'post_content' ), true ) ) {
		$order = strtoupper( (string) $query->get( 'order' ) );
		if ( ! in_array( $order, array( 'ASC', 'DESC' ), true ) ) {
			$order = 'DESC';
		}
		return "CHAR_LENGTH({$wpdb->posts}.{$length_column}) {$order}, {$wpdb->posts}.ID {$order}";
	}

	if ( $query->get( 'qle_order_by_tags' ) ) {
		return "COUNT({$wpdb->term_relationships}.object_id) DESC";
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

	$length_column = $query->get( 'qle_length_field' );
	if ( ! $length_column || ! in_array( $length_column, array( 'post_title', 'post_excerpt', 'post_content' ), true ) ) {
		return $where;
	}

	$length_min = $query->get( 'qle_length_min', null );
	$length_max = $query->get( 'qle_length_max', null );

	if ( null !== $length_min && '' !== $length_min ) {
		$where .= $wpdb->prepare( " AND CHAR_LENGTH({$wpdb->posts}.{$length_column}) >= %d", (int) $length_min );
	}
	if ( null !== $length_max && '' !== $length_max ) {
		$where .= $wpdb->prepare( " AND CHAR_LENGTH({$wpdb->posts}.{$length_column}) <= %d", (int) $length_max );
	}

	return $where;
}
add_filter( 'posts_where', 'qle_posts_where', 10, 2 );

/**
 * Enqueue editor script.
 */
function qle_enqueue_block_editor_assets() {
	wp_enqueue_script(
		'query-loop-extended',
		plugins_url( 'query-loop-extended.js', __FILE__ ),
		array( 'wp-blocks', 'wp-block-editor', 'wp-components', 'wp-element', 'wp-hooks' ),
		'1.0',
		true
	);
}
add_action( 'enqueue_block_editor_assets', 'qle_enqueue_block_editor_assets' );

/**
 * Counts post views for anonymous visitors.
 *
 * @return void
 */
function count_post_views() {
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
add_action( 'wp', 'count_post_views' );
