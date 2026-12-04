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
 * Build the CSS variables used by a slider.
 *
 * @param array $attributes Block attributes.
 * @return array
 */
function pts_get_slider_styles( $attributes ) {
	$gap           = isset( $attributes['ptsGap'] ) ? max( 0, min( 96, (int) $attributes['ptsGap'] ) ) : 24;
	$slides        = isset( $attributes['ptsSlides'] ) ? max( 1, min( 6, (int) $attributes['ptsSlides'] ) ) : 3;
	$slides_tablet = isset( $attributes['ptsSlidesTablet'] ) ? max( 1, min( 6, (int) $attributes['ptsSlidesTablet'] ) ) : 2;
	$slides_mobile = isset( $attributes['ptsSlidesMobile'] ) ? max( 1, min( 6, (int) $attributes['ptsSlidesMobile'] ) ) : 1;

	$slide_width = static function ( $count ) use ( $gap ) {
		$percentage = 100 / $count;
		$subtract   = $gap * ( $count - 1 ) / $count;

		return sprintf( 'calc(%.6f%% - %.6fpx)', $percentage, $subtract );
	};

	return array(
		'--pts-gap'                => $gap . 'px',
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
	$processor->add_class( 'pts-slider--align-' . sanitize_html_class( $attributes['ptsAlignment'] ?? 'start' ) );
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
	$processor->set_attribute( 'data-pts-image-ratio', sanitize_key( $attributes['ptsImageRatio'] ?? 'auto' ) );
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
	$editor_file = $base_path . 'editor.js';

	wp_enqueue_style( 'post-template-slider' );
	wp_enqueue_script(
		'post-template-slider-editor',
		$base_url . 'editor.js',
		array( 'wp-blocks', 'wp-block-editor', 'wp-components', 'wp-compose', 'wp-data', 'wp-element', 'wp-hooks', 'wp-i18n' ),
		(string) filemtime( $editor_file ),
		true
	);

	if ( function_exists( 'wp_set_script_translations' ) ) {
		wp_set_script_translations( 'post-template-slider-editor', 'post-template-slider', plugin_dir_path( __FILE__ ) . 'languages' );
	}
}
add_action( 'enqueue_block_editor_assets', 'pts_enqueue_editor_assets' );

