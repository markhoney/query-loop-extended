#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const rootDir = process.cwd();
const pluginSlug = 'post-template-slider';
const sourceDir = path.join(rootDir, 'plugins', pluginSlug);
const distDir = path.join(rootDir, 'dist');
const zipPath = path.join(distDir, `${pluginSlug}.zip`);
const files = ['post-template-slider.php', 'post-template-slider.css', 'post-template-slider.js', 'post-template-slider-editor.js', 'readme.txt'];

for (const file of files) {
	await fs.access(path.join(sourceDir, file));
}

await fs.rm(path.join(distDir, pluginSlug), { recursive: true, force: true });
await fs.mkdir(distDir, { recursive: true });
await fs.rm(zipPath, { force: true });

if (process.platform !== 'win32') {
	throw new Error('Packaging is currently supported on Windows only. Run this script on Windows.');
}

const quotedSource = sourceDir.replace(/'/g, "''");
const quotedZip = zipPath.replace(/'/g, "''");
const quotedFiles = files.map((file) => `'${file.replace(/'/g, "''")}'`).join(', ');
const zipScript = [
	`$sourceDir = '${quotedSource}'`,
	`$zipPath = '${quotedZip}'`,
	`$files = @(${quotedFiles})`,
	'Add-Type -AssemblyName System.IO.Compression',
	'Add-Type -AssemblyName System.IO.Compression.FileSystem',
	'$archive = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)',
	'try { foreach ($file in $files) { $entryName = $file.Replace("\\", "/"); [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, (Join-Path $sourceDir $file), $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null } } finally { $archive.Dispose() }',
].join('; ');
const result = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', zipScript], { stdio: 'inherit' });
if (result.status !== 0) {
	throw new Error(`Failed to create zip archive (exit code ${result.status}).`);
}

console.log(`Created ${zipPath}`);
