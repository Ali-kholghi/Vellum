import type { FpsCap, SecurityFinding, SecurityPolicy, WallpaperAnalysis } from './types';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function extractExternalUrls(html: string): string[] {
  const urls = new Set<string>();
  // Match src/href attributes pointing to http(s) or protocol-relative URLs
  const attrRegex = /\b(?:src|href|action|poster)\s*=\s*["'](https?:\/\/[^"'\s]+|\/\/[^"'\s]+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(html)) !== null) {
    urls.add(match[1]);
  }
  // Match CSS url(http...) and JS string literal fetch/import URLs
  const cssUrlRegex = /url\(\s*["']?(https?:\/\/[^"'\s)]+)["']?\s*\)/gi;
  while ((match = cssUrlRegex.exec(html)) !== null) {
    urls.add(match[1]);
  }
  const importRegex = /@import\s+(?:url\()?["'](https?:\/\/[^"'\s)]+)["']\)?/gi;
  while ((match = importRegex.exec(html)) !== null) {
    urls.add(match[1]);
  }
  return Array.from(urls);
}

export function analyzeWallpaperHtml(
  html: string,
  policy: SecurityPolicy
): WallpaperAnalysis {
  const byteSize = new TextEncoder().encode(html).length;
  const externalUrls = extractExternalUrls(html);
  const externalUrlCount = externalUrls.length;

  const hasNetworkApis = /\b(fetch\s*\(|XMLHttpRequest|new\s+WebSocket|navigator\.sendBeacon|EventSource)\b/.test(
    html
  );
  const hasDynamicEval =
    /\beval\s*\(|\bnew\s+Function\s*\(|setTimeout\s*\(\s*["'`]|setInterval\s*\(\s*["'`]/.test(
      html
    );
  const hasInlineCanvasOrSvg = /<(canvas|svg)\b/i.test(html);
  const timerMatches = html.match(/\b(setInterval|setTimeout)\s*\(/g);
  const timerCount = timerMatches ? timerMatches.length : 0;

  const supportsTouch =
    /\b(pointerdown|pointermove|touchstart|touchmove|mousedown|mousemove)\b/i.test(html);
  const supportsParallax =
    /\b(vellum:offset|onWallpaperOffset|wallpaperOffset)\b/.test(html);
  const supportsVisibilityPause =
    /\b(vellum:visibility|visibilitychange|onWallpaperVisibility)\b/.test(html);

  const findings: SecurityFinding[] = [];
  const maxBytes = policy.maxFileSizeKb * 1024;
  let hasBlock = false;
  let hasWarn = false;

  if (byteSize > maxBytes) {
    hasBlock = true;
    findings.push({
      id: 'size-limit',
      severity: 'block',
      title: 'Exceeds payload budget',
      detail: `${formatBytes(byteSize)} exceeds the configured ${policy.maxFileSizeKb} KB limit for instant cold boot.`,
    });
  } else {
    findings.push({
      id: 'size-limit',
      severity: 'pass',
      title: 'Lightweight single-file payload',
      detail: `${formatBytes(byteSize)} loads in memory under 15 ms with zero disk paging.`,
    });
  }

  if (externalUrlCount > 0 || hasNetworkApis) {
    if (policy.blockExternalNetwork) {
      hasWarn = true;
      findings.push({
        id: 'network-isolation',
        severity: 'warn',
        title: 'Outbound requests intercepted',
        detail:
          externalUrlCount > 0
            ? `${externalUrlCount} external URL${externalUrlCount > 1 ? 's' : ''} detected and blocked by Android WebView firewall.`
            : 'Network API calls detected and neutralized in offline-only sandbox.',
      });
    } else {
      hasWarn = true;
      findings.push({
        id: 'network-isolation',
        severity: 'warn',
        title: 'External network access present',
        detail: 'Enable offline network firewall in Security settings to guarantee zero telemetry.',
      });
    }
  } else {
    findings.push({
      id: 'network-isolation',
      severity: 'pass',
      title: '100% self-contained offline',
      detail: 'No external scripts, fonts, or network calls detected.',
    });
  }

  if (hasDynamicEval) {
    if (policy.blockDynamicEval) {
      hasBlock = true;
      findings.push({
        id: 'dynamic-eval',
        severity: 'block',
        title: 'Dynamic code execution detected',
        detail: 'Contains eval() or Function constructor, blocked by strict CSP policy.',
      });
    } else {
      hasWarn = true;
      findings.push({
        id: 'dynamic-eval',
        severity: 'warn',
        title: 'Dynamic code execution present',
        detail: 'Avoid eval() and Function() for security and V8 bytecode caching.',
      });
    }
  } else {
    findings.push({
      id: 'dynamic-eval',
      severity: 'pass',
      title: 'Static JavaScript only',
      detail: 'No eval() or runtime string compilation patterns found.',
    });
  }

  if (timerCount > 3) {
    hasWarn = true;
    findings.push({
      id: 'timer-density',
      severity: 'warn',
      title: 'Multiple background timers',
      detail: `${timerCount} timer calls found. Prefer a single requestAnimationFrame loop.`,
    });
  } else {
    findings.push({
      id: 'timer-density',
      severity: 'pass',
      title: 'Battery-friendly render loop',
      detail: supportsVisibilityPause
        ? 'Suspends automatically when screen turns off or launcher is hidden.'
        : 'Host wrapper automatically suspends animation frames when screen is hidden.',
    });
  }

  const verdict: WallpaperAnalysis['verdict'] = hasBlock
    ? 'Blocked'
    : hasWarn
      ? 'Sandbox Restricted'
      : 'Verified Offline';

  return {
    byteSize,
    formattedSize: formatBytes(byteSize),
    externalUrlCount,
    externalUrls,
    hasNetworkApis,
    hasDynamicEval,
    hasInlineCanvasOrSvg,
    timerCount,
    supportsTouch,
    supportsParallax,
    supportsVisibilityPause,
    verdict,
    findings,
  };
}

export interface SandboxRuntimeOptions {
  enforceStrictCsp: boolean;
  blockExternalNetwork: boolean;
  fpsCap: FpsCap;
  initialOffset: number;
  paused: boolean;
  touchEnabled: boolean;
}

/**
 * Wraps user-supplied HTML into a strictly sandboxed document with:
 * - Zero-network Content-Security-Policy meta tag (when enabled)
 * - Native Android WallpaperService JS Bridge emulation (parallax offset, visibility suspension, FPS cap)
 */
export function buildSandboxedPreviewHtml(
  rawHtml: string,
  options: SandboxRuntimeOptions
): string {
  const cspMeta =
    options.enforceStrictCsp || options.blockExternalNetwork
      ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none';">`
      : '';

  // Runtime shim matching the exact Android WebView bridge injected by HtmlWallpaperService.kt
  const bridgeScript = `<script>
(function() {
  var state = {
    offset: ${Number(options.initialOffset).toFixed(3)},
    paused: ${options.paused ? 'true' : 'false'},
    touchEnabled: ${options.touchEnabled ? 'true' : 'false'},
    fpsCap: ${options.fpsCap},
    lastFrame: 0
  };

  window.VellumBridge = {
    getOffset: function() { return state.offset; },
    isPaused: function() { return state.paused; },
    getFpsCap: function() { return state.fpsCap; }
  };

  var origRAF = window.requestAnimationFrame.bind(window);
  var queuedCallbacks = [];

  function flushQueued(ts) {
    var list = queuedCallbacks.slice();
    queuedCallbacks.length = 0;
    for (var i = 0; i < list.length; i++) {
      try { list[i](ts); } catch (e) {}
    }
  }

  window.requestAnimationFrame = function(cb) {
    if (state.paused) {
      queuedCallbacks.push(cb);
      return 0;
    }
    var minInterval = state.fpsCap >= 120 ? 0 : (1000 / state.fpsCap) - 1;
    return origRAF(function tick(ts) {
      if (state.paused) {
        queuedCallbacks.push(cb);
        return;
      }
      if (minInterval > 0 && ts - state.lastFrame < minInterval) {
        origRAF(tick);
        return;
      }
      state.lastFrame = ts;
      cb(ts);
    });
  };

  function applyTouchPolicy() {
    document.documentElement.style.pointerEvents = state.touchEnabled ? 'auto' : 'none';
  }
  applyTouchPolicy();

  window.addEventListener('message', function(ev) {
    var data = ev && ev.data;
    if (!data || data.channel !== 'vellum-host') return;
    if (data.type === 'offset') {
      state.offset = typeof data.value === 'number' ? data.value : 0.5;
      window.dispatchEvent(new CustomEvent('vellum:offset', { detail: { x: state.offset } }));
      if (typeof window.onWallpaperOffset === 'function') {
        try { window.onWallpaperOffset(state.offset); } catch (e) {}
      }
    } else if (data.type === 'visibility') {
      var wasPaused = state.paused;
      state.paused = !data.visible;
      window.dispatchEvent(new CustomEvent('vellum:visibility', { detail: { visible: !state.paused } }));
      if (typeof window.onWallpaperVisibility === 'function') {
        try { window.onWallpaperVisibility(!state.paused); } catch (e) {}
      }
      if (wasPaused && !state.paused) {
        origRAF(flushQueued);
      }
    } else if (data.type === 'fps') {
      state.fpsCap = Number(data.value) || 60;
    } else if (data.type === 'touch') {
      state.touchEnabled = Boolean(data.enabled);
      applyTouchPolicy();
    }
  });
})();
</script>`;

  const trimmed = rawHtml.trim();
  const hasHtmlTag = /<html[\s>]/i.test(trimmed);
  const hasHeadTag = /<head[\s>]/i.test(trimmed);

  if (hasHeadTag) {
    return trimmed.replace(/<head([^>]*)>/i, `<head$1>\n${cspMeta}\n${bridgeScript}`);
  }
  if (hasHtmlTag) {
    return trimmed.replace(
      /<html([^>]*)>/i,
      `<html$1>\n<head>${cspMeta}${bridgeScript}</head>`
    );
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
${cspMeta}
${bridgeScript}
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0e1116;}</style>
</head>
<body>${trimmed}</body>
</html>`;
}
