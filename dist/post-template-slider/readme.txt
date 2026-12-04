=== Post Template Slider ===
Contributors: Mark Honeychurch
Tags: blocks, query loop, post template, slider, carousel
Requires at least: 6.2
Tested up to: 7.1.5
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Turns the Query Loop Post Template block into a responsive post slider without a build step.

== Description ==

Post Template Slider adds a **Post Slider** panel to the Post Template block used inside Query Loop. Existing Post Template child blocks remain fully editable, so titles, excerpts, images, metadata and buttons use WordPress' normal block formatting.

Features:

* Native WordPress controls for colors, gradients, typography, alignment, spacing, block gap, borders, radius, shadow and dimensions
* Separate desktop, tablet and mobile slide counts
* Equal-height slides
* Arrow and dot navigation
* Side or below-slide arrows
* Looping, autoplay, reduced-motion support and hover/focus pause
* Touch scrolling, mouse dragging and keyboard navigation
* Accessible labels for the carousel and navigation controls
* Dependency-free frontend script and plain CSS
* Works with Query Loop Extended or a standard core Query Loop

== Installation ==

1. Upload the `post-template-slider` directory to `/wp-content/plugins/`.
2. Activate **Post Template Slider** in WordPress.
3. Insert a Query Loop, select its Post Template block and enable **Post Slider** in the sidebar.
4. Use the normal **Styles** and **Dimensions** panels to format the slider container. Configure individual slide content by styling the existing child blocks.

== Frequently Asked Questions ==

= Does this replace the Query Loop? =

No. The Query Loop selects posts and the Post Template lays out the repeated post markup. This plugin changes only that template's presentation.

= Does it work with Query Loop Extended? =

Yes. The plugins are independent and can be activated together.

= Does it require Node, npm or a build process? =

No. The editor and frontend code is distributed as plain JavaScript and CSS.

== Changelog ==

= 1.0.0 =
* Initial release.

