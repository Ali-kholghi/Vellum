import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAndroidProjectFiles,
  validateAndroidConfig,
} from './androidGenerator';
import { buildGitHubReleaseLinks } from './shareLink';
import { BUILTIN_WALLPAPERS } from './presets';
import { DEFAULT_ANDROID_CONFIG, DEFAULT_SECURITY_POLICY } from './types';

test('validateAndroidConfig rejects malformed package IDs and repo slugs', () => {
  const bad = validateAndroidConfig({
    ...DEFAULT_ANDROID_CONFIG,
    appName: '',
    packageId: 'Invalid.Package',
    githubRepo: 'not-a-repo',
    versionName: 'v1',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.appName);
  assert.ok(bad.errors.packageId);
  assert.ok(bad.errors.githubRepo);
  assert.ok(bad.errors.versionName);

  const good = validateAndroidConfig(DEFAULT_ANDROID_CONFIG);
  assert.equal(good.valid, true);
  assert.deepEqual(good.errors, {});
});

test('buildGitHubReleaseLinks produces stable direct-download APK and Obtainium URLs', () => {
  const links = buildGitHubReleaseLinks({
    ...DEFAULT_ANDROID_CONFIG,
    appName: 'Vellum',
    githubRepo: 'ali/vellum-android',
  });
  assert.equal(
    links.directApkUrl,
    'https://github.com/ali/vellum-android/releases/latest/download/vellum-latest.apk'
  );
  assert.equal(links.releasesPageUrl, 'https://github.com/ali/vellum-android/releases/latest');
  assert.equal(links.assetFileName, 'vellum-latest.apk');
});

test('generateAndroidProjectFiles propagates package ID, security policy, and bundled HTML assets', () => {
  const customConfig = {
    ...DEFAULT_ANDROID_CONFIG,
    appName: 'AuraWall',
    packageId: 'com.studio.aurawall',
    githubRepo: 'studio/aurawall-android',
    bundleWallpapers: true,
  };
  const customPolicy = {
    ...DEFAULT_SECURITY_POLICY,
    defaultFpsCap: 30 as const,
    maxFileSizeKb: 256,
  };

  const files = generateAndroidProjectFiles(customConfig, customPolicy, BUILTIN_WALLPAPERS);
  const serviceFile = files.find((f) =>
    f.path.endsWith('com/studio/aurawall/HtmlWallpaperService.kt')
  );
  const sanitizerFile = files.find((f) =>
    f.path.endsWith('com/studio/aurawall/SecuritySanitizer.kt')
  );
  const manifestFile = files.find((f) => f.path === 'app/src/main/AndroidManifest.xml');
  const gradleProps = files.find((f) => f.path === 'gradle.properties');
  const workflowFile = files.find((f) => f.path === '.github/workflows/release-apk.yml');
  const bundledAssets = files.filter((f) => f.path.startsWith('app/src/main/assets/wallpapers/'));

  assert.ok(serviceFile, 'Expected Kotlin WallpaperService under custom package path');
  assert.ok(serviceFile.content.includes('package com.studio.aurawall'));
  assert.ok(serviceFile.content.includes('prefs.getInt("fps_cap", 30)'));

  assert.ok(sanitizerFile);
  assert.ok(sanitizerFile.content.includes('MAX_BYTES: Long = 262144L'));
  assert.ok(sanitizerFile.content.includes('headRegex.find(rawHtml)'));
  assert.equal(sanitizerFile.content.includes('replaceFirst('), false);

  assert.ok(gradleProps, 'Expected gradle.properties to be generated');
  assert.ok(gradleProps.content.includes('android.useAndroidX=true'));

  assert.ok(manifestFile);
  assert.equal(manifestFile.content.includes('uses-permission'), false);

  assert.ok(workflowFile);
  assert.ok(workflowFile.content.includes('aurawall-latest.apk'));
  assert.ok(workflowFile.content.includes('apksigner" verify --verbose'));
  assert.equal(bundledAssets.length, BUILTIN_WALLPAPERS.length);
});

test('generated Android app preserves filenames, supports delete, and configures fullscreen WebView Presentation', () => {
  const files = generateAndroidProjectFiles(
    DEFAULT_ANDROID_CONFIG,
    DEFAULT_SECURITY_POLICY,
    BUILTIN_WALLPAPERS
  );
  const serviceFile = files.find((f) => f.path.endsWith('HtmlWallpaperService.kt'));
  const sanitizerFile = files.find((f) => f.path.endsWith('SecuritySanitizer.kt'));
  const mainActivity = files.find((f) => f.path.endsWith('MainActivity.kt'));
  const appGradle = files.find((f) => f.path === 'app/build.gradle.kts');

  assert.ok(serviceFile);
  assert.ok(serviceFile.content.includes('Theme_Black_NoTitleBar_Fullscreen'));
  assert.ok(serviceFile.content.includes('setLayout(widthPx, heightPx)'));
  assert.ok(serviceFile.content.includes('VIRTUAL_DISPLAY_FLAG_PRESENTATION'));
  assert.ok(serviceFile.content.includes('scheme == "data" || scheme == "blob" || scheme == "about"'));
  assert.ok(serviceFile.content.includes('prefs.getBoolean("hardware_accel", true)'));
  assert.ok(serviceFile.content.includes('CookieManager.getInstance().setAcceptCookie(false)'));
  assert.ok(serviceFile.content.includes('markWebViewHidden'));

  assert.ok(sanitizerFile);
  assert.ok(sanitizerFile.content.includes("window.addEventListener('vellum:visibility'"));

  assert.ok(mainActivity);
  assert.ok(mainActivity.content.includes('OpenableColumns.DISPLAY_NAME'));
  assert.ok(mainActivity.content.includes('resolveUniqueFileName'));
  assert.ok(mainActivity.content.includes('Icons.Outlined.Delete'));
  assert.ok(mainActivity.content.includes('Delete wallpaper?'));
  assert.ok(mainActivity.content.includes('SystemBarStyle.light'));
  assert.ok(mainActivity.content.includes('LifecycleEventObserver'));
  assert.ok(mainActivity.content.includes('prefs.getBoolean("hardware_accel", true)'));
  assert.ok(mainActivity.content.includes('.commit()'));

  assert.ok(appGradle);
  assert.ok(appGradle.content.includes('androidx.compose.material:material-icons-core'));
});

