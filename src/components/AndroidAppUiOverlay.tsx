import { useState } from 'react';
import {
  Check,
  Layers,
  Plus,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { analyzeWallpaperHtml } from '../core/analyzer';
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
  onApplyLiveWallpaper: (id: string, target: 'home' | 'lock') => void;
  onOpenUpload: () => void;
  onChangeFpsCap: (fps: FpsCap) => void;
  onTogglePolicyKey: (
    key: 'blockExternalNetwork' | 'suspendWhenHidden' | 'enforceStrictCsp',
    value: boolean
  ) => void;
}

export function AndroidAppUiOverlay({
  wallpapers,
  selectedWallpaper,
  activeDefaultId,
  policy,
  androidConfig,
  onSelectWallpaper,
  onApplyLiveWallpaper,
  onOpenUpload,
  onChangeFpsCap,
  onTogglePolicyKey,
}: AndroidAppUiOverlayProps) {
  const [appTab, setAppTab] = useState<'wallpapers' | 'settings'>('wallpapers');
  const [showSystemSheet, setShowSystemSheet] = useState(false);

  const selectedAnalysis = analyzeWallpaperHtml(selectedWallpaper.html, policy);

  return (
    <div
      data-testid="android-apk-ui"
      className="absolute inset-0 z-10 flex flex-col bg-[#F5F6F4] pt-9 text-[#14171A]"
    >
      {/* Material 3 Top App Bar */}
      <div className="flex items-center justify-between px-4 pb-2.5 pt-1">
        <div className="min-w-0">
          <p className="font-display text-[17px] font-semibold tracking-tight text-[#111315]">
            {androidConfig.appName.trim() || 'Vellum'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#DCEEEB] px-3 text-[11px] font-semibold text-[#0C5E57] transition-colors hover:bg-[#CBE6E2] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Import HTML</span>
        </button>
      </div>

      {/* Main Scrollable Material 3 Content */}
      <div className="flex-1 overflow-y-auto px-3.5 pb-4">
        {appTab === 'wallpapers' ? (
          <div className="space-y-3.5">
            {/* Active Selected Wallpaper Hero Card */}
            <div className="overflow-hidden rounded-[22px] border border-[#E2E4DF] bg-white">
              <div
                className="relative h-28 w-full px-3.5 py-3 flex flex-col justify-between text-white"
                style={{
                  background: `radial-gradient(circle at 26% 28%, ${selectedWallpaper.accentHex}cc 0%, transparent 65%), linear-gradient(155deg, ${selectedWallpaper.surfaceHex} 0%, #161B20 100%)`,
                }}
              >
                <div className="flex items-center justify-between text-[10px] text-white/85">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    <span>{selectedAnalysis.verdict}</span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {selectedAnalysis.formattedSize}
                  </span>
                </div>
                <div>
                  <p className="font-display text-sm font-semibold leading-tight">
                    {selectedWallpaper.name}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-white/75">
                    {selectedWallpaper.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <span className="text-[11px] text-[#5A6067]">
                  {selectedWallpaper.id === activeDefaultId
                    ? 'Active on device'
                    : 'Ready to apply'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSystemSheet(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0F766E] px-3.5 text-[11px] font-medium text-white transition-colors hover:bg-[#0D635C] whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Set Live Wallpaper</span>
                </button>
              </div>
            </div>

            {/* Installed HTML Wallpapers List */}
            <div className="space-y-1.5">
              <p className="px-1 text-[11px] font-medium text-[#5A6067]">
                Local Vault ({wallpapers.length})
              </p>
              <div className="space-y-1.5">
                {wallpapers.map((item) => {
                  const isSelected = item.id === selectedWallpaper.id;
                  const isDefault = item.id === activeDefaultId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={`Select ${item.name} in Android app`}
                      onClick={() => onSelectWallpaper(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-2xl border px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-[#0F766E] bg-white'
                          : 'border-[#E5E6E1] bg-white/80 hover:bg-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-9 w-9 shrink-0 rounded-xl border border-black/10"
                        style={{
                          background: `linear-gradient(135deg, ${item.surfaceHex} 10%, ${item.accentHex} 100%)`,
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-[#111315]">
                          {item.name}
                        </span>
                        <span className="block truncate text-[10px] text-[#6B727A]">
                          {item.source === 'builtin' ? 'Bundled asset' : 'Imported .html'}
                          {isDefault ? ' · Active' : ''}
                        </span>
                      </span>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Android App Settings Screen */
          <div className="space-y-3">
            <div className="rounded-2xl border border-[#E2E4DF] bg-white p-3 space-y-2.5">
              <p className="text-[11px] font-semibold text-[#111315]">
                Battery &amp; Frame Rate
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {([30, 60, 120] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => onChangeFpsCap(fps)}
                    className={`h-8 rounded-xl font-mono text-[11px] font-medium tabular-nums transition-colors ${
                      policy.defaultFpsCap === fps
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-[#F1F2EE] text-[#4B525A]'
                    }`}
                  >
                    {fps} fps
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#ECEEE9] rounded-2xl border border-[#E2E4DF] bg-white">
              <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                <div>
                  <span className="block text-xs font-medium text-[#111315]">
                    Offline firewall
                  </span>
                  <span className="block text-[10px] text-[#6B727A]">
                    Block all WebView network calls
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={policy.blockExternalNetwork}
                  onChange={(e) =>
                    onTogglePolicyKey('blockExternalNetwork', e.target.checked)
                  }
                  className="h-4 w-4 accent-[#0F766E]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                <div>
                  <span className="block text-xs font-medium text-[#111315]">
                    Pause when hidden
                  </span>
                  <span className="block text-[10px] text-[#6B727A]">
                    Zero draw on screen-off
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={policy.suspendWhenHidden}
                  onChange={(e) =>
                    onTogglePolicyKey('suspendWhenHidden', e.target.checked)
                  }
                  className="h-4 w-4 accent-[#0F766E]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5">
                <div>
                  <span className="block text-xs font-medium text-[#111315]">
                    Strict CSP sandbox
                  </span>
                  <span className="block text-[10px] text-[#6B727A]">
                    Enforce local-only execution
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={policy.enforceStrictCsp}
                  onChange={(e) =>
                    onTogglePolicyKey('enforceStrictCsp', e.target.checked)
                  }
                  className="h-4 w-4 accent-[#0F766E]"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-[#E2E4DF] bg-white px-3 py-2.5 text-[10px] text-[#5A6067] space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-[#111315]">
                <Smartphone className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>
                  {androidConfig.packageId} · v{androidConfig.versionName}
                </span>
              </div>
              <p>Zero INTERNET permission · Native WallpaperService</p>
            </div>
          </div>
        )}
      </div>

      {/* Material 3 Bottom Navigation Bar */}
      <div className="grid grid-cols-2 border-t border-[#E2E4DF] bg-white px-4 pb-5 pt-2">
        <button
          type="button"
          aria-pressed={appTab === 'wallpapers'}
          onClick={() => setAppTab('wallpapers')}
          className="flex flex-col items-center gap-0.5 text-[10px] font-medium"
        >
          <span
            className={`flex h-6 w-12 items-center justify-center rounded-full transition-colors ${
              appTab === 'wallpapers'
                ? 'bg-[#DCEEEB] text-[#0C5E57]'
                : 'text-[#5A6067]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className={appTab === 'wallpapers' ? 'text-[#111315]' : 'text-[#5A6067]'}>
            Wallpapers
          </span>
        </button>

        <button
          type="button"
          aria-pressed={appTab === 'settings'}
          onClick={() => setAppTab('settings')}
          className="flex flex-col items-center gap-0.5 text-[10px] font-medium"
        >
          <span
            className={`flex h-6 w-12 items-center justify-center rounded-full transition-colors ${
              appTab === 'settings'
                ? 'bg-[#DCEEEB] text-[#0C5E57]'
                : 'text-[#5A6067]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className={appTab === 'settings' ? 'text-[#111315]' : 'text-[#5A6067]'}>
            Settings
          </span>
        </button>
      </div>

      {/* Android System WallpaperManager Bottom Sheet */}
      {showSystemSheet && (
        <div
          data-testid="android-wallpaper-sheet"
          className="absolute inset-0 z-20 flex items-end bg-black/45 p-2.5"
        >
          <div className="w-full rounded-[24px] bg-white p-4 shadow-xl">
            <span
              aria-hidden="true"
              className="mx-auto mb-3 block h-1 w-8 rounded-full bg-[#D2D5D0]"
            />
            <p className="font-display text-sm font-semibold text-[#111315]">
              Set live wallpaper
            </p>
            <p className="mt-0.5 text-[11px] text-[#5A6067]">
              Apply &ldquo;{selectedWallpaper.name}&rdquo; via Android WallpaperManager
            </p>
            <div className="mt-3 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowSystemSheet(false);
                  onApplyLiveWallpaper(selectedWallpaper.id, 'home');
                }}
                className="flex h-9 w-full items-center justify-center rounded-xl bg-[#0F766E] text-xs font-medium text-white hover:bg-[#0D635C]"
              >
                Home screen
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSystemSheet(false);
                  onApplyLiveWallpaper(selectedWallpaper.id, 'lock');
                }}
                className="flex h-9 w-full items-center justify-center rounded-xl border border-[#DCDBD6] bg-[#FAFAFA] text-xs font-medium text-[#111315] hover:bg-[#F0F0EC]"
              >
                Home &amp; lock screen
              </button>
              <button
                type="button"
                onClick={() => setShowSystemSheet(false)}
                className="flex h-8 w-full items-center justify-center text-xs font-medium text-[#5A6067] hover:text-[#111315]"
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
