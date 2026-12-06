import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Hand,
  Pause,
  Play,
  RotateCcw,
  WifiOff,
  Battery,
  Signal,
  Camera,
  Phone,
  MessageSquare,
  Compass,
  Calendar,
  Mail,
  Music,
  Settings,
} from 'lucide-react';
import { buildSandboxedPreviewHtml } from '../core/analyzer';
import type {
  AndroidBuildConfig,
  FpsCap,
  SecurityPolicy,
  WallpaperItem,
} from '../core/types';
import { AndroidAppUiOverlay } from './AndroidAppUiOverlay';

export type ScreenMode = 'app' | 'home' | 'lock' | 'clean';

interface PhonePreviewProps {
  wallpaper: WallpaperItem;
  wallpapers: WallpaperItem[];
  activeDefaultId: string;
  policy: SecurityPolicy;
  androidConfig: AndroidBuildConfig;
  fpsCap: FpsCap;
  initialMode?: ScreenMode;
  onSelectWallpaper: (id: string) => void;
  onDeleteWallpaper: (id: string) => void;
  onSetDefaultWallpaper: (id: string) => void;
  onOpenUpload: () => void;
  onChangeFpsCap: (fps: FpsCap) => void;
  onUpdatePolicy: (patch: Partial<SecurityPolicy>) => void;
}

export function PhonePreview({
  wallpaper,
  wallpapers,
  activeDefaultId,
  policy,
  androidConfig,
  fpsCap,
  initialMode = 'home',
  onSelectWallpaper,
  onDeleteWallpaper,
  onSetDefaultWallpaper,
  onOpenUpload,
  onChangeFpsCap,
  onUpdatePolicy,
}: PhonePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [screenMode, setScreenMode] = useState<ScreenMode>(initialMode);
  const [parallaxOffset, setParallaxOffset] = useState(0.5);
  const [paused, setPaused] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  const srcDoc = useMemo(
    () =>
      buildSandboxedPreviewHtml(wallpaper.html, {
        enforceStrictCsp: policy.enforceStrictCsp,
        blockExternalNetwork: policy.blockExternalNetwork,
        fpsCap,
        initialOffset: parallaxOffset,
        paused,
        touchEnabled,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      wallpaper.id,
      wallpaper.html,
      policy.enforceStrictCsp,
      policy.blockExternalNetwork,
      reloadNonce,
    ]
  );

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { channel: 'vellum-host', type: 'offset', value: parallaxOffset },
      '*'
    );
  }, [parallaxOffset]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { channel: 'vellum-host', type: 'visibility', visible: !paused },
      '*'
    );
  }, [paused]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { channel: 'vellum-host', type: 'fps', value: fpsCap },
      '*'
    );
  }, [fpsCap]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { channel: 'vellum-host', type: 'touch', enabled: touchEnabled },
      '*'
    );
  }, [touchEnabled]);

  const isLightWallpaper =
    screenMode === 'app' ||
    wallpaper.surfaceHex.toLowerCase().startsWith('#e') ||
    wallpaper.surfaceHex.toLowerCase().startsWith('#f');
  const statusTextClass = isLightWallpaper ? 'text-[#111315]' : 'text-white';
  const lockTextClass = isLightWallpaper ? 'text-[#111315]' : 'text-white';

  return (
    <div className="flex flex-col items-center">
      {/* Realistic Matte Anodized Android Hardware Shell */}
      <div className="relative w-[274px] sm:w-[292px] rounded-[42px] bg-[#17191C] p-[10px] shadow-[0_24px_60px_-20px_rgba(17,19,21,0.34)] ring-1 ring-black/15">
        {/* Hardware side buttons */}
        <span
          aria-hidden="true"
          className="absolute -right-[3px] top-24 h-10 w-[3px] rounded-r bg-[#2B2F35]"
        />
        <span
          aria-hidden="true"
          className="absolute -right-[3px] top-40 h-14 w-[3px] rounded-r bg-[#2B2F35]"
        />

        {/* Edge-to-edge OLED viewport */}
        <div
          data-testid="android-device-screen"
          data-screen-mode={screenMode}
          data-paused={paused ? 'true' : 'false'}
          className="relative aspect-[9/19] w-full overflow-hidden rounded-[33px] bg-[#0B0E11]"
        >
          {/* Sandboxed Interactive HTML Wallpaper (rendered beneath overlays) */}
          <iframe
            key={`${wallpaper.id}-${reloadNonce}`}
            ref={iframeRef}
            title={`Live preview of ${wallpaper.name}`}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className={`h-full w-full border-0 transition-opacity duration-200 ${
              paused ? 'opacity-70' : 'opacity-100'
            }`}
          />

          {/* Actual Material 3 Jetpack Compose Android App UI */}
          {screenMode === 'app' && (
            <AndroidAppUiOverlay
              wallpapers={wallpapers}
              selectedWallpaper={wallpaper}
              activeDefaultId={activeDefaultId}
              policy={policy}
              androidConfig={androidConfig}
              onSelectWallpaper={onSelectWallpaper}
              onDeleteWallpaper={onDeleteWallpaper}
              onApplyLiveWallpaper={(id, target) => {
                onSelectWallpaper(id);
                onSetDefaultWallpaper(id);
                setScreenMode(target);
              }}
              onOpenUpload={onOpenUpload}
              onChangeFpsCap={onChangeFpsCap}
              onTogglePolicyKey={(key, value) => onUpdatePolicy({ [key]: value })}
            />
          )}

          {/* Android Status Bar Overlay (non-blocking) */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 pt-3 text-[11px] font-medium tabular-nums ${statusTextClass}`}
          >
            <span>11:36</span>
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 rounded-full bg-[#090B0D] ring-1 ring-white/10"
            />
            <span className="flex items-center gap-1.5 opacity-90">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <Signal className="h-3 w-3" aria-hidden="true" />
              <Battery className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          {/* Lock Screen Clock Overlay */}
          {screenMode === 'lock' && (
            <div
              data-testid="lock-overlay"
              className={`pointer-events-none absolute inset-x-0 top-16 z-10 flex flex-col items-center px-6 text-center ${lockTextClass}`}
            >
              <p className="text-xs font-medium opacity-80">Sunday, Dec 6</p>
              <p className="mt-1 font-display text-[64px] font-semibold leading-none tracking-tight tabular-nums drop-shadow-sm">
                11:36
              </p>
              <p className="mt-4 text-[11px] opacity-75">
                Touch anywhere to interact with wallpaper
              </p>
            </div>
          )}

          {/* Android Home Screen Overlay */}
          {screenMode === 'home' && (
            <div
              data-testid="home-overlay"
              className="pointer-events-none absolute inset-x-0 bottom-8 top-14 z-10 flex flex-col justify-between px-5"
            >
              <div
                className={`mt-2 px-1 ${
                  isLightWallpaper ? 'text-[#111315]' : 'text-white'
                }`}
              >
                <p className="font-display text-xl font-medium tracking-tight">
                  Sun, Dec 6
                </p>
                <p className="mt-0.5 text-xs opacity-75">
                  {wallpaper.name} · {fpsCap} fps
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { icon: Calendar, label: 'Calendar' },
                    { icon: Mail, label: 'Mail' },
                    { icon: Music, label: 'Music' },
                    { icon: Settings, label: 'Settings' },
                  ].map(({ icon: Icon, label }) => (
                    <div key={label} className="flex flex-col items-center gap-1">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/18 text-white backdrop-blur-md ring-1 ring-white/20">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span
                        className={`text-[10px] font-medium ${
                          isLightWallpaper ? 'text-[#111315]/85' : 'text-white/85'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-4 gap-3 rounded-3xl bg-black/28 px-2.5 py-2.5 backdrop-blur-md ring-1 ring-white/15">
                  {[Phone, MessageSquare, Compass, Camera].map((Icon, idx) => (
                    <div key={idx} className="flex items-center justify-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/90 text-[#111315]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Paused / Screen-Off Power Save Scrim */}
          {paused && screenMode !== 'app' && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/45 backdrop-blur-[2px]">
              <div className="rounded-xl bg-[#111315]/90 px-4 py-2.5 text-center text-white ring-1 ring-white/15">
                <p className="text-xs font-medium">Engine Suspended</p>
                <p className="mt-0.5 text-[11px] text-white/70">
                  Zero CPU &amp; GPU draw while hidden
                </p>
              </div>
            </div>
          )}

          {/* Android Gesture Navigation Pill */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex justify-center">
            <span
              aria-hidden="true"
              className={`h-1 w-24 rounded-full ${
                isLightWallpaper ? 'bg-black/35' : 'bg-white/55'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Simulator Toolbar Below Hardware Frame */}
      <div className="mt-4 w-full max-w-[348px] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Preview overlay mode"
            className="inline-flex items-center rounded-lg border border-[#E5E5E0] bg-white p-1"
          >
            {(
              [
                { id: 'app', label: 'App UI' },
                { id: 'home', label: 'Home' },
                { id: 'lock', label: 'Lock' },
                { id: 'clean', label: 'Clean' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={screenMode === mode.id}
                onClick={() => setScreenMode(mode.id)}
                className={`h-8 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E] ${
                  screenMode === mode.id
                    ? 'bg-[#111315] text-white'
                    : 'text-[#5A6067] hover:text-[#111315]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={paused ? 'Resume wallpaper engine' : 'Pause wallpaper engine'}
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
              className={`inline-flex h-10 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E] ${
                paused
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-[#E5E5E0] bg-white text-[#111315] hover:bg-[#F0F0EC]'
              }`}
            >
              {paused ? (
                <Play className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              aria-label={
                touchEnabled ? 'Disable touch pass-through' : 'Enable touch pass-through'
              }
              aria-pressed={touchEnabled}
              onClick={() => setTouchEnabled((t) => !t)}
              className={`inline-flex h-10 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E] ${
                touchEnabled
                  ? 'border-[#E5E5E0] bg-white text-[#111315] hover:bg-[#F0F0EC]'
                  : 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              <Hand className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Reload wallpaper sandbox"
              onClick={() => {
                setPaused(false);
                setReloadNonce((n) => n + 1);
              }}
              className="inline-flex h-10 w-9 items-center justify-center rounded-lg border border-[#E5E5E0] bg-white text-[#111315] transition-colors hover:bg-[#F0F0EC] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Launcher Swipe Parallax Simulator */}
        <div className="space-y-1.5 px-0.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="launcher-parallax-slider" className="font-medium text-[#5A6067]">
              Launcher page swipe
            </label>
            <span className="font-mono text-[#111315] tabular-nums">
              {Math.round(parallaxOffset * 100)}%
            </span>
          </div>
          <input
            id="launcher-parallax-slider"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={parallaxOffset}
            onChange={(e) => setParallaxOffset(parseFloat(e.target.value))}
            className="vellum-slider w-full"
          />
        </div>
      </div>
    </div>
  );
}
