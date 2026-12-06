import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Download,
  ShieldCheck,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import { analyzeWallpaperHtml } from '../core/analyzer';
import type {
  AndroidBuildConfig,
  FpsCap,
  SecurityPolicy,
  WallpaperItem,
} from '../core/types';
import { PhonePreview } from './PhonePreview';

type InspectorTab = 'overview' | 'editor' | 'security';

interface StudioViewProps {
  wallpapers: WallpaperItem[];
  activeWallpaper: WallpaperItem;
  activeDefaultId: string;
  policy: SecurityPolicy;
  androidConfig: AndroidBuildConfig;
  onSelectWallpaper: (id: string) => void;
  onDeleteWallpaper: (id: string) => void;
  onSetDefaultWallpaper: (id: string) => void;
  onUpdateWallpaperHtml: (id: string, html: string) => void;
  onChangeFpsCap: (fps: FpsCap) => void;
  onUpdatePolicy: (patch: Partial<SecurityPolicy>) => void;
  onOpenUpload: () => void;
  onGoToAndroidExport: () => void;
}

export function StudioView({
  wallpapers,
  activeWallpaper,
  activeDefaultId,
  policy,
  androidConfig,
  onSelectWallpaper,
  onDeleteWallpaper,
  onSetDefaultWallpaper,
  onUpdateWallpaperHtml,
  onChangeFpsCap,
  onUpdatePolicy,
  onOpenUpload,
  onGoToAndroidExport,
}: StudioViewProps) {
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');
  const [draftHtml, setDraftHtml] = useState(activeWallpaper.html);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setDraftHtml(activeWallpaper.html);
  }, [activeWallpaper.id, activeWallpaper.html]);

  useEffect(() => {
    setSavedFeedback(false);
  }, [activeWallpaper.id]);

  const analysis = useMemo(
    () => analyzeWallpaperHtml(activeWallpaper.html, policy),
    [activeWallpaper.html, policy]
  );

  const isDirty = draftHtml !== activeWallpaper.html;
  const isDefaultForApk = activeDefaultId === activeWallpaper.id;

  const handleApplyCode = () => {
    onUpdateWallpaperHtml(activeWallpaper.id, draftHtml);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2600);
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([activeWallpaper.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeWallpaper.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1380px] px-5 py-6 sm:px-8 lg:py-7">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[430px_minmax(0,1fr)]">
        {/* Left Focal Stage: Android Device Preview */}
        <section
          aria-label="Live Android device simulator"
          className="flex flex-col items-center rounded-2xl border border-[#E5E5E0] bg-white px-5 py-6"
        >
          <PhonePreview
            wallpaper={activeWallpaper}
            wallpapers={wallpapers}
            activeDefaultId={activeDefaultId}
            policy={policy}
            androidConfig={androidConfig}
            fpsCap={policy.defaultFpsCap}
            initialMode="home"
            onSelectWallpaper={onSelectWallpaper}
            onDeleteWallpaper={onDeleteWallpaper}
            onSetDefaultWallpaper={onSetDefaultWallpaper}
            onOpenUpload={onOpenUpload}
            onChangeFpsCap={onChangeFpsCap}
            onUpdatePolicy={onUpdatePolicy}
          />
        </section>

        {/* Right Inspector Workspace */}
        <section
          aria-label="Wallpaper inspector and controls"
          className="flex min-w-0 flex-col space-y-8"
        >
          {/* Editorial Header + Primary Metadata (Zero Pills) */}
          <div className="space-y-3 border-b border-[#E5E5E0] pb-6">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5A6067]">
              <span className="font-medium text-[#111315]">
                {activeWallpaper.source === 'builtin' ? 'Built-in preset' : 'Uploaded HTML'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{analysis.formattedSize}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  analysis.verdict === 'Verified Offline'
                    ? 'font-medium text-[#0F766E]'
                    : analysis.verdict === 'Blocked'
                      ? 'font-medium text-[#DC2626]'
                      : 'font-medium text-[#B45309]'
                }
              >
                {analysis.verdict}
              </span>
              {isDefaultForApk && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#111315]">Active Android Wallpaper</span>
                </>
              )}
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111315] sm:text-3xl">
                  {activeWallpaper.name}
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#5A6067]">
                  {activeWallpaper.description}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSetDefaultWallpaper(activeWallpaper.id)}
                  className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                    isDefaultForApk
                      ? 'border border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E]'
                      : 'bg-[#0F766E] text-white hover:bg-[#0D635C]'
                  }`}
                >
                  {isDefaultForApk && <Check className="h-4 w-4" aria-hidden="true" />}
                  <span>
                    {isDefaultForApk ? 'Active Wallpaper' : 'Set as Active'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Wallpaper Switcher Strip */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-[#5A6067]">
                Installed wallpapers ({wallpapers.length})
              </h2>
              <button
                type="button"
                onClick={onOpenUpload}
                className="text-xs font-medium text-[#0F766E] underline-offset-4 hover:underline"
              >
                + Import .html
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {wallpapers.map((item) => {
                const selected = item.id === activeWallpaper.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectWallpaper(item.id)}
                    className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                      selected
                        ? 'border-[#111315] bg-white'
                        : 'border-[#E5E5E0] bg-white/70 hover:border-[#C6C6BE] hover:bg-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-8 w-8 shrink-0 rounded-lg border border-black/10"
                      style={{
                        background: `linear-gradient(135deg, ${item.surfaceHex} 10%, ${item.accentHex} 100%)`,
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-[#111315]">
                        {item.name}
                      </span>
                      <span className="block truncate text-[11px] text-[#6B727A]">
                        {item.source === 'builtin' ? 'Built-in' : 'Uploaded'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inspector Sub-Navigation */}
          <div className="space-y-6">
            <div
              role="tablist"
              aria-label="Inspector sections"
              className="flex items-center gap-1 border-b border-[#E5E5E0]"
            >
              {(
                [
                  { id: 'overview', label: 'Overview & Engine', icon: SlidersHorizontal },
                  { id: 'editor', label: 'HTML Editor', icon: Code2 },
                  { id: 'security', label: 'Security Audit', icon: ShieldCheck },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = inspectorTab === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setInspectorTab(id)}
                    className={`relative inline-flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-[#111315]'
                        : 'text-[#5A6067] hover:text-[#111315]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111315]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Overview & Runtime Settings */}
            {inspectorTab === 'overview' && (
              <div className="space-y-7">
                {/* Performance & Bridge Capabilities Table */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 border-b border-[#E5E5E0] pb-6">
                  <div>
                    <p className="text-xs text-[#6B727A]">Payload Footprint</p>
                    <p className="mt-1 font-mono text-xl font-medium text-[#111315] tabular-nums">
                      {analysis.formattedSize}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6067]">
                      Single-file offline bundle
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#6B727A]">External Requests</p>
                    <p className="mt-1 font-mono text-xl font-medium text-[#111315] tabular-nums">
                      {analysis.externalUrlCount}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6067]">
                      {policy.blockExternalNetwork
                        ? 'Offline firewall active'
                        : 'Firewall disabled'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#6B727A]">Android Bridge Hooks</p>
                    <p className="mt-1 text-sm font-medium text-[#111315]">
                      {[
                        analysis.supportsTouch ? 'Touch' : null,
                        analysis.supportsParallax ? 'Parallax' : null,
                        analysis.supportsVisibilityPause ? 'Auto-Pause' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Standard Canvas'}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6067]">
                      Native SurfaceHolder sync
                    </p>
                  </div>
                </div>

                {/* Battery / Frame Rate Cap */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E5E5E0] pb-6">
                  <div>
                    <h3 className="text-sm font-semibold text-[#111315]">
                      Frame rate ceiling
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5A6067]">
                      Throttle WebView animation frames to extend Android battery life.
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label="Frame rate cap"
                    className="inline-flex rounded-lg border border-[#E5E5E0] bg-white p-1 self-start"
                  >
                    {([30, 60, 120] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        aria-pressed={policy.defaultFpsCap === fps}
                        onClick={() => onChangeFpsCap(fps)}
                        className={`h-8 rounded-md px-3 font-mono text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                          policy.defaultFpsCap === fps
                            ? 'bg-[#111315] text-white'
                            : 'text-[#5A6067] hover:text-[#111315]'
                        }`}
                      >
                        {fps} fps
                      </button>
                    ))}
                  </div>
                </div>

                {/* Export Actions */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-[#111315]">
                      Install on your Android phone via GitHub
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5A6067]">
                      Export the native Kotlin WallpaperService project with GitHub Actions APK releases ready to push.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleDownloadHtml}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#DCDBD6] bg-white px-4 text-sm font-medium text-[#111315] transition-colors hover:bg-[#F2F2EE] whitespace-nowrap shrink-0"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Download .html</span>
                    </button>
                    <button
                      type="button"
                      onClick={onGoToAndroidExport}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#111315] px-4 text-sm font-medium text-white transition-colors hover:bg-[#262B30] whitespace-nowrap shrink-0"
                    >
                      <span>Build Android APK</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Live HTML Editor */}
            {inspectorTab === 'editor' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label
                    htmlFor="studio-html-editor"
                    className="text-xs font-medium text-[#5A6067]"
                  >
                    Live standalone HTML source (dispatches <code className="font-mono text-[#111315]">vellum:offset</code> &amp; <code className="font-mono text-[#111315]">vellum:visibility</code>)
                  </label>
                  <div className="flex items-center gap-2">
                    {savedFeedback && (
                      <span className="text-xs font-medium text-[#0F766E]">
                        Applied to live device
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={!isDirty}
                      onClick={() => setDraftHtml(activeWallpaper.html)}
                      className="h-9 rounded-lg border border-[#E5E5E0] bg-white px-3 text-xs font-medium text-[#5A6067] transition-colors hover:bg-[#F2F2EE] disabled:opacity-45"
                    >
                      Revert
                    </button>
                    <button
                      type="button"
                      disabled={!isDirty}
                      onClick={handleApplyCode}
                      className="h-9 rounded-lg bg-[#0F766E] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0D635C] disabled:opacity-45"
                    >
                      Apply &amp; Preview
                    </button>
                  </div>
                </div>
                <textarea
                  id="studio-html-editor"
                  value={draftHtml}
                  onChange={(e) => setDraftHtml(e.target.value)}
                  rows={16}
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#DCDBD6] bg-white p-4 font-mono text-xs leading-relaxed text-[#111315] focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            )}

            {/* TAB 3: Security Audit */}
            {inspectorTab === 'security' && (
              <div className="divide-y divide-[#E5E5E0] rounded-xl border border-[#E5E5E0] bg-white">
                {analysis.findings.map((finding) => (
                  <div
                    key={finding.id}
                    className="flex items-start justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-start gap-3">
                      {finding.severity === 'pass' ? (
                        <ShieldCheck
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            finding.severity === 'block'
                              ? 'text-[#DC2626]'
                              : 'text-[#D97706]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="text-sm font-medium text-[#111315]">
                          {finding.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#5A6067]">
                          {finding.detail}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        finding.severity === 'pass'
                          ? 'text-[#0F766E]'
                          : finding.severity === 'block'
                            ? 'text-[#DC2626]'
                            : 'text-[#B45309]'
                      }`}
                    >
                      {finding.severity === 'pass'
                        ? 'Pass'
                        : finding.severity === 'block'
                          ? 'Blocked'
                          : 'Restricted'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
