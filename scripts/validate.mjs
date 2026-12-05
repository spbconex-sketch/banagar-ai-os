import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = process.cwd();
const required = [
  'index.html', 'manifest.json', 'sw.js', 'version.json',
  'icon.svg', 'icon-192.png', 'icon-512.png'
];
for (const file of required) {
  assert.ok(fs.existsSync(path.join(root, file)), `Missing required file: ${file}`);
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

assert.equal(manifest.lang, 'fa', 'Manifest language must be Persian');
assert.equal(manifest.dir, 'rtl', 'Manifest direction must be RTL');
assert.equal(manifest.display, 'standalone', 'PWA must use standalone display');
assert.equal(version.version, '5.0.0', 'Release version mismatch');
assert.match(html, /<html[^>]+lang="fa"[^>]+dir="rtl"/i, 'HTML must be Persian RTL');
assert.match(html, /<link[^>]+rel="manifest"[^>]+href="manifest\.json"/i, 'Manifest link missing');
assert.match(html, /async function selfTest\s*\(/, 'In-app self-test is missing');
assert.match(html, /navigator\.serviceWorker/, 'Service worker integration is missing');

const cached = [...sw.matchAll(/FILES=\[([^\]]+)\]/g)][0]?.[1] ?? '';
assert.ok(cached.length > 0, 'Service worker cache file list not found');
const cacheFiles = [...cached.matchAll(/["']([^"']+)["']/g)].map(x => x[1]);
for (const file of cacheFiles) {
  const local = file === './' ? 'index.html' : file.replace(/^\.\//, '');
  assert.ok(fs.existsSync(path.join(root, local)), `Service worker references missing file: ${file}`);
}

const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x => x[1]);
assert.ok(scripts.length > 0, 'No inline JavaScript found');
for (let i = 0; i < scripts.length; i++) {
  const result = spawnSync(process.execPath, ['--check', '-'], {
    input: scripts[i], encoding: 'utf8'
  });
  assert.equal(result.status, 0, `JavaScript syntax error in inline script #${i + 1}:\n${result.stderr}`);
}

for (const icon of manifest.icons) {
  assert.ok(fs.existsSync(path.join(root, icon.src)), `Manifest icon missing: ${icon.src}`);
}

console.log(`PASS: ${required.length} required files`);
console.log(`PASS: manifest, PWA metadata, service-worker assets`);
console.log(`PASS: ${scripts.length} inline JavaScript blocks syntax-checked`);
console.log('PASS: in-app self-test entry point present');
console.log('NOTE: browser interaction, API credentials, notifications, biometrics and offline runtime require device/browser testing.');
