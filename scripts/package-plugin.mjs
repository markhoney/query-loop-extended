#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const rootDir = process.cwd();
const fixturesPath = path.join(rootDir, 'scripts', 'test-pages.json');
const fixtures = JSON.parse(await fs.readFile(fixturesPath, 'utf8'));

const pluginSlug = fixtures?.plugin?.slug || 'query-loop-extended';
const pluginSourceDir = fixtures?.plugin?.sourceDir
	? path.join(rootDir, fixtures.plugin.sourceDir)
	: rootDir;
const pluginFiles = Array.isArray(fixtures?.plugin?.files) ? fixtures.plugin.files : [];

if (!pluginFiles.length) {
	throw new Error('No plugin files configured in scripts/test-pages.json (plugin.files).');
}

for (const relativePath of pluginFiles) {
	const absPath = path.join(pluginSourceDir, relativePath);
	try {
		await fs.access(absPath);
	} catch {
		throw new Error(`Missing plugin file: ${relativePath}`);
	}
}

const distDir = path.join(rootDir, 'dist');
const zipPath = path.join(distDir, `${pluginSlug}.zip`);

await fs.rm(path.join(distDir, pluginSlug), { recursive: true, force: true });
await fs.mkdir(distDir, { recursive: true });
await fs.rm(zipPath, { force: true });

const quotedZipPath = zipPath.replace(/'/g, "''");
const quotedSourceDir = pluginSourceDir.replace(/'/g, "''");
const quotedFiles = pluginFiles.map((file) => `'${file.replace(/'/g, "''")}'`).join(', ');
const zipScript = [
	`$sourceDir = '${quotedSourceDir}'`,
	`$zipPath = '${quotedZipPath}'`,
	`$files = @(${quotedFiles})`,
	'Add-Type -AssemblyName System.IO.Compression',
	'Add-Type -AssemblyName System.IO.Compression.FileSystem',
	'$archive = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)',
	'try { foreach ($file in $files) { $entryName = $file.Replace("\\", "/"); [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, (Join-Path $sourceDir $file), $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null } } finally { $archive.Dispose() }',
].join('; ');

const runner =
	process.platform === 'win32'
		? { command: 'powershell', args: ['-NoProfile', '-NonInteractive', '-Command', zipScript] }
		: null;

if (!runner) {
	throw new Error('Packaging is currently supported on Windows only. Run this script on Windows.');
}

const result = spawnSync(runner.command, runner.args, { stdio: 'inherit' });
if (result.status !== 0) {
	throw new Error(`Failed to create zip archive (exit code ${result.status}).`);
}

console.log(`Created ${zipPath}`);
