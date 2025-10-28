=== Query Loop Extended ===
Contributors: honeychurch
Tags: blocks, query loop, filtering, gutenberg, editor
Requires at least: 5.8
Tested up to: 6.4
Requires PHP: 7.4
Stable tag: 1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Extends the Query Loop block to allow for much more extensive filtering and ordering of posts.

== Description ==

Query Loop Extended is a powerful WordPress plugin that enhances the default Query Loop block by adding advanced filtering and sorting capabilities. It allows users to create more sophisticated post queries directly in the block editor.

= Key Features =

* **Relationship Filtering**: Show children, siblings, or parent posts
* **Content Matching**: Filter by same author, category, or tags
* **Pod Relationships**: Support for Pods plugin relationships
* **Date Range Filtering**: Filter posts by date ranges relative to current post or date
* **Advanced Ordering**: Order by views, matching tags, and more
* **Current Post Exclusion**: Automatically exclude the current post from results

= Use Cases =

* Show related posts with the same categories or tags
* Display child pages of the current page
* List sibling posts in a hierarchical structure
* Filter posts by date ranges (e.g., posts from the last 6 months)
* Order posts by popularity (view count)
* Create "related content" sections

= Block Editor Integration =

The plugin adds a new "Query Loop Extended" block to the block editor with an intuitive interface for configuring all filtering options. All settings are available in the block sidebar for easy access.

== Installation ==

1. Upload the plugin files to `/wp-content/plugins/query-loop-extended/`
2. Activate the plugin through the 'Plugins' screen in WordPress
3. Use the 'Query Loop Extended' block in the block editor

== Frequently Asked Questions ==

= What WordPress version is required? =

This plugin requires WordPress 5.8 or higher, as it extends the Query Loop block which was introduced in that version.

= Does this work with the classic editor? =

No, this plugin is designed specifically for the block editor (Gutenberg) and extends the Query Loop block functionality.

= Can I use this with custom post types? =

Yes, the plugin works with all public post types, including custom post types.

= Does this affect performance? =

The plugin is optimized for performance and only adds filtering logic when the extended Query Loop block is used.

= Is this compatible with other plugins? =

Yes, the plugin is designed to work alongside other plugins and themes. It specifically integrates with the Pods plugin for relationship filtering.

== Screenshots ==

1. Query Loop Extended block in the editor
2. Filtering options in the block sidebar
3. Date range configuration panel
4. Ordering options

== Changelog ==

= 1.0 =
* Initial release
* Basic query filtering functionality
* Block editor integration
* View counting feature
* Relationship filtering (children, siblings, parent)
* Content matching (author, category, tags)
* Date range filtering
* Advanced ordering options

== Upgrade Notice ==

= 1.0 =
Initial release of Query Loop Extended.