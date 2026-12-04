#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const rootDir = process.cwd();
const pluginSlug = 'post-template-slider';
const sourceDir = path.join(rootDir, 'plugins', pluginSlug);
const distDir = path.join(rootDir, 'dist');
const stageDir = path.join(distDir, pluginSlug);
const zipPath = path.join(distDir, `${pluginSlug}.zip`);
const files = ['post-template-slider.php', 'post-template-slider.css', 'post-template-slider.js', 'post-template-slider-editor.js', 'readme.txt'];

for (const file of files) {
	await fs.access(path.join(sourceDir, file));
}

await fs.rm(stageDir, { recursive: true, force: true });
await fs.mkdir(stageDir, { recursive: true });
await fs.rm(zipPath, { force: true });

for (const file of files) {
	await fs.copyFile(path.join(sourceDir, file), path.join(stageDir, file));
}

if (process.platform !== 'win32') {
	throw new Error('Packaging is currently supported on Windows only. Run this script on Windows.');
}

const quotedStage = stageDir.replace(/'/g, "''");
const quotedZip = zipPath.replace(/'/g, "''");
const zipScript = [
	`$stageDir = '${quotedStage}'`,
	`$zipPath = '${quotedZip}'`,
	'Add-Type -AssemblyName System.IO.Compression.FileSystem',
	'[System.IO.Compression.ZipFile]::CreateFromDirectory($stageDir, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)',
].join('; ');
const result = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', zipScript], { stdio: 'inherit' });
if (result.status !== 0) {
	throw new Error(`Failed to create zip archive (exit code ${result.status}).`);
}

console.log(`Created ${zipPath}`);
