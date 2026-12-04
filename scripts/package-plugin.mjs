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
const stageDir = path.join(distDir, pluginSlug);
const zipPath = path.join(distDir, `${pluginSlug}.zip`);

await fs.rm(stageDir, { recursive: true, force: true });
await fs.mkdir(stageDir, { recursive: true });
await fs.rm(zipPath, { force: true });

for (const relativePath of pluginFiles) {
	const sourcePath = path.join(pluginSourceDir, relativePath);
	const targetPath = path.join(stageDir, relativePath);
	await fs.mkdir(path.dirname(targetPath), { recursive: true });
	await fs.copyFile(sourcePath, targetPath);
}

const quotedZipPath = zipPath.replace(/'/g, "''");
const quotedStageDir = stageDir.replace(/'/g, "''");
const zipScript = [
	`$stageDir = '${quotedStageDir}'`,
	`$zipPath = '${quotedZipPath}'`,
	'Add-Type -AssemblyName System.IO.Compression.FileSystem',
	'if (Test-Path $zipPath) { Remove-Item $zipPath -Force }',
	'[System.IO.Compression.ZipFile]::CreateFromDirectory($stageDir, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)',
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
