import { useMemo } from 'react';
import { ArrowUpRight, ShieldCheck, AlertTriangle } from 'lucide-react';
import { analyzeWallpaperHtml } from '../core/analyzer';
import type { SecurityPolicy, WallpaperItem } from '../core/types';

interface SecurityViewProps {
  wallpapers: WallpaperItem[];
  policy: SecurityPolicy;
  onUpdatePolicy: (patch: Partial<SecurityPolicy>) => void;
  onInspectWallpaper: (id: string) => void;
}

export function SecurityView({
  wallpapers,
  policy,
  onUpdatePolicy,
  onInspectWallpaper,
}: SecurityViewProps) {
  const audited = useMemo(
    () =>
      wallpapers.map((item) => ({
        item,
        analysis: analyzeWallpaperHtml(item.html, policy),
      })),
    [wallpapers, policy]
  );

  const policyControls: {
    key: keyof Pick<
      SecurityPolicy,
      | 'blockExternalNetwork'
      | 'enforceStrictCsp'
      | 'suspendWhenHidden'
      | 'disableFileUriAccess'
      | 'blockDynamicEval'
    >;
    title: string;
    detail: string;
    kotlinTarget: string;
  }[] = [
    {
      key: 'blockExternalNetwork',
      title: 'Zero-network WebView firewall',
      detail:
        'Omits INTERNET permission in AndroidManifest.xml and returns HTTP 403 for any outbound request.',
      kotlinTarget: 'HtmlWallpaperService.kt',
    },
    {
      key: 'enforceStrictCsp',
      title: 'Inject strict Content-Security-Policy',
      detail:
        'Restricts documents to local inline scripts/styles and data/blob media with zero external connect-src.',
      kotlinTarget: 'SecuritySanitizer.kt',
    },
    {
      key: 'suspendWhenHidden',
      title: 'Instant screen-off & occlusion suspension',
      detail:
        'Calls webView.onPause() and pauseTimers() immediately inside onVisibilityChanged(false) for zero idle battery drain.',
      kotlinTarget: 'HtmlWallpaperService.kt',
    },
    {
      key: 'disableFileUriAccess',
      title: 'Disable file:// & content:// URI access',
      detail:
        'Serves bundled assets strictly via WebViewAssetLoader to prevent local filesystem traversal.',
      kotlinTarget: 'HtmlWallpaperService.kt',
    },
    {
      key: 'blockDynamicEval',
      title: 'Reject eval() and Function() payloads',
      detail:
        'Blocks HTML uploads containing dynamic string-to-code execution before storing them in private app storage.',
      kotlinTarget: 'SecuritySanitizer.kt',
    },
  ];

  return (
    <div className="mx-auto max-w-[1380px] space-y-10 px-5 py-8 sm:px-8 lg:py-10">
      {/* Header */}
      <div className="border-b border-[#E5E5E0] pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111315] sm:text-3xl">
          Sandbox &amp; Runtime Security
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#5A6067]">
          Every policy switch below applies immediately to the live simulator and compiles directly into your exported Android Kotlin codebase.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* Left: High-Density Wallpaper Audit Table */}
        <section aria-label="Wallpaper static security audit" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Installed Wallpaper Audit
            </h2>
            <span className="font-mono text-xs text-[#6B727A] tabular-nums">
              {audited.filter((a) => a.analysis.verdict === 'Verified Offline').length}/
              {audited.length} verified offline
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E5E5E0] bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#6B727A]">
                  <th className="px-4 py-3 font-medium">Wallpaper</th>
                  <th className="px-4 py-3 text-right font-medium">Size</th>
                  <th className="px-4 py-3 text-right font-medium">Ext URLs</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEA]">
                {audited.map(({ item, analysis }) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-[#FAFAFA]"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#111315]">{item.name}</p>
                      <p className="text-xs text-[#6B727A]">
                        {item.source === 'builtin' ? 'Built-in' : 'Uploaded'} ·{' '}
                        {analysis.supportsTouch ? 'Touch' : 'Static'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#111315] tabular-nums">
                      {analysis.formattedSize}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#111315] tabular-nums">
                      {analysis.externalUrlCount}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          analysis.verdict === 'Verified Offline'
                            ? 'text-[#0F766E]'
                            : analysis.verdict === 'Blocked'
                              ? 'text-[#DC2626]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {analysis.verdict === 'Verified Offline' ? (
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{analysis.verdict}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectWallpaper(item.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-[#111315] hover:bg-[#ECECE7]"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Hardening Policy Controls */}
        <section aria-label="Android WebView sandbox policy" className="space-y-4">
          <h2 className="font-display text-base font-semibold text-[#111315]">
            Android Sandbox Policy
          </h2>

          <div className="divide-y divide-[#E5E5E0] rounded-xl border border-[#E5E5E0] bg-white">
            {policyControls.map((ctrl) => {
              const checked = policy[ctrl.key];
              return (
                <div
                  key={ctrl.key}
                  className="flex items-start justify-between gap-4 px-5 py-4"
                >
                  <div className="min-w-0">
                    <label
                      htmlFor={`policy-${ctrl.key}`}
                      className="block cursor-pointer text-sm font-medium text-[#111315]"
                    >
                      {ctrl.title}
                    </label>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#5A6067]">
                      {ctrl.detail}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#7A8087]">
                      {ctrl.kotlinTarget}
                    </p>
                  </div>
                  <input
                    id={`policy-${ctrl.key}`}
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onUpdatePolicy({ [ctrl.key]: e.target.checked })
                    }
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#0F766E]"
                  />
                </div>
              );
            })}

            {/* Payload Size Budget */}
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <label
                  htmlFor="policy-max-size"
                  className="block text-sm font-medium text-[#111315]"
                >
                  Max HTML file size
                </label>
                <p className="mt-0.5 text-xs text-[#5A6067]">
                  Keeps WebView cold-start under 20 ms on Android.
                </p>
              </div>
              <select
                id="policy-max-size"
                value={policy.maxFileSizeKb}
                onChange={(e) =>
                  onUpdatePolicy({ maxFileSizeKb: Number(e.target.value) })
                }
                className="h-9 rounded-lg border border-[#DCDBD6] bg-[#FAFAFA] px-2.5 font-mono text-xs text-[#111315] focus:border-[#0F766E] focus:outline-none"
              >
                <option value={128}>128 KB</option>
                <option value={256}>256 KB</option>
                <option value={512}>512 KB</option>
                <option value={1024}>1024 KB</option>
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
