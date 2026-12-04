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

function asBool(value) {
	return value === true || value === 'true' || value === '1' || value === 1;
}

function toBase64(input) {
	return Buffer.from(input, 'utf8').toString('base64');
}

async function listFilesRecursive(baseDir, relativeDir = '') {
	const dirPath = path.join(baseDir, relativeDir);
	const entries = await fs.readdir(dirPath, { withFileTypes: true });
	const files = [];
	for (const entry of entries) {
		const relPath = path.join(relativeDir, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await listFilesRecursive(baseDir, relPath)));
		} else {
			files.push(relPath);
		}
	}
	return files;
}

async function activatePluginIfConfigured({ baseUrl, username, password, pluginId }) {
	if (!baseUrl || !username || !password) {
		console.log('Skipping plugin activation (missing site URL or credentials).');
		return;
	}

	const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
	const endpoint = `${normalizedBaseUrl}/wp-json/wp/v2/plugins/${encodeURIComponent(pluginId)}`;
	const authHeader = `Basic ${toBase64(`${username}:${password}`)}`;

	const getRes = await fetch(endpoint, {
		headers: {
			Authorization: authHeader,
			Accept: 'application/json',
		},
	});

	if (getRes.status === 404) {
		console.warn('Plugin endpoint not available on this site; skipping activation.');
		return;
	}

	if (!getRes.ok) {
		const body = await getRes.text();
		console.warn(`Plugin status check failed (${getRes.status}): ${body}`);
		return;
	}

	const plugin = await getRes.json();
	if (plugin.status === 'active') {
		console.log(`Plugin already active: ${pluginId}`);
		return;
	}

	const postRes = await fetch(endpoint, {
		method: 'POST',
		headers: {
			Authorization: authHeader,
			'Content-Type': 'application/json',
			Accept: 'application/json',
		},
		body: JSON.stringify({ status: 'active' }),
	});

	if (!postRes.ok) {
		const body = await postRes.text();
		console.warn(`Plugin activation failed (${postRes.status}): ${body}`);
		return;
	}

	console.log(`Activated plugin: ${pluginId}`);
}

const args = parseArgs(process.argv.slice(2));
const env = await loadEnvFile('.env');

const sitePath = args.sitePath || env.PATH || env.SITE_PATH;
if (!sitePath) {
	console.error('Missing site path. Provide --sitePath or PATH/SITE_PATH in .env');
	process.exit(1);
}

const pluginSlug = 'post-template-slider';
const pluginId = 'post-template-slider/post-template-slider';
const sourceDir = path.resolve(path.join('plugins', pluginSlug));
const targetDir = path.join(sitePath, 'wp-content', 'plugins', pluginSlug);
const dryRun = asBool(args.dryRun);

await fs.access(sourceDir);
const pluginFiles = await listFilesRecursive(sourceDir);

if (dryRun) {
	console.log(`[dry-run] Would sync files to ${targetDir}`);
	for (const rel of pluginFiles) {
		console.log(`[dry-run] ${rel}`);
	}
	process.exit(0);
}

await fs.mkdir(targetDir, { recursive: true });
for (const rel of pluginFiles) {
	const sourcePath = path.join(sourceDir, rel);
	const targetPath = path.join(targetDir, rel);
	await fs.mkdir(path.dirname(targetPath), { recursive: true });
	await fs.copyFile(sourcePath, targetPath);
	console.log(`Synced ${rel}`);
}

const port = args.port || env.PORT;
const baseUrl = args.siteUrl || env.SITE_URL || (port ? `http://localhost:${port}` : null);
const username = args.username || env.USERNAME || 'admin';
const password = args.appPassword || args.password || env.PASSWORD || env.APP_PASSWORD;

await activatePluginIfConfigured({
	baseUrl,
	username,
	password,
	pluginId,
});

console.log('Post Template Slider sync complete.');

