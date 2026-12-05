#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';

function parseArgs(argv) {
	const parsed = {};
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (!arg.startsWith('--')) {
			continue;
		}
		if (arg.includes('=')) {
			const [rawKey, ...rest] = arg.slice(2).split('=');
			parsed[rawKey] = rest.join('=');
			continue;
		}
		const key = arg.slice(2);
		const next = argv[i + 1];
		if (!next || next.startsWith('--')) {
			parsed[key] = 'true';
		} else {
			parsed[key] = next;
			i += 1;
		}
	}
	return parsed;
}

async function loadEnvFile(filePath) {
	try {
		const raw = await fs.readFile(filePath, 'utf8');
		const parsed = {};
		for (const line of raw.split(/\r?\n/)) {
			const trimmed = line.trim();
			if (!trimmed || trimmed.startsWith('#')) {
				continue;
			}
			const eqIndex = trimmed.indexOf('=');
			if (eqIndex === -1) {
				continue;
			}
			const key = trimmed.slice(0, eqIndex).trim();
			let value = trimmed.slice(eqIndex + 1).trim();
			if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
				value = value.slice(1, -1);
			}
			parsed[key] = value;
		}
		return parsed;
	} catch (error) {
		if (error && error.code === 'ENOENT') {
			return {};
		}
		throw error;
	}
}

function toBase64(input) {
	return Buffer.from(input, 'utf8').toString('base64');
}

function queryString(params = {}) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null || value === '') {
			continue;
		}
		search.set(key, String(value));
	}
	const built = search.toString();
	return built ? `?${built}` : '';
}

function createApiClient({ baseUrl, username, password }) {
	const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
	const authHeader = `Basic ${toBase64(`${username}:${password}`)}`;

	return async function api(method, endpoint, body = undefined, params = undefined) {
		const url = `${normalizedBaseUrl}${endpoint}${queryString(params)}`;
		const response = await fetch(url, {
			method,
			headers: {
				Authorization: authHeader,
				Accept: 'application/json',
				...(body ? { 'Content-Type': 'application/json' } : {}),
			},
			body: body ? JSON.stringify(body) : undefined,
		});

		if (response.status === 204) {
			return null;
		}

		const text = await response.text();
		let data = null;
		if (text) {
			try {
				data = JSON.parse(text);
			} catch {
				data = text;
			}
		}

		if (!response.ok) {
			const details = typeof data === 'string' ? data : JSON.stringify(data);
			throw new Error(`${method} ${url} failed: ${response.status} ${response.statusText} ${details}`);
		}

		return data;
	};
}

function queryBlock(attrs, postTemplateAttrs = {}) {
	return [
		`<!-- wp:query ${JSON.stringify(attrs)} -->`,
		'<div class="wp-block-query">',
		`<!-- wp:post-template ${JSON.stringify(postTemplateAttrs)} -->`,
		'<!-- wp:group {"layout":{"type":"constrained"}} -->',
		'<div class="wp-block-group">',
		'<!-- wp:post-featured-image {"isLink":true} /-->',
		'<!-- wp:post-title {"isLink":true} /-->',
		'<!-- wp:post-excerpt /-->',
		'</div>',
		'<!-- /wp:group -->',
		'<!-- /wp:post-template -->',
		'<!-- wp:query-no-results -->',
		'<!-- wp:paragraph --><p>No posts found.</p><!-- /wp:paragraph -->',
		'<!-- /wp:query-no-results -->',
		'</div>',
		'<!-- /wp:query -->',
	].join('\n');
}

function buildCombinedPreviewContent() {
	const qleQueryAttrs = {
		qleEnabled: true,
		query: {
			perPage: 6,
			pages: 0,
			offset: 0,
			postType: 'post',
			order: 'desc',
			orderBy: 'date',
			author: '',
			search: '',
			exclude: [],
			sticky: '',
			inherit: false,
			filter_groups: [
				{
					relation: 'AND',
					rules: [
						{
							type: 'keyword',
							keyword_intent: 'include',
							search: 'QLE Suite',
						},
					],
				},
			],
			order_rules: [
				{ by: 'views', dir: 'desc' },
				{ by: 'date', dir: 'desc' },
			],
		},
	};

	const sliderQueryAttrs = {
		query: {
			perPage: 6,
			pages: 0,
			offset: 0,
			postType: 'post',
			order: 'desc',
			orderBy: 'date',
			author: '',
			search: '',
			exclude: [],
			sticky: '',
			inherit: false,
		},
	};

	const sliderPostTemplateAttrs = {
		ptsSlider: true,
		ptsSlides: 3,
		ptsSlidesTablet: 2,
		ptsSlidesMobile: 1,
		ptsEqualHeight: true,
		ptsArrows: true,
		ptsArrowPosition: 'sides',
		ptsArrowStyle: 'round',
		ptsDots: true,
		ptsLoop: true,
		ptsAutoplay: false,
		ptsAutoplayDelay: 5000,
		ptsPauseOnHover: true,
		ptsSpeed: 400,
		ptsDraggable: true,
	};

	const sliderSection = (title, description, attrs = {}) => [
		`<!-- wp:heading {"level":3} --><h3>${title}</h3><!-- /wp:heading -->`,
		`<!-- wp:paragraph --><p>${description}</p><!-- /wp:paragraph -->`,
		queryBlock(sliderQueryAttrs, { ...sliderPostTemplateAttrs, ...attrs }),
	].join('\n\n');

	return [
		'<!-- wp:heading {"level":2} --><h2>Query Loop Extended Preview</h2><!-- /wp:heading -->',
		'<!-- wp:paragraph --><p>Uses Query Loop Extended toggle with keyword filtering and view-based sorting.</p><!-- /wp:paragraph -->',
		queryBlock(qleQueryAttrs),
		'<!-- wp:separator -->\n<hr class="wp-block-separator has-alpha-channel-opacity"/>\n<!-- /wp:separator -->',
		'<!-- wp:heading {"level":2} --><h2>Post Template Slider Preview</h2><!-- /wp:heading -->',
		'<!-- wp:paragraph --><p>Multiple slider configurations to verify navigation, dots, motion, and drag behavior.</p><!-- /wp:paragraph -->',
		sliderSection(
			'Default slider',
			'Slides: 3 desktop / 2 tablet / 1 mobile, arrows + dots, side arrow layout.',
		),
		sliderSection(
			'Below arrows + square',
			'Arrows below, square buttons, loop disabled.',
			{ ptsArrowPosition: 'below', ptsArrowStyle: 'square', ptsLoop: false },
		),
		sliderSection(
			'Dots only',
			'No arrows, dots enabled, draggable disabled.',
			{ ptsArrows: false, ptsDots: true, ptsDraggable: false },
		),
		sliderSection(
			'Autoplay only',
			'No arrows or dots, autoplay every 2500ms.',
			{ ptsArrows: false, ptsDots: false, ptsAutoplay: true, ptsAutoplayDelay: 2500 },
		),
	].join('\n\n');
}

async function upsertPage(api, { title, slug, content }) {
	const existing = await api('GET', '/wp-json/wp/v2/pages', undefined, {
		slug,
		per_page: 1,
		context: 'edit',
		_fields: 'id,slug,link',
	});

	if (Array.isArray(existing) && existing.length) {
		const page = existing[0];
		const updated = await api('POST', `/wp-json/wp/v2/pages/${page.id}`, {
			title,
			content,
			status: 'publish',
		});
		return { action: 'updated', link: updated.link };
	}

	const created = await api('POST', '/wp-json/wp/v2/pages', {
		title,
		slug,
		content,
		status: 'publish',
	});
	return { action: 'created', link: created.link };
}

const args = parseArgs(process.argv.slice(2));
const env = await loadEnvFile('.env');
const port = args.port || env.PORT;
const siteUrl = args.siteUrl || env.SITE_URL || (port ? `http://localhost:${port}` : null);
const username = args.username || env.USERNAME || 'admin';
const password = args.appPassword || args.password || env.PASSWORD || env.APP_PASSWORD;

if (!siteUrl) {
	console.error('Missing site URL. Provide --siteUrl or PORT/SITE_URL in .env');
	process.exit(1);
}
if (!password) {
	console.error('Missing application password. Provide --appPassword or PASSWORD/APP_PASSWORD in .env');
	process.exit(1);
}

const api = createApiClient({ baseUrl: siteUrl, username, password });
const previewContent = buildCombinedPreviewContent();

const combined = await upsertPage(api, {
	title: 'QLE + Post Slider Preview',
	slug: 'qle-post-slider-preview',
	content: previewContent,
});
console.log(`Preview page ${combined.action}: ${combined.link}`);
