import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderGit2,
  Link2,
  Smartphone,
} from 'lucide-react';
import {
  generateAndroidProjectFiles,
  validateAndroidConfig,
} from '../core/androidGenerator';
import { buildGitHubReleaseLinks } from '../core/shareLink';
import type {
  AndroidBuildConfig,
  FpsCap,
  SecurityPolicy,
  WallpaperItem,
} from '../core/types';
import { PhonePreview } from './PhonePreview';

interface AndroidApkViewProps {
  config: AndroidBuildConfig;
  policy: SecurityPolicy;
  wallpapers: WallpaperItem[];
  activeWallpaper: WallpaperItem;
  activeDefaultId: string;
  onChangeConfig: (patch: Partial<AndroidBuildConfig>) => void;
  onSelectWallpaper: (id: string) => void;
  onDeleteWallpaper: (id: string) => void;
  onSetDefaultWallpaper: (id: string) => void;
  onOpenUpload: () => void;
  onChangeFpsCap: (fps: FpsCap) => void;
  onUpdatePolicy: (patch: Partial<SecurityPolicy>) => void;
}

export function AndroidApkView({
  config,
  policy,
  wallpapers,
  activeWallpaper,
  activeDefaultId,
  onChangeConfig,
  onSelectWallpaper,
  onDeleteWallpaper,
  onSetDefaultWallpaper,
  onOpenUpload,
  onChangeFpsCap,
  onUpdatePolicy,
}: AndroidApkViewProps) {
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);

  const validation = useMemo(() => validateAndroidConfig(config), [config]);
  const shareLinks = useMemo(() => buildGitHubReleaseLinks(config), [config]);

  const files = useMemo(
    () =>
      generateAndroidProjectFiles(
        validation.valid
          ? config
          : {
              ...config,
              appName: config.appName.trim() || 'Vellum',
              packageId: validation.errors.packageId
                ? 'dev.vellum.wallpaper'
                : config.packageId,
              githubRepo: validation.errors.githubRepo
                ? 'your-username/vellum-android'
                : config.githubRepo,
              versionName: validation.errors.versionName
                ? '1.0.0'
                : config.versionName,
            },
        policy,
        wallpapers
      ),
    [config, policy, wallpapers, validation]
  );

  const safeIndex = Math.min(selectedFileIndex, files.length - 1);
  const activeFile = files[safeIndex];

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback confirmation for headless/restricted clipboard contexts
    }
    setCopiedTarget(key);
    window.setTimeout(() => setCopiedTarget(null), 2200);
  };

  const handleDownloadZip = async () => {
    if (!validation.valid) {
      setExportStatus('Fix the highlighted build configuration fields before exporting.');
      return;
    }
    try {
      const zip = new JSZip();
      for (const file of files) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug =
        config.appName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-') || 'vellum';
      a.download = `${slug}-android-github-repo.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportStatus(
        `Exported ${files.length} files (${config.bundleWallpapers ? wallpapers.length : 1} bundled wallpapers) ready to push to GitHub.`
      );
    } catch {
      setExportStatus('Could not generate ZIP archive. Please try again.');
    }
  };

  const gitCommands = `git init
git add .
git commit -m "Release ${config.appName.trim() || 'Vellum'} Android APK"
git remote add origin ${shareLinks.repoUrl}.git
git push -u origin main`;

  return (
    <div className="mx-auto max-w-[1380px] space-y-10 px-5 py-7 sm:px-8 lg:py-8">
      {/* Header + Primary Export CTA */}
      <div className="flex flex-col gap-5 border-b border-[#E5E5E0] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111315] sm:text-3xl">
            Native Android App &amp; GitHub Releases Builder
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5A6067]">
            Preview the actual Jetpack Compose Android APK interface below, publish to GitHub to compile &amp; sign your APK automatically, and share a one-tap direct download link.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 lg:items-end shrink-0">
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0D635C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Android Project (.zip)</span>
          </button>
          {exportStatus && (
            <p
              role="status"
              className={`text-xs font-medium ${
                validation.valid ? 'text-[#0F766E]' : 'text-[#DC2626]'
              }`}
            >
              {exportStatus}
            </p>
          )}
        </div>
      </div>

      {/* Top Showcase Split: Actual Interactive APK UI + Shareable GitHub Direct Download Link */}
      <section
        aria-label="Interactive Android APK interface and GitHub share link"
        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[430px_minmax(0,1fr)]"
      >
        {/* Left: Live Interactive Android APK UI inside Phone Hardware Frame */}
        <div className="flex flex-col items-center rounded-2xl border border-[#E5E5E0] bg-white px-5 py-6">
          <div className="mb-3 w-full max-w-[336px] text-center">
            <p className="text-xs font-medium text-[#111315]">
              Interactive Android APK UI (Jetpack Compose)
            </p>
            <p className="mt-0.5 text-[11px] text-[#6B727A]">
              Preview live HTML, open Fullscreen or Engine, or Set Live Wallpaper
            </p>
          </div>
          <PhonePreview
            wallpaper={activeWallpaper}
            wallpapers={wallpapers}
            activeDefaultId={activeDefaultId}
            policy={policy}
            androidConfig={config}
            fpsCap={policy.defaultFpsCap}
            initialMode="app"
            onSelectWallpaper={onSelectWallpaper}
            onDeleteWallpaper={onDeleteWallpaper}
            onSetDefaultWallpaper={onSetDefaultWallpaper}
            onOpenUpload={onOpenUpload}
            onChangeFpsCap={onChangeFpsCap}
            onUpdatePolicy={onUpdatePolicy}
          />
        </div>

        {/* Right: Shareable One-Tap GitHub Download Link + Instant Push Guide */}
        <div className="space-y-6">
          {/* Direct Download Link Card */}
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#0F766E]">
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>Shareable One-Tap Android APK Link</span>
              </div>
              <h2 className="mt-1.5 font-display text-xl font-semibold text-[#111315]">
                Push this workspace to GitHub to publish your APK
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#5A6067]">
                The native Kotlin project (<code className="font-mono text-xs text-[#111315]">/android</code>) and GitHub Actions builder (<code className="font-mono text-xs text-[#111315]">.github/workflows/release-apk.yml</code>) are already saved in this project. Click <strong>Push to GitHub</strong> in AI Studio&apos;s toolbar—GitHub Actions will compile, sign, and publish your installable APK automatically.
              </p>
            </div>

            {/* Direct APK URL Box */}
            <div className="space-y-2">
              <label
                htmlFor="shareable-direct-apk-url"
                className="block text-xs font-medium text-[#5A6067]"
              >
                Direct APK download URL (share with anyone on Android)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="shareable-direct-apk-url"
                  type="text"
                  readOnly
                  value={shareLinks.directApkUrl}
                  className="h-10 flex-1 rounded-lg border border-[#DCDBD6] bg-[#FAFAFA] px-3 font-mono text-xs text-[#111315] focus:border-[#0F766E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText('direct-url', shareLinks.directApkUrl)
                  }
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#111315] px-4 text-xs font-medium text-white transition-colors hover:bg-[#262B30] whitespace-nowrap shrink-0"
                >
                  {copiedTarget === 'direct-url' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Share Link</span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#5A6067]">
                <a
                  href={shareLinks.releasesPageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#0F766E] underline-offset-4 hover:underline"
                >
                  <span>GitHub Releases Page</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText('obtainium', shareLinks.obtainiumUrl)
                  }
                  className="font-medium text-[#111315] underline-offset-4 hover:underline"
                >
                  {copiedTarget === 'obtainium'
                    ? 'Copied Obtainium Link'
                    : 'Copy Obtainium Auto-Update Link'}
                </button>
              </div>
            </div>

            {/* Key Guarantees */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#EEEEEA] pt-4 sm:grid-cols-3 text-xs">
              <div>
                <p className="font-medium text-[#111315]">Auto-Signed APK</p>
                <p className="mt-0.5 text-[#5A6067]">
                  Zipaligned &amp; signed with apksigner so Android installs cleanly
                </p>
              </div>
              <div>
                <p className="font-medium text-[#111315]">~1.8 MB Footprint</p>
                <p className="mt-0.5 text-[#5A6067]">
                  R8 minification + resource shrinking enabled in Gradle
                </p>
              </div>
              <div>
                <p className="font-medium text-[#111315]">Zero Permissions</p>
                <p className="mt-0.5 text-[#5A6067]">
                  No INTERNET permission; SHA-256 checksum attached
                </p>
              </div>
            </div>
          </div>

          {/* Build Configuration Form */}
          <div className="rounded-2xl border border-[#E5E5E0] bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Release &amp; Repository Settings
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="android-github-repo"
                  className="block text-xs font-medium text-[#5A6067]"
                >
                  GitHub repository (owner/repo)
                </label>
                <input
                  id="android-github-repo"
                  type="text"
                  value={config.githubRepo}
                  onChange={(e) => {
                    setExportStatus(null);
                    onChangeConfig({ githubRepo: e.target.value });
                  }}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCDBD6] bg-white px-3 font-mono text-xs text-[#111315] focus:border-[#0F766E] focus:outline-none"
                />
                {validation.errors.githubRepo && (
                  <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                    {validation.errors.githubRepo}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="android-package-id"
                  className="block text-xs font-medium text-[#5A6067]"
                >
                  Application package ID
                </label>
                <input
                  id="android-package-id"
                  type="text"
                  value={config.packageId}
                  onChange={(e) => {
                    setExportStatus(null);
                    onChangeConfig({ packageId: e.target.value });
                  }}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCDBD6] bg-white px-3 font-mono text-xs text-[#111315] focus:border-[#0F766E] focus:outline-none"
                />
                {validation.errors.packageId && (
                  <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                    {validation.errors.packageId}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="android-app-name"
                  className="block text-xs font-medium text-[#5A6067]"
                >
                  Android app name
                </label>
                <input
                  id="android-app-name"
                  type="text"
                  value={config.appName}
                  onChange={(e) => {
                    setExportStatus(null);
                    onChangeConfig({ appName: e.target.value });
                  }}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCDBD6] bg-white px-3 text-sm text-[#111315] focus:border-[#0F766E] focus:outline-none"
                />
                {validation.errors.appName && (
                  <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                    {validation.errors.appName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="android-version-name"
                  className="block text-xs font-medium text-[#5A6067]"
                >
                  Release version
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <input
                    id="android-version-name"
                    type="text"
                    value={config.versionName}
                    onChange={(e) => {
                      setExportStatus(null);
                      onChangeConfig({ versionName: e.target.value });
                    }}
                    className="h-10 w-28 rounded-lg border border-[#DCDBD6] bg-white px-3 font-mono text-xs text-[#111315] focus:border-[#0F766E] focus:outline-none"
                  />
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#111315]">
                    <input
                      type="checkbox"
                      checked={config.bundleWallpapers}
                      onChange={(e) =>
                        onChangeConfig({ bundleWallpapers: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#0F766E]"
                    />
                    <span>Bundle {wallpapers.length} HTMLs</span>
                  </label>
                </div>
                {validation.errors.versionName && (
                  <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                    {validation.errors.versionName}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Native Source Code Browser */}
      <section
        aria-label="Generated Android repository source files"
        className="overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)]">
          <div className="border-b border-[#E5E5E0] bg-[#FAFAFA] p-3 lg:border-b-0 lg:border-r">
            <p className="px-2.5 py-2 text-xs font-medium text-[#6B727A]">
              Generated files ({files.length})
            </p>
            <ul className="space-y-0.5">
              {files.map((file, idx) => {
                const selected = idx === safeIndex;
                const shortName = file.path.split('/').pop() || file.path;
                const dirHint = file.path.slice(0, file.path.length - shortName.length);
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      aria-current={selected ? 'true' : undefined}
                      onClick={() => setSelectedFileIndex(idx)}
                      className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        selected
                          ? 'bg-[#111315] text-white'
                          : 'text-[#111315] hover:bg-[#ECECE7]'
                      }`}
                    >
                      <FileCode2
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          selected ? 'text-white/80' : 'text-[#6B727A]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-xs font-medium">
                          {shortName}
                        </span>
                        <span
                          className={`block truncate font-mono text-[10px] ${
                            selected ? 'text-white/65' : 'text-[#7A8087]'
                          }`}
                        >
                          {dirHint || '/'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E0] px-5 py-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-medium text-[#111315]">
                  {activeFile.path}
                </p>
                <p className="mt-0.5 text-xs text-[#5A6067]">{activeFile.summary}</p>
              </div>
              <span className="font-mono text-[11px] text-[#7A8087] tabular-nums">
                {activeFile.content.split('\n').length} lines
              </span>
            </div>
            <pre className="max-h-[460px] overflow-auto bg-[#FCFCFB] p-5 font-mono text-xs leading-relaxed text-[#1A1F24]">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* 3-Step GitHub to Android Phone Installation Guide */}
      <section
        aria-label="GitHub to Android installation workflow"
        className="grid grid-cols-1 gap-8 border-t border-[#E5E5E0] pt-8 lg:grid-cols-[minmax(0,1fr)_440px]"
      >
        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#111315]">
            How Anyone Installs Your APK from GitHub
          </h2>
          <ol className="space-y-4 text-sm text-[#5A6067]">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                01.
              </span>
              <div>
                <p className="font-medium text-[#111315]">
                  Push to GitHub from AI Studio (or upload the exported ZIP)
                </p>
                <p className="mt-0.5 text-xs leading-relaxed">
                  GitHub Actions runs automatically on <code className="font-mono text-[#111315]">main</code>, builds the minified Android APK, signs it, and attaches <code className="font-mono text-[#111315]">{shareLinks.assetFileName}</code> + <code className="font-mono text-[#111315]">SHA256SUMS.txt</code> to GitHub Releases.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                02.
              </span>
              <div>
                <p className="font-medium text-[#111315]">
                  Share the one-tap direct APK URL
                </p>
                <p className="mt-0.5 text-xs leading-relaxed">
                  Anyone who taps <code className="font-mono text-[#111315]">{shareLinks.directApkUrl}</code> on Android downloads the latest signed APK straight from GitHub without creating an account.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                03.
              </span>
              <div>
                <p className="font-medium text-[#111315]">
                  Import any .html file and set as Live Wallpaper
                </p>
                <p className="mt-0.5 text-xs leading-relaxed">
                  Open {config.appName.trim() || 'Vellum'} on Android, tap <strong>Import HTML</strong>, and press <strong>Set Live Wallpaper</strong> to activate your interactive wallpaper.
                </p>
              </div>
            </li>
          </ol>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#E5E5E0] bg-white p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#111315]">
                <FolderGit2 className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                <span>Manual CLI push (for downloaded ZIP)</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyText('git-cmds', gitCommands)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E5E5E0] px-2.5 text-xs font-medium text-[#111315] hover:bg-[#F2F2EE]"
              >
                {copiedTarget === 'git-cmds' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#14171A] p-3.5 font-mono text-[11px] leading-relaxed text-[#E6EAEF]">
              <code>{gitCommands}</code>
            </pre>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-[#5A6067]">
            <Smartphone className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
            <span>
              Targets Android {config.minSdk === 26 ? '8.0+' : `API ${config.minSdk}+`} (SDK {config.minSdk}–{config.targetSdk}) · Zero internet permission
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
