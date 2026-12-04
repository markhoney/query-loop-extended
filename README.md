# Query Loop Extended Monorepo

This repository contains two WordPress plugins, each in its own plugin folder.

## Repository layout

- `plugins/query-loop-extended/`  
  Main Query Loop Extended plugin.
- `plugins/post-template-slider/`  
  Post Template Slider companion plugin.
- `scripts/`  
  Local development, sync, seeding, verification and packaging helpers.
- `dist/`  
  Generated zip artifacts and staged plugin contents.

## Plugin packaging

Build distributable zip files:

```bash
node scripts/package-plugin.mjs
node scripts/package-post-template-slider.mjs
```

Outputs:

- `dist/query-loop-extended.zip`
- `dist/post-template-slider.zip`

## Local sync and showcase verification (Query Loop Extended)

Create a local `.env` with:

- `PATH` = WP Studio site folder
- `PORT` = local site port
- `PASSWORD` = admin application password

Then run:

```bash
node scripts/sync-plugin.mjs
node scripts/sync-post-template-slider.mjs
node scripts/seed-test-content.mjs
node scripts/create-preview-pages.mjs
node scripts/verify-test-pages.mjs
```

## Typical release flow

1. Make plugin changes in `plugins/<plugin-slug>/`
2. Package:
   - `node scripts/package-plugin.mjs`
   - `node scripts/package-post-template-slider.mjs`
3. Validate generated zip files in `dist/`

