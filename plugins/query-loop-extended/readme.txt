=== Query Loop Extended ===
Contributors: Mark Honeychurch
Tags: blocks, query loop, gutenberg, related posts
Requires at least: 5.8
Tested up to: 7.1.5
Requires PHP: 7.4
Stable tag: 1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Extends the Query Loop block with extra filtering and ordering controls.

== Description ==

Query Loop Extended adds advanced filtering and sorting controls to the core Query Loop block so you can build related-content and contextual post lists directly in the editor.

Features:

* Filter Groups UI (AND groups/rules) with a rule-first model
* Rule types: Relationship, Match, Author, Keyword, Sticky, Pod Relationship, Current Post, Date Range, Meta, Length
* Matching filters (author, category, tag) with Same/Different intent and Any/All matching for category and tag
* Meta key/value filtering with comparator and value type controls
* Length filtering for title, excerpt, and content
* Sort Rules UI with ordered precedence (`Sort by`, then `Then by`)
* Ordering by standard fields, tag-count, views, and length-based fields
* Optional Pods relationship field support

Architecture notes:

* The plugin stores custom query behavior in `query.filter_groups` and `query.order_rules`.
* Backend application is rule-driven (no legacy flat filter-field read path).
* Group/rule composition is designed for native/fast backend query execution.

== Installation ==

1. Upload the plugin files to `/wp-content/plugins/query-loop-extended/`.
2. Activate the plugin through the **Plugins** screen in WordPress.
3. Insert a native **Query Loop** block and enable **Query Loop Extended** in the block sidebar.
4. (Optional) Insert **Query Loop Extended** from the inserter as a preconfigured variation.

== Frequently Asked Questions ==

= Does this work with the Classic Editor? =

No. This plugin extends the block editor Query Loop block.

= Does it support custom post types? =

Yes. The REST query filter is registered for all public post types.

== Screenshots ==

1. Filter groups panel with mixed rule types.
2. Sort rules panel with drag/drop ordering.
3. Frontend Query Loop result using grouped filters and multi-sort.

== Development / WP Studio Quick Sync ==

Create a local `.env` with:

- `PATH` = WP Studio site folder
- `PORT` = local site port
- `PASSWORD` = admin application password

Run the helpers in this order:

`node scripts/sync-plugin.mjs`

`node scripts/seed-test-content.mjs`

`node scripts/verify-test-pages.mjs`

Test fixtures are defined in:

`scripts/test-pages.json`

The verifier prints each test as it runs:

- `PASS <test-id> - <test-title>`
- `FAIL <test-id> - <test-title>`

CLI flags still override `.env` if needed, for example:

`node scripts/sync-plugin.mjs --sitePath="C:\path\to\studio\site" --port=8881 --appPassword="xxxx xxxx xxxx xxxx xxxx xxxx"`

`node scripts/seed-test-content.mjs --port=8881 --appPassword="xxxx xxxx xxxx xxxx xxxx xxxx"`

If seeding feels slow, you can skip simulated view hits:

`node scripts/seed-test-content.mjs --skipViewHits=true`

Create a distributable plugin zip:

`node scripts/package-plugin.mjs`

== Changelog ==

= 1.0 =
* Initial release.
