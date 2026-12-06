import type { AndroidBuildConfig } from './types';

export interface ShareableReleaseLinks {
  repoUrl: string;
  releasesPageUrl: string;
  directApkUrl: string;
  obtainiumUrl: string;
  assetFileName: string;
}

export function buildGitHubReleaseLinks(
  config: AndroidBuildConfig
): ShareableReleaseLinks {
  const repo = config.githubRepo.trim() || 'your-username/vellum-android';
  const slug =
    config.appName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-') || 'vellum';
  const assetFileName = `${slug}-latest.apk`;
  const repoUrl = `https://github.com/${repo}`;
  const releasesPageUrl = `${repoUrl}/releases/latest`;
  const directApkUrl = `${repoUrl}/releases/latest/download/${assetFileName}`;
  const obtainiumUrl = `https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/${encodeURIComponent(repoUrl)}`;

  return {
    repoUrl,
    releasesPageUrl,
    directApkUrl,
    obtainiumUrl,
    assetFileName,
  };
}
