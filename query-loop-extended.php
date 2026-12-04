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
 * Normalize an ID list to unique positive integers.
 *
 * @param array $ids ID list.
 * @return array
 */
function qle_normalize_ids( $ids ) {
	if ( ! is_array( $ids ) ) {
		return array();
	}
	return array_values( array_unique( array_filter( array_map( 'intval', $ids ) ) ) );
}

/**
 * Intersect two ID sets while preserving first-set order.
 *
 * @param array $left_ids  Left set.
 * @param array $right_ids Right set.
 * @return array
 */
function qle_intersect_ids( $left_ids, $right_ids ) {
	$left_ids  = qle_normalize_ids( $left_ids );
	$right_ids = qle_normalize_ids( $right_ids );
	if ( empty( $left_ids ) || empty( $right_ids ) ) {
		return array();
	}
	$right_lookup = array_fill_keys( $right_ids, true );
	$result       = array();
	foreach ( $left_ids as $id ) {
		if ( isset( $right_lookup[ $id ] ) ) {
			$result[] = $id;
		}
	}
	return $result;
}

/**
 * Build query keys from a single filter rule.
 *
 * @param array $rule Rule data.
 * @return array
 */
function qle_rule_to_query_patch( $rule ) {
	if ( ! is_array( $rule ) || empty( $rule['type'] ) ) {
		return array();
	}

	switch ( $rule['type'] ) {
		case 'relationship':
			return array(
				'relationship'        => isset( $rule['relationship'] ) ? (string) $rule['relationship'] : '',
				'relationship_intent' => isset( $rule['relationship_intent'] ) ? (string) $rule['relationship_intent'] : 'include',
			);
		case 'match':
			return array(
				'match'        => isset( $rule['match'] ) ? (string) $rule['match'] : '',
				'match_mode'   => isset( $rule['match_mode'] ) ? (string) $rule['match_mode'] : 'any',
				'match_intent' => isset( $rule['match_intent'] ) ? (string) $rule['match_intent'] : 'same',
			);
		case 'author':
			return array(
				'author'        => isset( $rule['author'] ) ? (string) $rule['author'] : '',
				'author_intent' => isset( $rule['author_intent'] ) ? (string) $rule['author_intent'] : 'include',
			);
		case 'keyword':
			return array(
				'search'         => isset( $rule['search'] ) ? (string) $rule['search'] : '',
				'keyword_intent' => isset( $rule['keyword_intent'] ) ? (string) $rule['keyword_intent'] : 'include',
			);
		case 'sticky':
			return array(
				'sticky_mode' => isset( $rule['sticky_mode'] ) ? (string) $rule['sticky_mode'] : '',
			);
		case 'pod_relationship':
			return array(
				'pod_relationship' => isset( $rule['pod_relationship'] ) ? (string) $rule['pod_relationship'] : '',
			);
		case 'exclude_current':
			return array(
				'exclude_current' => ! empty( $rule['exclude_current'] ),
			);
		case 'date':
			return array(
				'date_unit'      => isset( $rule['date_unit'] ) ? (string) $rule['date_unit'] : '',
				'date_range'     => isset( $rule['date_range'] ) ? (int) $rule['date_range'] : 1,
				'date_direction' => isset( $rule['date_direction'] ) ? (string) $rule['date_direction'] : 'within',
				'date_relative'  => isset( $rule['date_relative'] ) ? (string) $rule['date_relative'] : 'post',
				'date_posts'     => isset( $rule['date_posts'] ) ? (string) $rule['date_posts'] : 'post_date',
			);
		case 'meta':
			return array(
				'meta_filters' => array(
					array(
						'key'     => isset( $rule['key'] ) ? (string) $rule['key'] : '',
						'compare' => isset( $rule['compare'] ) ? (string) $rule['compare'] : '=',
						'type'    => isset( $rule['meta_type'] ) ? (string) $rule['meta_type'] : 'CHAR',
						'value'   => isset( $rule['value'] ) ? (string) $rule['value'] : '',
					),
				),
			);
		case 'length':
			return array(
				'length_filters' => array(
					array(
						'field' => isset( $rule['field'] ) ? (string) $rule['field'] : 'title',
						'min'   => isset( $rule['min'] ) ? $rule['min'] : '',
						'max'   => isset( $rule['max'] ) ? $rule['max'] : '',
					),
				),
			);
	}

	return array();
}

/**
 * Apply grouped filter logic and set post__in accordingly.
 *
 * @param array|object $query Query vars.
 * @param WP_Post      $post  Current post.
 * @param array        $groups Filter groups.
 * @param string       $groups_relation Group relation (AND/OR).
 * @return array|object
 */
function qle_apply_filter_groups( $query, $post, $groups, $groups_relation ) {
	$post_type = qle_query_get( $query, 'post_type', qle_query_get( $query, 'postType', $post->post_type ) );
	if ( empty( $post_type ) ) {
		$post_type = $post->post_type;
	}
	$post_status = qle_query_get( $query, 'post_status', 'publish' );
	if ( empty( $post_status ) ) {
		$post_status = 'publish';
	}
	$base_args = array(
		'post_type'        => $post_type,
		'post_status'      => $post_status,
		'posts_per_page'   => -1,
		'fields'           => 'ids',
		'no_found_rows'    => true,
		'suppress_filters' => false,
	);
	$universe_ids = qle_normalize_ids( get_posts( $base_args ) );
	if ( empty( $universe_ids ) ) {
		return qle_query_set( $query, 'post__in', array( 0 ) );
	}

	$normalized_groups = array();
	foreach ( $groups as $group ) {
		if ( ! is_array( $group ) || empty( $group['rules'] ) || ! is_array( $group['rules'] ) ) {
			continue;
		}
		$rules = array();
		foreach ( $group['rules'] as $rule ) {
			if ( is_array( $rule ) && ! empty( $rule['type'] ) ) {
				$rules[] = $rule;
			}
		}
		if ( ! empty( $rules ) ) {
			$normalized_groups[] = array(
				'relation' => ( isset( $group['relation'] ) && 'OR' === strtoupper( (string) $group['relation'] ) ) ? 'OR' : 'AND',
				'rules'    => $rules,
			);
		}
	}

	if ( empty( $normalized_groups ) ) {
		return $query;
	}

	$group_ids_result = null;
	$groups_relation  = 'OR' === strtoupper( (string) $groups_relation ) ? 'OR' : 'AND';

	foreach ( $normalized_groups as $group ) {
		$rule_ids_result = null;

		foreach ( $group['rules'] as $rule ) {
			$rule_patch = qle_rule_to_query_patch( $rule );
			if ( empty( $rule_patch ) ) {
				continue;
			}

			$rule_query = array_merge( $base_args, $rule_patch, array( 'qle_skip_filter_groups' => true ) );
			$rule_query = qle_apply_query_rules( $rule_query, $post );
			$rule_ids   = qle_normalize_ids( get_posts( $rule_query ) );

			if ( null === $rule_ids_result ) {
				$rule_ids_result = $rule_ids;
			} elseif ( 'OR' === $group['relation'] ) {
				$rule_ids_result = qle_normalize_ids( array_merge( $rule_ids_result, $rule_ids ) );
			} else {
				$rule_ids_result = qle_intersect_ids( $rule_ids_result, $rule_ids );
			}
		}

		if ( null === $rule_ids_result ) {
			continue;
		}

		if ( null === $group_ids_result ) {
			$group_ids_result = $rule_ids_result;
		} elseif ( 'OR' === $groups_relation ) {
			$group_ids_result = qle_normalize_ids( array_merge( $group_ids_result, $rule_ids_result ) );
		} else {
			$group_ids_result = qle_intersect_ids( $group_ids_result, $rule_ids_result );
		}
	}

	if ( null === $group_ids_result ) {
		return $query;
	}

	$query = qle_query_set( $query, 'post__in', ! empty( $group_ids_result ) ? $group_ids_result : array( 0 ) );
	$query = qle_query_set( $query, 'relationship', '' );
	$query = qle_query_set( $query, 'match', '' );
	$query = qle_query_set( $query, 'author', '' );
	$query = qle_query_set( $query, 'search', '' );
	$query = qle_query_set( $query, 'sticky_mode', '' );
	$query = qle_query_set( $query, 'pod_relationship', '' );
	$query = qle_query_set( $query, 'exclude_current', false );
	$query = qle_query_set( $query, 'date_unit', '' );
	$query = qle_query_set( $query, 'meta_filters', array() );
	$query = qle_query_set( $query, 'length_filters', array() );

	return $query;
}

/**
 * Applies filtering rules to query vars.
 *
 * @param array|object $query Query vars.
 * @param WP_Post      $post  Current post.
 * @return array|object
 */
function qle_apply_query_rules( $query, $post ) {
	$skip_filter_groups = qle_query_get( $query, 'qle_skip_filter_groups', false );
	if ( ! $skip_filter_groups ) {
		$filter_groups = qle_normalize_array_value( qle_query_get( $query, 'filter_groups', array() ) );
		if ( ! empty( $filter_groups ) ) {
			$query = qle_apply_filter_groups( $query, $post, $filter_groups, qle_query_get( $query, 'filter_groups_relation', 'AND' ) );
		}
	}

	$author_intent = qle_query_get( $query, 'author_intent', 'include' );
	if ( 'only' === $author_intent ) {
		$author_intent = 'include';
	}
	if ( 'exclude' !== $author_intent ) {
		$author_intent = 'include';
	}
	$author_value = qle_query_get( $query, 'author', '' );
	if ( 'exclude' === $author_intent && '' !== $author_value && null !== $author_value ) {
		$author_ids = array();
		if ( is_array( $author_value ) ) {
			$author_ids = $author_value;
		} else {
			$author_ids = explode( ',', (string) $author_value );
		}
		$author_ids = array_values( array_unique( array_filter( array_map( 'intval', $author_ids ) ) ) );
		if ( ! empty( $author_ids ) ) {
			$author_not_in = qle_query_get( $query, 'author__not_in', array() );
			if ( ! is_array( $author_not_in ) ) {
				$author_not_in = array();
			}
			$author_not_in = array_values( array_unique( array_merge( array_map( 'intval', $author_not_in ), $author_ids ) ) );
			$query = qle_query_set( $query, 'author__not_in', $author_not_in );
			$query = qle_query_set( $query, 'author', '' );
		}
	}

	$relationship = qle_query_get( $query, 'relationship', '' );
	$relationship_intent = qle_query_get( $query, 'relationship_intent', 'include' );
	if ( 'exclude' !== $relationship_intent ) {
		$relationship_intent = 'include';
	}
	switch ( $relationship ) {
		case 'children':
			if ( 'exclude' === $relationship_intent ) {
				$children_ids = get_posts(
					array(
						'fields'         => 'ids',
						'post_type'      => qle_query_get( $query, 'post_type', qle_query_get( $query, 'postType', $post->post_type ) ),
						'post_parent'    => $post->ID,
						'post_status'    => 'publish',
						'posts_per_page' => -1,
					)
				);
				if ( ! empty( $children_ids ) ) {
					$existing_not_in = qle_query_get( $query, 'post__not_in', array() );
					if ( ! is_array( $existing_not_in ) ) {
						$existing_not_in = array();
					}
					$query = qle_query_set( $query, 'post__not_in', array_values( array_unique( array_merge( $existing_not_in, array_map( 'intval', $children_ids ) ) ) ) );
				}
			} else {
				$query = qle_query_set( $query, 'post_parent', $post->ID );
			}
			break;
		case 'siblings':
			$parent_id = wp_get_post_parent_id( $post->ID );
			if ( $parent_id ) {
				if ( 'exclude' === $relationship_intent ) {
					$sibling_ids = get_posts(
						array(
							'fields'         => 'ids',
							'post_type'      => qle_query_get( $query, 'post_type', qle_query_get( $query, 'postType', $post->post_type ) ),
							'post_parent'    => $parent_id,
							'post_status'    => 'publish',
							'posts_per_page' => -1,
						)
					);
					if ( ! empty( $sibling_ids ) ) {
						$existing_not_in = qle_query_get( $query, 'post__not_in', array() );
						if ( ! is_array( $existing_not_in ) ) {
							$existing_not_in = array();
						}
						$query = qle_query_set( $query, 'post__not_in', array_values( array_unique( array_merge( $existing_not_in, array_map( 'intval', $sibling_ids ) ) ) ) );
					}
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

	$keyword_search = qle_query_get( $query, 'search', qle_query_get( $query, 's', '' ) );
	if ( is_string( $keyword_search ) ) {
		$keyword_search = trim( $keyword_search );
	} else {
		$keyword_search = '';
	}
	$keyword_intent = qle_query_get( $query, 'keyword_intent', 'include' );
	if ( 'exclude' !== $keyword_intent ) {
		$keyword_intent = 'include';
	}
	if ( '' !== $keyword_search ) {
		if ( 'exclude' === $keyword_intent ) {
			$query = qle_query_set( $query, 'qle_keyword_exclude', $keyword_search );
			$query = qle_query_set( $query, 'search', '' );
			$query = qle_query_set( $query, 's', '' );
		} else {
			$query = qle_query_set( $query, 's', $keyword_search );
		}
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
	$valid_compares = array( '=', '!=', '>', '>=', '<', '<=', 'LIKE', 'NOT LIKE', 'EXISTS', 'NOT EXISTS' );
	$valid_types = array( 'CHAR', 'NUMERIC', 'DATE', 'DATETIME', 'TIME' );
	$meta_filters = qle_normalize_array_value( qle_query_get( $query, 'meta_filters', array() ) );
	if ( empty( $meta_filters ) && ! empty( $meta_key ) ) {
		$meta_filters[] = array(
			'key'     => $meta_key,
			'compare' => qle_query_get( $query, 'meta_filter_compare', '=' ),
			'type'    => qle_query_get( $query, 'meta_filter_type', 'CHAR' ),
			'value'   => qle_query_get( $query, 'meta_filter_value', '' ),
		);
	}

	$normalized_meta_filters = array();
	foreach ( $meta_filters as $meta_filter ) {
		if ( ! is_array( $meta_filter ) ) {
			continue;
		}

		$filter_key = isset( $meta_filter['key'] ) ? trim( (string) $meta_filter['key'] ) : '';
		if ( '' === $filter_key ) {
			continue;
		}

		$filter_compare = isset( $meta_filter['compare'] ) ? strtoupper( (string) $meta_filter['compare'] ) : '=';
		if ( ! in_array( $filter_compare, $valid_compares, true ) ) {
			$filter_compare = '=';
		}

		$filter_type = isset( $meta_filter['type'] ) ? strtoupper( (string) $meta_filter['type'] ) : 'CHAR';
		if ( ! in_array( $filter_type, $valid_types, true ) ) {
			$filter_type = 'CHAR';
		}

		$normalized_clause = array(
			'key'     => $filter_key,
			'compare' => $filter_compare,
			'type'    => $filter_type,
		);
		if ( ! in_array( $filter_compare, array( 'EXISTS', 'NOT EXISTS' ), true ) ) {
			$normalized_clause['value'] = isset( $meta_filter['value'] ) ? (string) $meta_filter['value'] : '';
		}
		$normalized_meta_filters[] = $normalized_clause;
		$query = qle_add_meta_query_clause( $query, $normalized_clause );
	}
	if ( ! empty( $normalized_meta_filters ) ) {
		$query = qle_query_set( $query, 'qle_meta_filters', $normalized_meta_filters );
	}

	$valid_length_fields = array(
		'title'   => 'post_title',
		'excerpt' => 'post_excerpt',
		'content' => 'post_content',
	);
	$length_filters = qle_normalize_array_value( qle_query_get( $query, 'length_filters', array() ) );
	$length_field = qle_query_get( $query, 'length_field', '' );
	$length_min = qle_query_get( $query, 'length_min', '' );
	$length_max = qle_query_get( $query, 'length_max', '' );
	if ( empty( $length_filters ) && isset( $valid_length_fields[ $length_field ] ) ) {
		$length_filters[] = array(
			'field' => $length_field,
			'min'   => $length_min,
			'max'   => $length_max,
		);
	}

	$normalized_length_filters = array();
	foreach ( $length_filters as $length_filter ) {
		if ( ! is_array( $length_filter ) || ! isset( $length_filter['field'] ) ) {
			continue;
		}
		$field_key = (string) $length_filter['field'];
		if ( ! isset( $valid_length_fields[ $field_key ] ) ) {
			continue;
		}
		$min_value = isset( $length_filter['min'] ) && '' !== $length_filter['min'] && null !== $length_filter['min'] ? max( 0, absint( $length_filter['min'] ) ) : null;
		$max_value = isset( $length_filter['max'] ) && '' !== $length_filter['max'] && null !== $length_filter['max'] ? max( 0, absint( $length_filter['max'] ) ) : null;
		if ( null === $min_value && null === $max_value ) {
			continue;
		}
		$normalized_length_filters[] = array(
			'column' => $valid_length_fields[ $field_key ],
			'min'    => $min_value,
			'max'    => $max_value,
		);
	}
	if ( ! empty( $normalized_length_filters ) ) {
		$query = qle_query_set( $query, 'qle_length_filters', $normalized_length_filters );
		$length_relation = strtoupper( (string) qle_query_get( $query, 'length_filters_relation', 'AND' ) );
		$query = qle_query_set( $query, 'qle_length_filters_relation', 'OR' === $length_relation ? 'OR' : 'AND' );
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

	$order_rules = qle_normalize_array_value( qle_query_get( $query, 'order_rules', array() ) );
	if ( empty( $order_rules ) ) {
		$order_by = (string) qle_query_get( $query, 'orderBy', '' );
		if ( '' !== $order_by ) {
			$order_rules[] = array(
				'by'  => $order_by,
				'dir' => (string) qle_query_get( $query, 'order', 'desc' ),
			);
		}
	}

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
	$qle_keys        = array( 'author_intent', 'relationship', 'relationship_intent', 'match', 'match_mode', 'match_intent', 'keyword_intent', 'sticky_mode', 'meta_filter_key', 'meta_filter_compare', 'meta_filter_value', 'meta_filter_type', 'meta_filters', 'meta_filters_relation', 'length_field', 'length_min', 'length_max', 'length_filters', 'length_filters_relation', 'filter_groups', 'filter_groups_relation', 'pod_relationship', 'exclude_current', 'date_unit', 'date_range', 'date_direction', 'date_relative', 'date_posts', 'orderBy', 'order_rules' );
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
		'author_intent'  => $request->get_param( 'author_intent' ),
		'relationship'    => $request->get_param( 'relationship' ),
		'relationship_intent' => $request->get_param( 'relationship_intent' ),
		'match'           => $request->get_param( 'match' ),
		'match_mode'      => $request->get_param( 'match_mode' ),
		'match_intent'    => $request->get_param( 'match_intent' ),
		'keyword_intent'  => $request->get_param( 'keyword_intent' ),
		'sticky_mode'     => $request->get_param( 'sticky_mode' ),
		'meta_filter_key' => $request->get_param( 'meta_filter_key' ),
		'meta_filter_compare' => $request->get_param( 'meta_filter_compare' ),
		'meta_filter_value' => $request->get_param( 'meta_filter_value' ),
		'meta_filter_type' => $request->get_param( 'meta_filter_type' ),
		'meta_filters'   => $request->get_param( 'meta_filters' ),
		'meta_filters_relation' => $request->get_param( 'meta_filters_relation' ),
		'length_field'    => $request->get_param( 'length_field' ),
		'length_min'      => $request->get_param( 'length_min' ),
		'length_max'      => $request->get_param( 'length_max' ),
		'length_filters'  => $request->get_param( 'length_filters' ),
		'length_filters_relation' => $request->get_param( 'length_filters_relation' ),
		'filter_groups'   => $request->get_param( 'filter_groups' ),
		'filter_groups_relation' => $request->get_param( 'filter_groups_relation' ),
		'pod_relationship'=> $request->get_param( 'pod_relationship' ),
		'exclude_current' => $request->get_param( 'exclude_current' ),
		'date_unit'       => $request->get_param( 'date_unit' ),
		'date_range'      => $request->get_param( 'date_range' ),
		'date_direction'  => $request->get_param( 'date_direction' ),
		'date_relative'   => $request->get_param( 'date_relative' ),
		'date_posts'      => $request->get_param( 'date_posts' ),
		'orderBy'         => $request->get_param( 'orderBy' ),
		'order_rules'     => $request->get_param( 'order_rules' ),
	);

	$merged = array_merge( $args, $query_like );
	$merged = qle_apply_query_rules( $merged, $post );

	unset(
		$merged['author_intent'],
		$merged['relationship'],
		$merged['relationship_intent'],
		$merged['match'],
		$merged['match_mode'],
		$merged['match_intent'],
		$merged['keyword_intent'],
		$merged['sticky_mode'],
		$merged['meta_filter_key'],
		$merged['meta_filter_compare'],
		$merged['meta_filter_value'],
		$merged['meta_filter_type'],
		$merged['meta_filters'],
		$merged['meta_filters_relation'],
		$merged['length_field'],
		$merged['length_min'],
		$merged['length_max'],
		$merged['length_filters'],
		$merged['length_filters_relation'],
		$merged['filter_groups'],
		$merged['filter_groups_relation'],
		$merged['pod_relationship'],
		$merged['exclude_current'],
		$merged['date_unit'],
		$merged['date_range'],
		$merged['date_direction'],
		$merged['date_relative'],
		$merged['date_posts'],
		$merged['order_rules']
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
		$relation = strtoupper( (string) $query->get( 'qle_length_filters_relation', 'AND' ) );
		if ( 'OR' !== $relation ) {
			$relation = 'AND';
		}
		$where .= ' AND (' . implode( " {$relation} ", $length_conditions ) . ')';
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
		array( 'wp-blocks', 'wp-block-editor', 'wp-components', 'wp-element', 'wp-hooks', 'wp-data', 'wp-core-data' ),
		$script_version,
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
