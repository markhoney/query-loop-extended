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

function decodeHtml(input) {
	return input
		.replace(/&#8217;/g, "'")
		.replace(/&#8220;/g, '"')
		.replace(/&#8221;/g, '"')
		.replace(/&#038;/g, '&')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#039;/g, "'")
		.trim();
}

function stripTags(input) {
	return decodeHtml(input.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
}

function extractTitlesFromExpected(segment) {
	const expectedListMatch = segment.match(/<ul[^>]*class="[^"]*qle-expected[^"]*"[^>]*>([\s\S]*?)<\/ul>/i);
	if (!expectedListMatch) {
		return [];
	}
	const liMatches = [...expectedListMatch[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
	return liMatches.map((m) => stripTags(m[1]));
}

function extractTitlesFromActual(segment) {
	const titleMatches = [...segment.matchAll(/<h[1-6][^>]*class="[^"]*wp-block-post-title[^"]*"[^>]*>([\s\S]*?)<\/h[1-6]>/gi)];
	return titleMatches.map((m) => stripTags(m[1]));
}

function arraysEqual(a, b) {
	if (a.length !== b.length) {
		return false;
	}
	for (let i = 0; i < a.length; i += 1) {
		if (a[i] !== b[i]) {
			return false;
		}
	}
	return true;
}

async function fetchHtml(url) {
	const res = await fetch(url);
	if (!res.ok) {
		throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
	}
	return res.text();
}

function collectTestIds(html) {
	const ids = [];
	const markerMatches = [...html.matchAll(/id="qle-test-([a-z0-9-]+)-start"/gi)];
	for (const match of markerMatches) {
		ids.push(match[1]);
	}
	return ids;
}

function extractSegment(html, id) {
	const startToken = `id="qle-test-${id}-start"`;
	const endToken = `id="qle-test-${id}-end"`;
	const startIndex = html.indexOf(startToken);
	if (startIndex === -1) {
		return null;
	}
	const endIndex = html.indexOf(endToken, startIndex);
	if (endIndex === -1) {
		return null;
	}
	return html.slice(startIndex, endIndex);
}

const args = parseArgs(process.argv.slice(2));
const env = await loadEnvFile('.env');
const port = args.port || env.PORT;
const siteUrl = args.siteUrl || env.SITE_URL || (port ? `http://localhost:${port}` : null);
const fixtures = JSON.parse(await fs.readFile(path.join('scripts', 'test-pages.json'), 'utf8'));

if (!siteUrl) {
	console.error('Missing site URL. Provide --siteUrl or PORT/SITE_URL in .env');
	process.exit(1);
}

const normalizedSiteUrl = siteUrl.replace(/\/+$/, '');
const urlChecks = [
	{
		url: `${normalizedSiteUrl}${fixtures.routes.pageTests}`,
		tests: fixtures.showcase.pageTests || [],
	},
	{
		url: `${normalizedSiteUrl}${fixtures.routes.postTests}`,
		tests: fixtures.showcase.postTests || [],
	},
];

const failures = [];
let passCount = 0;
for (const check of urlChecks) {
	const { url, tests } = check;
	const titlesById = new Map((tests || []).map((test) => [test.id, test.title]));
	console.log(`\nVerifying ${url}`);
	const html = await fetchHtml(url);
	const testIds = collectTestIds(html);
	if (!testIds.length) {
		failures.push({ url, id: '(none)', reason: 'No test markers found on page.' });
		console.log('FAIL (none)');
		console.log('  reason: No test markers found on page.');
		continue;
	}

	for (const id of testIds) {
		const segment = extractSegment(html, id);
		if (!segment) {
			failures.push({ url, id, reason: 'Could not extract test segment.' });
			console.log(`FAIL ${id}`);
			console.log('  reason: Could not extract test segment.');
			continue;
		}

		const expected = extractTitlesFromExpected(segment);
		const actual = extractTitlesFromActual(segment);
		const pass = arraysEqual(expected, actual);
		const title = titlesById.get(id) || '(untitled)';

		if (pass) {
			console.log(`PASS ${id} - ${title}`);
			passCount += 1;
		} else {
			console.log(`FAIL ${id} - ${title}`);
			console.log(`  expected: ${expected.join(' | ')}`);
			console.log(`  actual:   ${actual.join(' | ')}`);
			failures.push({
				url,
				id,
				reason: 'Expected titles and actual loop titles differ.',
				expected,
				actual,
			});
		}
	}
}

if (failures.length) {
	console.error(`\n${failures.length} test(s) failed. ${passCount} passed.`);
	for (const failure of failures) {
		console.error(`- ${failure.id} @ ${failure.url}`);
		console.error(`  reason: ${failure.reason}`);
		if (failure.expected && failure.actual) {
			console.error(`  expected: ${failure.expected.join(' | ')}`);
			console.error(`  actual:   ${failure.actual.join(' | ')}`);
		}
	}
	if (failures.some((failure) => failure.reason.includes('No test markers found'))) {
		console.error('Hint: run `node scripts/seed-test-content.mjs` to build/update the showcase test content.');
	}
	process.exit(1);
}

console.log(`\nAll showcase tests passed. ${passCount} passed.`);
