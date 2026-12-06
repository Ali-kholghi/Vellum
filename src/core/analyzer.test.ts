import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeWallpaperHtml,
  buildSandboxedPreviewHtml,
  extractExternalUrls,
  formatBytes,
} from './analyzer';
import { BUILTIN_WALLPAPERS } from './presets';
import { DEFAULT_SECURITY_POLICY } from './types';

test('formatBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(1024 * 1024 * 1.5), '1.50 MB');
});

test('all built-in wallpapers pass offline verification with zero external URLs', () => {
  for (const wp of BUILTIN_WALLPAPERS) {
    const report = analyzeWallpaperHtml(wp.html, DEFAULT_SECURITY_POLICY);
    assert.equal(report.verdict, 'Verified Offline', `${wp.name} should be Verified Offline`);
    assert.equal(report.externalUrlCount, 0);
    assert.equal(report.hasDynamicEval, false);
    assert.equal(report.supportsTouch, true);
    assert.equal(report.supportsParallax, true);
  }
});

test('extractExternalUrls detects script src, link href, and CSS url()', () => {
  const html = `
    <head>
      <link rel="stylesheet" href="https://cdn.example.com/a.css" />
      <style>body { background: url("https://cdn.example.com/bg.png"); }</style>
    </head>
    <body><script src="https://evil.example.net/tracker.js"></script></body>
  `;
  const urls = extractExternalUrls(html);
  assert.equal(urls.length, 3);
  assert.ok(urls.includes('https://cdn.example.com/a.css'));
  assert.ok(urls.includes('https://evil.example.net/tracker.js'));
});

test('analyzer blocks dynamic eval when blockDynamicEval policy is enabled', () => {
  const unsafeHtml = `<!doctype html><html><body><script>eval("1+1")</script></body></html>`;
  const blocked = analyzeWallpaperHtml(unsafeHtml, DEFAULT_SECURITY_POLICY);
  assert.equal(blocked.verdict, 'Blocked');
  assert.equal(blocked.hasDynamicEval, true);

  const warned = analyzeWallpaperHtml(unsafeHtml, {
    ...DEFAULT_SECURITY_POLICY,
    blockDynamicEval: false,
  });
  assert.equal(warned.verdict, 'Sandbox Restricted');
});

test('analyzer blocks payloads exceeding configured size budget', () => {
  const oversized = `<!doctype html><html><body>${'x'.repeat(20 * 1024)}</body></html>`;
  const report = analyzeWallpaperHtml(oversized, {
    ...DEFAULT_SECURITY_POLICY,
    maxFileSizeKb: 10,
  });
  assert.equal(report.verdict, 'Blocked');
});

test('buildSandboxedPreviewHtml injects strict CSP and VellumBridge shim', () => {
  const wrapped = buildSandboxedPreviewHtml('<html><head></head><body><canvas></canvas></body></html>', {
    enforceStrictCsp: true,
    blockExternalNetwork: true,
    fpsCap: 30,
    initialOffset: 0.25,
    paused: false,
    touchEnabled: true,
  });
  assert.ok(wrapped.includes('Content-Security-Policy'));
  assert.ok(wrapped.includes("connect-src 'none'"));
  assert.ok(wrapped.includes('window.VellumBridge'));
  assert.ok(wrapped.includes('fpsCap: 30'));
});
