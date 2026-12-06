import { useMemo, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { analyzeWallpaperHtml, buildSandboxedPreviewHtml } from '../core/analyzer';
import type {
  AndroidBuildConfig,
  FpsCap,
  SecurityPolicy,
  WallpaperItem,
} from '../core/types';

interface AndroidAppUiOverlayProps {
  wallpapers: WallpaperItem[];
  selectedWallpaper: WallpaperItem;
  activeDefaultId: string;
  policy: SecurityPolicy;
  androidConfig: AndroidBuildConfig;
  onSelectWallpaper: (id: string) => void;
  onDeleteWallpaper: (id: string) => void;
  onApplyLiveWallpaper: (id: string, target: 'home' | 'lock') => void;
  onOpenUpload: () => void;
  onChangeFpsCap: (fps: FpsCap) => void;
  onTogglePolicyKey: (
    key: 'blockExternalNetwork' | 'suspendWhenHidden' | 'enforceStrictCsp',
    value: boolean
  ) => void;
}

function toDisplayFileName(item: WallpaperItem): string {
  const slug = item.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) return `${item.id}.html`;
  return /\.html?$/i.test(slug) ? slug : `${slug}.html`;
}

export function AndroidAppUiOverlay({
  wallpapers,
  selectedWallpaper,
  activeDefaultId,
  policy,
  androidConfig,
  onSelectWallpaper,
  onDeleteWallpaper,
  onApplyLiveWallpaper,
  onOpenUpload,
  onChangeFpsCap,
  onTogglePolicyKey,
}: AndroidAppUiOverlayProps) {
  const [appTab, setAppTab] = useState<'wallpapers' | 'engine'>('wallpapers');
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [showSystemSheet, setShowSystemSheet] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<WallpaperItem | null>(null);
  const [hardwareAccel, setHardwareAccel] = useState(true);

  const selectedAnalysis = useMemo(
    () => analyzeWallpaperHtml(selectedWallpaper.html, policy),
    [selectedWallpaper.html, policy]
  );

  const heroSrcDoc = useMemo(
    () =>
      buildSandboxedPreviewHtml(selectedWallpaper.html, {
        enforceStrictCsp: policy.enforceStrictCsp,
        blockExternalNetwork: policy.blockExternalNetwork,
        fpsCap: policy.defaultFpsCap,
        initialOffset: 0.5,
        paused: false,
        touchEnabled: true,
      }),
    [
      selectedWallpaper.html,
      policy.enforceStrictCsp,
      policy.blockExternalNetwork,
      policy.defaultFpsCap,
    ]
  );

  const appName = androidConfig.appName.trim() || 'Vellum';

  return (
    <div
      data-testid="android-apk-ui"
      className="absolute inset-0 z-10 flex flex-col bg-[#F6F6F3] pt-9 text-[#111315]"
    >
      {/* Boutique Top Header */}
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-1">
        <div className="min-w-0">
          <p className="font-display text-[18px] font-semibold leading-tight tracking-tight text-[#111315] truncate">
            {appName}
          </p>
          <p className="text-[10px] text-[#636970] truncate">
            Offline HTML Wallpaper Engine
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#111315] px-3 text-[11px] font-medium text-white transition-colors hover:bg-[#262B30] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Import</span>
        </button>
      </div>

      {/* Top Segmented Switcher: Wallpapers | Engine */}
      <div className="px-4 pb-3">
        <div
          role="tablist"
          aria-label="Android app sections"
          className="grid grid-cols-2 gap-1 rounded-[12px] bg-[#EAEAE5] p-1"
        >
          {(
            [
              { id: 'wallpapers', label: 'Wallpapers' },
              { id: 'engine', label: 'Engine' },
            ] as const
          ).map((tab) => {
            const active = appTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setAppTab(tab.id)}
                className={`h-7 rounded-[9px] text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white font-semibold text-[#111315] shadow-[0_1px_2px_rgba(17,19,21,0.06)]'
                    : 'font-medium text-[#636970] hover:text-[#111315]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 pb-6">
        {appTab === 'wallpapers' ? (
          <div className="space-y-3">
            {/* Focal Live Interactive Hero Preview Card */}
            <div className="overflow-hidden rounded-[22px] border border-[#E5E5E0] bg-white">
              <div className="relative h-[142px] w-full overflow-hidden bg-[#0B1114]">
                {!fullscreenPreview && (
                  <iframe
                    key={`hero-${selectedWallpaper.id}`}
                    title={`Android app live preview of ${selectedWallpaper.name}`}
                    sandbox="allow-scripts"
                    srcDoc={heroSrcDoc}
                    className="h-full w-full border-0"
                  />
                )}
                {/* Measured bottom contrast scrim */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3.5 pb-2.5 pt-7 text-white">
                  <p className="font-display text-[14px] font-semibold leading-tight truncate">
                    {selectedWallpaper.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[9.5px] text-white/80 tabular-nums truncate">
                    {selectedAnalysis.formattedSize} ·{' '}
                    {selectedWallpaper.source === 'builtin'
                      ? 'Built-in'
                      : 'Imported HTML'}
                    {selectedWallpaper.id === activeDefaultId ? ' · Active' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 p-2.5">
                <button
                  type="button"
                  onClick={() => setFullscreenPreview(true)}
                  className="inline-flex h-8 items-center justify-center rounded-full border border-[#E5E5E0] bg-white px-3 text-[11px] font-medium text-[#111315] transition-colors hover:bg-[#F6F6F3] whitespace-nowrap shrink-0"
                >
                  Fullscreen
                </button>
                <button
                  type="button"
                  onClick={() => setShowSystemSheet(true)}
                  className="inline-flex h-8 flex-1 items-center justify-center rounded-full bg-[#0F766E] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#0D635C] whitespace-nowrap shrink-0"
                >
                  Set Live Wallpaper
                </button>
              </div>
            </div>

            {/* Your Library Header */}
            <div className="flex items-center justify-between px-0.5 pt-1">
              <p className="text-[11px] font-semibold text-[#111315]">
                Your Library
              </p>
              <span className="font-mono text-[10px] text-[#636970] tabular-nums">
                {wallpapers.length} files
              </span>
            </div>

            {/* Wallpaper Rows */}
            <div className="space-y-1.5">
              {wallpapers.map((item) => {
                const isSelected = item.id === selectedWallpaper.id;
                const isActive = item.id === activeDefaultId;
                const itemSize = analyzeWallpaperHtml(item.html, policy).formattedSize;
                const displayFile = toDisplayFileName(item);

                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2.5 rounded-[16px] border bg-white px-2.5 py-2 transition-colors ${
                      isSelected
                        ? 'border-[#111315]'
                        : 'border-[#E5E5E0] hover:border-[#CBCBC4]'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`Select ${item.name} in Android app`}
                      onClick={() => onSelectWallpaper(item.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        aria-hidden="true"
                        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-black/10"
                        style={{
                          background: `linear-gradient(135deg, ${item.surfaceHex} 10%, ${item.accentHex} 100%)`,
                        }}
                      >
                        {isActive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-white shadow-xs" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium text-[#111315]">
                          {item.name}
                        </span>
                        <span className="block truncate font-mono text-[9.5px] text-[#636970] tabular-nums">
                          {displayFile} · {itemSize}
                        </span>
                      </span>
                    </button>

                    {item.source !== 'builtin' ? (
                      <button
                        type="button"
                        aria-label={`Delete ${item.name} in Android app`}
                        onClick={() => setPendingDelete(item)}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#636970] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : isSelected ? (
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111315] text-white"
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Engine & Sandbox Controls Tab */
          <div className="space-y-3">
            <div className="rounded-[18px] border border-[#E5E5E0] bg-white p-3.5 space-y-2.5">
              <div>
                <p className="text-[12px] font-semibold text-[#111315]">
                  Frame Rate Ceiling
                </p>
                <p className="mt-0.5 text-[10px] text-[#636970]">
                  Balance fluid motion against Android battery life.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {([30, 60, 120] as const).map((fps) => {
                  const chosen = policy.defaultFpsCap === fps;
                  return (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => onChangeFpsCap(fps)}
                      className={`h-8 rounded-[10px] border font-mono text-[10.5px] font-medium tabular-nums transition-colors ${
                        chosen
                          ? 'border-[#111315] bg-[#111315] text-white'
                          : 'border-[#E5E5E0] bg-[#F6F6F3] text-[#111315] hover:bg-[#ECECE7]'
                      }`}
                    >
                      {fps} fps
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-[#E5E5E0] rounded-[18px] border border-[#E5E5E0] bg-white">
              <BoutiqueSwitchRow
                title="Offline WebView Firewall"
                subtitle="Block all outbound HTML requests"
                checked={policy.blockExternalNetwork}
                onChange={(val) => onTogglePolicyKey('blockExternalNetwork', val)}
              />
              <BoutiqueSwitchRow
                title="Pause When Screen Off"
                subtitle="Suspend timers immediately when hidden"
                checked={policy.suspendWhenHidden}
                onChange={(val) => onTogglePolicyKey('suspendWhenHidden', val)}
              />
              <BoutiqueSwitchRow
                title="Strict CSP Sandbox"
                subtitle="Enforce local inline execution only"
                checked={policy.enforceStrictCsp}
                onChange={(val) => onTogglePolicyKey('enforceStrictCsp', val)}
              />
              <BoutiqueSwitchRow
                title="Hardware GPU Acceleration"
                subtitle="Smooth 60/120fps WebGL & lower CPU battery draw"
                checked={hardwareAccel}
                onChange={setHardwareAccel}
              />
            </div>

            <div className="rounded-[18px] border border-[#E5E5E0] bg-white p-3.5">
              <p className="text-[12px] font-semibold text-[#111315]">
                {appName} v{androidConfig.versionName}
              </p>
              <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-[#636970]">
                {androidConfig.packageId} · Zero INTERNET permission · Hardware
                WallpaperService
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Live Interactive Test Overlay */}
      {fullscreenPreview && (
        <div
          data-testid="android-fullscreen-preview"
          className="absolute inset-0 z-30 bg-black"
        >
          <iframe
            key={`full-${selectedWallpaper.id}`}
            title={`Fullscreen preview of ${selectedWallpaper.name}`}
            sandbox="allow-scripts"
            srcDoc={heroSrcDoc}
            className="h-full w-full border-0"
          />
          <div className="absolute inset-x-0 top-9 flex items-center justify-between px-4">
            <button
              type="button"
              onClick={() => setFullscreenPreview(false)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-3 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>
          <div className="absolute inset-x-0 bottom-7 flex justify-center px-4">
            <button
              type="button"
              onClick={() => {
                setFullscreenPreview(false);
                setShowSystemSheet(true);
              }}
              className="inline-flex h-9 items-center justify-center rounded-full bg-white px-5 text-[11.5px] font-semibold text-[#111315] shadow-lg transition-transform hover:scale-[1.02]"
            >
              Set Live Wallpaper
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {pendingDelete && (
        <div
          data-testid="android-delete-dialog"
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full rounded-[22px] bg-white p-4 shadow-xl">
            <p className="font-display text-sm font-semibold text-[#111315]">
              Delete wallpaper?
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#636970]">
              Remove {toDisplayFileName(pendingDelete)} from your device vault.
              Built-in presets cannot be deleted.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="h-8 rounded-full px-3 text-[11px] font-medium text-[#111315] hover:bg-[#F6F6F3]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const idToDelete = pendingDelete.id;
                  setPendingDelete(null);
                  onDeleteWallpaper(idToDelete);
                }}
                className="h-8 rounded-full bg-[#FEF2F2] px-3.5 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Android System WallpaperManager Bottom Sheet */}
      {showSystemSheet && (
        <div
          data-testid="android-wallpaper-sheet"
          className="absolute inset-0 z-30 flex items-end bg-black/45 p-2.5"
        >
          <div className="w-full rounded-[24px] bg-white p-4 shadow-xl">
            <span
              aria-hidden="true"
              className="mx-auto mb-3 block h-1 w-8 rounded-full bg-[#D2D5D0]"
            />
            <p className="font-display text-sm font-semibold text-[#111315]">
              Set live wallpaper
            </p>
            <p className="mt-0.5 text-[11px] text-[#636970]">
              Apply &ldquo;{selectedWallpaper.name}&rdquo; via Android
              WallpaperManager
            </p>
            <div className="mt-3 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowSystemSheet(false);
                  onApplyLiveWallpaper(selectedWallpaper.id, 'home');
                }}
                className="flex h-9 w-full items-center justify-center rounded-full bg-[#0F766E] text-xs font-medium text-white hover:bg-[#0D635C]"
              >
                Home screen
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSystemSheet(false);
                  onApplyLiveWallpaper(selectedWallpaper.id, 'lock');
                }}
                className="flex h-9 w-full items-center justify-center rounded-full border border-[#E5E5E0] bg-[#FAFAFA] text-xs font-medium text-[#111315] hover:bg-[#F0F0EC]"
              >
                Home &amp; lock screen
              </button>
              <button
                type="button"
                onClick={() => setShowSystemSheet(false)}
                className="flex h-8 w-full items-center justify-center text-xs font-medium text-[#636970] hover:text-[#111315]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface BoutiqueSwitchRowProps {
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function BoutiqueSwitchRow({
  title,
  subtitle,
  checked,
  onChange,
}: BoutiqueSwitchRowProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2.5 px-3.5 py-2.5">
      <span className="min-w-0">
        <span className="block text-[11.5px] font-medium text-[#111315]">
          {title}
        </span>
        <span className="block text-[9.5px] text-[#636970]">{subtitle}</span>
      </span>
      <span className="relative inline-flex shrink-0 items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="h-5 w-9 rounded-full bg-[#D6D6D0] transition-colors peer-checked:bg-[#0F766E] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#0F766E]" />
        <span className="pointer-events-none absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}
