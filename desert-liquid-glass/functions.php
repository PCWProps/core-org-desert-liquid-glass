<?php
/**
 * Desert Liquid Glass Theme functions and definitions
 *
 * @link https://developer.wordpress.org/themes/basics/theme-functions/
 *
 * @package Desert Liquid Glass
 * @since 1.0.0
 */

/**
 * Define Constants
 */
define( 'CHILD_THEME_DESERT_LIQUID_GLASS_VERSION', '1.1.0' );

/**
 * Enqueue styles
 */
function child_enqueue_styles() {

	wp_enqueue_style( 'desert-liquid-glass-theme-css', get_stylesheet_directory_uri() . '/style.css', array('astra-theme-css'), CHILD_THEME_DESERT_LIQUID_GLASS_VERSION, 'all' );
	wp_enqueue_style( 'dlg-tokens', get_stylesheet_directory_uri() . '/dlg.css', array( 'desert-liquid-glass-theme-css' ), CHILD_THEME_DESERT_LIQUID_GLASS_VERSION );
	wp_enqueue_style( 'dlg-panels', get_stylesheet_directory_uri() . '/panels.css', array( 'dlg-tokens' ), CHILD_THEME_DESERT_LIQUID_GLASS_VERSION );
}

add_action( 'wp_enqueue_scripts', 'child_enqueue_styles', 15 );
