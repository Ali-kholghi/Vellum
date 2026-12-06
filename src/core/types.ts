export type WallpaperSource = 'builtin' | 'uploaded' | 'custom';

export type FpsCap = 30 | 60 | 120;

export interface WallpaperItem {
  id: string;
  name: string;
  description: string;
  author: string;
  source: WallpaperSource;
  html: string;
  accentHex: string;
  surfaceHex: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityPolicy {
  blockExternalNetwork: boolean;
  enforceStrictCsp: boolean;
  suspendWhenHidden: boolean;
  disableFileUriAccess: boolean;
  blockDynamicEval: boolean;
  maxFileSizeKb: number;
  defaultFpsCap: FpsCap;
}

export interface SecurityFinding {
  id: string;
  severity: 'pass' | 'warn' | 'block';
  title: string;
  detail: string;
}

export interface WallpaperAnalysis {
  byteSize: number;
  formattedSize: string;
  externalUrlCount: number;
  externalUrls: string[];
  hasNetworkApis: boolean;
  hasDynamicEval: boolean;
  hasInlineCanvasOrSvg: boolean;
  timerCount: number;
  supportsTouch: boolean;
  supportsParallax: boolean;
  supportsVisibilityPause: boolean;
  verdict: 'Verified Offline' | 'Sandbox Restricted' | 'Blocked';
  findings: SecurityFinding[];
}

export interface AndroidBuildConfig {
  appName: string;
  packageId: string;
  githubRepo: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  bundleWallpapers: boolean;
}

export interface GeneratedRepoFile {
  path: string;
  language: 'kotlin' | 'xml' | 'yaml' | 'markdown' | 'html' | 'properties';
  summary: string;
  content: string;
}

export const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  blockExternalNetwork: true,
  enforceStrictCsp: true,
  suspendWhenHidden: true,
  disableFileUriAccess: true,
  blockDynamicEval: true,
  maxFileSizeKb: 512,
  defaultFpsCap: 60,
};

export const DEFAULT_ANDROID_CONFIG: AndroidBuildConfig = {
  appName: 'Vellum',
  packageId: 'dev.vellum.wallpaper',
  githubRepo: 'your-username/vellum-android',
  versionName: '1.0.0',
  versionCode: 1,
  minSdk: 26,
  targetSdk: 35,
  bundleWallpapers: true,
};
