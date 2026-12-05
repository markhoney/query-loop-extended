<?php
/**
 * Plugin Name: Post Template Slider
 * Description: Turns a Query Loop Post Template block into a responsive, accessible slider.
 * Version: 1.0.0
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: Mark Honeychurch
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: post-template-slider
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Enable native block supports on the server for Post Template.
 *
 * @param array  $args Block type arguments.
 * @param string $name Block type name.
 * @return array
 */
function pts_register_post_template_supports( $args, $name ) {
	if ( 'core/post-template' !== $name ) {
		return $args;
	}

	$supports = isset( $args['supports'] ) && is_array( $args['supports'] ) ? $args['supports'] : array();
	$args['supports'] = array_replace_recursive(
		$supports,
		array(
			'align'      => true,
			'anchor'     => true,
			'shadow'     => true,
			'color'      => array(
				'background' => true,
				'gradients'  => true,
				'link'       => true,
				'text'       => true,
			),
			'border'     => array(
				'color'  => true,
				'radius' => true,
				'style'  => true,
				'width'  => true,
			),
			'dimensions' => array(
				'minHeight' => true,
			),
			'spacing'    => array(
				'blockGap' => true,
				'margin'   => true,
				'padding'  => true,
			),
			'typography' => array(
				'fontSize'       => true,
				'letterSpacing'  => true,
				'lineHeight'     => true,
				'textAlign'      => true,
				'textDecoration' => true,
				'textTransform'  => true,
			),
		)
	);

	return $args;
}
add_filter( 'register_block_type_args', 'pts_register_post_template_supports', 8, 2 );

/**
 * Build the CSS variables used by a slider.
 *
 * @param array $attributes Block attributes.
 * @return array
 */
function pts_get_slider_styles( $attributes ) {
	$slides        = isset( $attributes['ptsSlides'] ) ? max( 1, min( 6, (int) $attributes['ptsSlides'] ) ) : 3;
	$slides_tablet = isset( $attributes['ptsSlidesTablet'] ) ? max( 1, min( 6, (int) $attributes['ptsSlidesTablet'] ) ) : 2;
	$slides_mobile = isset( $attributes['ptsSlidesMobile'] ) ? max( 1, min( 6, (int) $attributes['ptsSlidesMobile'] ) ) : 1;

	$slide_width = static function ( $count ) {
		if ( 1 === $count ) {
			return '100%';
		}

		$gaps = array_fill( 0, $count - 1, 'var(--wp--style--block-gap, 24px)' );
		return sprintf( 'calc((100%% - %s) / %d)', implode( ' - ', $gaps ), $count );
	};

	return array(
		'--pts-slide-width'        => $slide_width( $slides ),
		'--pts-slide-width-tablet' => $slide_width( $slides_tablet ),
		'--pts-slide-width-mobile' => $slide_width( $slides_mobile ),
	);
}

/**
 * Add slider markup and settings to a Post Template block.
 *
 * @param string $block_content Rendered block.
 * @param array  $block         Parsed block.
 * @return string
 */
function pts_render_post_template( $block_content, $block ) {
	$attributes = isset( $block['attrs'] ) && is_array( $block['attrs'] ) ? $block['attrs'] : array();
	if ( empty( $attributes['ptsSlider'] ) ) {
		return $block_content;
	}

	$processor = new WP_HTML_Tag_Processor( $block_content );
	if ( ! $processor->next_tag() ) {
		return $block_content;
	}

	$style_variables = pts_get_slider_styles( $attributes );
	$current_style   = (string) $processor->get_attribute( 'style' );
	$style_parts     = array();
	foreach ( $style_variables as $property => $value ) {
		$style_parts[] = $property . ':' . $value;
	}
	$processor->set_attribute( 'style', trim( $current_style . ';' . implode( ';', $style_parts ), ';' ) );
	$processor->add_class( 'pts-slider' );
	$processor->add_class( ! empty( $attributes['ptsEqualHeight'] ) ? 'pts-slider--equal-height' : 'pts-slider--natural-height' );
	$processor->add_class( 'pts-slider--arrows-' . sanitize_html_class( $attributes['ptsArrowPosition'] ?? 'sides' ) );
	$processor->set_attribute( 'data-pts-slider', 'true' );
	$processor->set_attribute( 'data-pts-loop', ! empty( $attributes['ptsLoop'] ) ? 'true' : 'false' );
	$processor->set_attribute( 'data-pts-autoplay', ! empty( $attributes['ptsAutoplay'] ) ? 'true' : 'false' );
	$processor->set_attribute( 'data-pts-delay', (string) max( 1000, min( 30000, (int) ( $attributes['ptsAutoplayDelay'] ?? 5000 ) ) ) );
	$processor->set_attribute( 'data-pts-speed', (string) max( 100, min( 2000, (int) ( $attributes['ptsSpeed'] ?? 400 ) ) ) );
	$processor->set_attribute( 'data-pts-arrows', ! empty( $attributes['ptsArrows'] ) ? 'true' : 'false' );
	$processor->set_attribute( 'data-pts-dots', ! empty( $attributes['ptsDots'] ) ? 'true' : 'false' );
	$processor->set_attribute( 'data-pts-pause-hover', ! empty( $attributes['ptsPauseOnHover'] ) ? 'true' : 'false' );
	$processor->set_attribute( 'data-pts-draggable', ! empty( $attributes['ptsDraggable'] ) ? 'true' : 'false' );
	$processor->set_attribute( 'data-pts-arrow-style', sanitize_key( $attributes['ptsArrowStyle'] ?? 'round' ) );
	$processor->set_attribute( 'aria-roledescription', 'carousel' );

	wp_enqueue_style( 'post-template-slider' );
	wp_enqueue_script( 'post-template-slider' );

	return $processor->get_updated_html();
}
add_filter( 'render_block_core/post-template', 'pts_render_post_template', 10, 2 );

/**
 * Register frontend and editor assets.
 *
 * @return void
 */
function pts_register_assets() {
	$base_url    = plugin_dir_url( __FILE__ );
	$base_path   = plugin_dir_path( __FILE__ );
	$style_file  = $base_path . 'post-template-slider.css';
	$script_file = $base_path . 'post-template-slider.js';

	wp_register_style(
		'post-template-slider',
		$base_url . 'post-template-slider.css',
		array(),
		(string) filemtime( $style_file )
	);

	wp_register_script(
		'post-template-slider',
		$base_url . 'post-template-slider.js',
		array(),
		(string) filemtime( $script_file ),
		true
	);

	wp_localize_script(
		'post-template-slider',
		'postTemplateSlider',
		array(
			'previous' => __( 'Previous slide', 'post-template-slider' ),
			'next'     => __( 'Next slide', 'post-template-slider' ),
			'slide'    => __( 'Go to slide %d', 'post-template-slider' ),
			'carousel' => __( 'Posts slider', 'post-template-slider' ),
		)
	);
}
add_action( 'init', 'pts_register_assets' );

/**
 * Enqueue editor assets and shared styles.
 *
 * @return void
 */
function pts_enqueue_editor_assets() {
	$base_url   = plugin_dir_url( __FILE__ );
	$base_path  = plugin_dir_path( __FILE__ );
	$editor_file = $base_path . 'post-template-slider-editor.js';

	wp_enqueue_script(
		'post-template-slider-editor',
		$base_url . 'post-template-slider-editor.js',
		array( 'wp-blocks', 'wp-block-editor', 'wp-components', 'wp-compose', 'wp-data', 'wp-element', 'wp-hooks', 'wp-i18n' ),
		(string) filemtime( $editor_file ),
		true
	);

	if ( function_exists( 'wp_set_script_translations' ) ) {
		wp_set_script_translations( 'post-template-slider-editor', 'post-template-slider', plugin_dir_path( __FILE__ ) . 'languages' );
	}
}
add_action( 'enqueue_block_editor_assets', 'pts_enqueue_editor_assets' );

/**
 * Enqueue slider runtime and styles inside the block editor iframe.
 *
 * @return void
 */
function pts_enqueue_editor_canvas_assets() {
	if ( ! is_admin() ) {
		return;
	}

	wp_enqueue_style( 'post-template-slider' );
	wp_enqueue_script( 'post-template-slider' );
}
add_action( 'enqueue_block_assets', 'pts_enqueue_editor_canvas_assets' );

