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

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(text) {
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#039;');
}

function toBase64(input) {
	return Buffer.from(input, 'utf8').toString('base64');
}

function queryString(params = {}) {
	const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
	if (!entries.length) {
		return '';
	}
	const search = new URLSearchParams();
	for (const [key, value] of entries) {
		search.set(key, String(value));
	}
	return `?${search.toString()}`;
}

function buildQueryLoopBlock(test) {
	const attrs = {
		namespace: 'honeychurch/query-loop-extended',
		query: test.query,
	};
	return [
		`<!-- wp:query ${JSON.stringify(attrs)} -->`,
		'<div class="wp-block-query">',
		'<!-- wp:post-template -->',
		'<!-- wp:post-title {"isLink":false} /-->',
		'<!-- /wp:post-template -->',
		'</div>',
		'<!-- /wp:query -->',
	].join('\n');
}

function buildExpectedList(titles) {
	return [
		'<!-- wp:html -->',
		'<ul class="qle-expected">',
		...titles.map((title) => `<li>${escapeHtml(title)}</li>`),
		'</ul>',
		'<!-- /wp:html -->',
	].join('\n');
}

function buildTestSection(test) {
	return [
		`<!-- wp:paragraph --><p id="qle-test-${test.id}-start"></p><!-- /wp:paragraph -->`,
		`<!-- wp:heading {"level":3} --><h3>${escapeHtml(test.title)}</h3><!-- /wp:heading -->`,
		`<!-- wp:paragraph --><p>${escapeHtml(test.description)}</p><!-- /wp:paragraph -->`,
		buildExpectedList(test.expectedTitles),
		buildQueryLoopBlock(test),
		`<!-- wp:paragraph --><p id="qle-test-${test.id}-end"></p><!-- /wp:paragraph -->`,
	].join('\n\n');
}

function buildShowcaseContent(title, tests) {
	return [
		`<!-- wp:heading {"level":2} --><h2>${escapeHtml(title)}</h2><!-- /wp:heading -->`,
		'<!-- wp:paragraph --><p>Each section shows expected titles first, then a live Query Loop Extended result.</p><!-- /wp:paragraph -->',
		...tests.map((test) => buildTestSection(test)),
	].join('\n\n');
}

function findUserByIdentity(users, username, email) {
	return users.find((user) => {
		const slug = (user.slug || '').toLowerCase();
		const userEmail = (user.email || '').toLowerCase();
		return slug === username.toLowerCase() || userEmail === email.toLowerCase();
	});
}

function normalizeBaseUrl(baseUrl) {
	return baseUrl.replace(/\/+$/, '');
}

function createApiClient({ baseUrl, username, password }) {
	const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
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
			const detail = typeof data === 'string' ? data : JSON.stringify(data);
			throw new Error(`${method} ${url} failed: ${response.status} ${response.statusText} ${detail}`);
		}

		return data;
	};
}

async function ensureTerm(api, taxonomyPath, term) {
	const found = await api('GET', taxonomyPath, undefined, { slug: term.slug, _fields: 'id,name,slug', per_page: 1 });
	if (Array.isArray(found) && found.length) {
		return found[0];
	}
	return api('POST', taxonomyPath, { name: term.name, slug: term.slug });
}

async function ensureUser(api, user) {
	const users = await api('GET', '/wp-json/wp/v2/users', undefined, {
		search: user.username,
		per_page: 100,
		context: 'edit',
		_fields: 'id,slug,email,name',
	});
	const existing = findUserByIdentity(users, user.username, user.email);
	if (existing) {
		return existing;
	}

	try {
		return await api('POST', '/wp-json/wp/v2/users', {
			username: user.username,
			name: user.name,
			email: user.email,
			password: user.password,
			roles: user.roles,
		});
	} catch (error) {
		const retryUsers = await api('GET', '/wp-json/wp/v2/users', undefined, {
			search: user.username,
			per_page: 100,
			context: 'edit',
			_fields: 'id,slug,email,name',
		});
		const retryExisting = findUserByIdentity(retryUsers, user.username, user.email);
		if (retryExisting) {
			return retryExisting;
		}
		throw error;
	}
}

async function findBySlug(api, typePath, slug) {
	const items = await api('GET', typePath, undefined, {
		slug,
		per_page: 1,
		_fields: 'id,slug,link,title,parent',
		context: 'edit',
	});
	if (Array.isArray(items) && items.length) {
		return items[0];
	}
	return null;
}

async function createOrRead(api, typePath, slug, body) {
	const existing = await findBySlug(api, typePath, slug);
	if (existing) {
		return { item: existing, created: false };
	}
	const created = await api('POST', typePath, body);
	return { item: created, created: true };
}

function isInternalServerError(error) {
	const message = error instanceof Error ? error.message : String(error);
	return message.includes(' failed: 500 ') || message.includes('internal_server_error');
}

async function incrementViews(baseUrl, link, count, delayMs = 0) {
	const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
	const postUrl = link.startsWith('http') ? link : `${normalizedBaseUrl}/${link.replace(/^\/+/, '')}`;
	for (let i = 0; i < count; i += 1) {
		const url = `${postUrl}${postUrl.includes('?') ? '&' : '?'}qle-hit=${i + 1}`;
		await fetch(url, { method: 'GET', redirect: 'follow' });
		if ((i + 1) % 5 === 0 || i + 1 === count) {
			console.log(`  progress: ${i + 1}/${count}`);
		}
		if (delayMs > 0) {
			await sleep(delayMs);
		}
	}
}

const args = parseArgs(process.argv.slice(2));
const env = await loadEnvFile('.env');
const fixtures = JSON.parse(await fs.readFile(path.join('scripts', 'test-pages.json'), 'utf8'));

const port = args.port || env.PORT;
const siteUrl = args.siteUrl || env.SITE_URL || (port ? `http://localhost:${port}` : null);
const username = args.username || env.USERNAME || 'admin';
const password = args.appPassword || args.password || env.PASSWORD || env.APP_PASSWORD;
const skipViewHits = args.skipViewHits === 'true' || env.SKIP_VIEW_HITS === 'true';
const viewHitDelayMs = Number(args.viewHitDelayMs || env.VIEW_HIT_DELAY_MS || 0);

if (!siteUrl) {
	console.error('Missing site URL. Provide --siteUrl or PORT/SITE_URL in .env');
	process.exit(1);
}
if (!password) {
	console.error('Missing application password. Provide --appPassword or PASSWORD/APP_PASSWORD in .env');
	process.exit(1);
}

const api = createApiClient({ baseUrl: siteUrl, username, password });
const pageTestsContent = buildShowcaseContent('QLE Page Relationship Tests', fixtures.showcase.pageTests);
const postTestsContent = buildShowcaseContent('QLE Post Filter/Order Tests', fixtures.showcase.postTests);
const pageTargetKey = fixtures.showcase.pageTargetKey;
const postTargetKey = fixtures.showcase.postTargetKey;

const categoryByKey = new Map();
for (const category of fixtures.seed.categories) {
	const term = await ensureTerm(api, '/wp-json/wp/v2/categories', category);
	categoryByKey.set(category.key, term.id);
	console.log(`Category ready: ${category.slug}`);
}

const tagByKey = new Map();
for (const tag of fixtures.seed.tags) {
	const term = await ensureTerm(api, '/wp-json/wp/v2/tags', tag);
	tagByKey.set(tag.key, term.id);
	console.log(`Tag ready: ${tag.slug}`);
}

const userByKey = new Map();
for (const user of fixtures.seed.users) {
	const seededUser = await ensureUser(api, user);
	userByKey.set(user.key, seededUser.id);
	console.log(`User ready: ${user.username}`);
}

const pageByKey = new Map();
for (const page of fixtures.seed.pages) {
	const parentId = page.parentKey ? pageByKey.get(page.parentKey) : 0;
	const pageBody = {
		title: page.title,
		slug: page.slug,
		status: page.status,
		parent: parentId || 0,
		menu_order: page.menuOrder ?? 0,
	};
	if (page.key === pageTargetKey) {
		pageBody.content = pageTestsContent;
	}
	const { item, created } = await createOrRead(api, '/wp-json/wp/v2/pages', page.slug, pageBody);
	let finalPage = item;
	if (!created) {
		const updateBody = {
			title: page.title,
			status: page.status,
			parent: parentId || 0,
			menu_order: page.menuOrder ?? 0,
		};
		if (page.key === pageTargetKey) {
			updateBody.content = pageTestsContent;
		}

		try {
			finalPage = await api('POST', `/wp-json/wp/v2/pages/${item.id}`, updateBody);
			console.log(`Updated page: ${page.slug}`);
		} catch (error) {
			if (page.key !== pageTargetKey || !isInternalServerError(error)) {
				throw error;
			}
			console.warn(`Warning: update failed for ${page.slug}; recreating page to apply showcase content.`);
			await api('DELETE', `/wp-json/wp/v2/pages/${item.id}`, undefined, { force: true });
			finalPage = await api('POST', '/wp-json/wp/v2/pages', pageBody);
			console.log(`Recreated page: ${page.slug}`);
		}
	}
	pageByKey.set(page.key, finalPage.id);
	console.log(`${created ? 'Created' : 'Found'} page: ${page.slug}`);
}

const postByKey = new Map();
for (const post of fixtures.seed.posts) {
	const postBody = {
		title: post.title,
		slug: post.slug,
		status: post.status,
		author: userByKey.get(post.authorKey),
		categories: (post.categories || []).map((key) => categoryByKey.get(key)).filter(Boolean),
		tags: (post.tags || []).map((key) => tagByKey.get(key)).filter(Boolean),
		date: post.date,
	};
	if (post.key === postTargetKey) {
		postBody.content = postTestsContent;
	}
	const { item, created } = await createOrRead(api, '/wp-json/wp/v2/posts', post.slug, postBody);
	let finalPost = item;
	if (post.key === postTargetKey && !created) {
		try {
			await api('POST', `/wp-json/wp/v2/posts/${item.id}`, {
				content: postTestsContent,
				status: 'publish',
			});
			console.log(`Updated post: ${post.slug}`);
		} catch (error) {
			if (!isInternalServerError(error)) {
				throw error;
			}
			console.warn(`Warning: update failed for ${post.slug}; recreating post to apply showcase content.`);
			await api('DELETE', `/wp-json/wp/v2/posts/${item.id}`, undefined, { force: true });
			finalPost = await api('POST', '/wp-json/wp/v2/posts', postBody);
			console.log(`Recreated post: ${post.slug}`);
		}
	}
	postByKey.set(post.key, { id: finalPost.id, link: finalPost.link });
	console.log(`${created ? 'Created' : 'Found'} post: ${post.slug}`);
}

if (skipViewHits) {
	console.log('Skipping view hit simulation (--skipViewHits=true).');
} else {
	for (const post of fixtures.seed.posts) {
		if (!post.viewHits || post.key === postTargetKey) {
			continue;
		}
		const postRecord = postByKey.get(post.key);
		if (!postRecord || !postRecord.link) {
			continue;
		}
		console.log(`Applying ${post.viewHits} view hits: ${post.slug}`);
		await incrementViews(siteUrl, postRecord.link, post.viewHits, Number.isFinite(viewHitDelayMs) ? viewHitDelayMs : 0);
		console.log(`Applied ${post.viewHits} view hits: ${post.slug}`);
	}
}

const normalizedSiteUrl = normalizeBaseUrl(siteUrl);
console.log('\nSeed complete.');
console.log(`Page tests URL: ${normalizedSiteUrl}${fixtures.routes.pageTests}`);
console.log(`Post tests URL: ${normalizedSiteUrl}${fixtures.routes.postTests}`);
