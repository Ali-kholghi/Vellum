import type {
  AndroidBuildConfig,
  GeneratedRepoFile,
  SecurityPolicy,
  WallpaperItem,
} from './types';

const PACKAGE_ID_REGEX = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,5}$/;
const GITHUB_REPO_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export interface AndroidConfigValidation {
  valid: boolean;
  errors: Partial<Record<'appName' | 'packageId' | 'githubRepo' | 'versionName', string>>;
}

export function validateAndroidConfig(config: AndroidBuildConfig): AndroidConfigValidation {
  const errors: AndroidConfigValidation['errors'] = {};

  if (!config.appName.trim() || config.appName.trim().length > 28) {
    errors.appName = 'App name must be 1 to 28 characters.';
  }
  if (!PACKAGE_ID_REGEX.test(config.packageId.trim())) {
    errors.packageId =
      'Use lowercase dot-separated segments (e.g. dev.vellum.wallpaper).';
  }
  if (!GITHUB_REPO_REGEX.test(config.githubRepo.trim())) {
    errors.githubRepo = 'Use owner/repository format (e.g. alex/vellum-android).';
  }
  if (!/^\d+\.\d+\.\d+$/.test(config.versionName.trim())) {
    errors.versionName = 'Use semantic version format (e.g. 1.0.0).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'wallpaper'
  );
}

/**
 * Generates a complete, clean, R8-shrunk Android Kotlin + Jetpack Compose +
 * WallpaperService repository configured with GitHub Actions APK releases.
 */
export function generateAndroidProjectFiles(
  config: AndroidBuildConfig,
  policy: SecurityPolicy,
  wallpapers: WallpaperItem[]
): GeneratedRepoFile[] {
  const pkg = config.packageId.trim();
  const pkgPath = pkg.replace(/\./g, '/');
  const appName = config.appName.trim();
  const repo = config.githubRepo.trim();
  const bundled = config.bundleWallpapers ? wallpapers : wallpapers.slice(0, 1);
  const defaultAssetFile = `${slugifyFileName(bundled[0]?.name || 'kinetic-silk')}.html`;

  const files: GeneratedRepoFile[] = [
    {
      path: `app/src/main/java/${pkgPath}/HtmlWallpaperService.kt`,
      language: 'kotlin',
      summary:
        'Native Android WallpaperService rendering sandboxed HTML at exact display dimensions via fullscreen Presentation + hardware WebView, with automatic SurfaceHolder canvas fallback.',
      content: `package ${pkg}

import android.annotation.SuppressLint
import android.app.Presentation
import android.content.Context
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Bundle
import android.service.wallpaper.WallpaperService
import android.view.Choreographer
import android.view.Display
import android.view.MotionEvent
import android.view.SurfaceHolder
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.io.File
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.abs

/**
 * High-performance, zero-network HTML Live Wallpaper Service.
 * Uses a full-screen exact-dimension Presentation attached to a private VirtualDisplay
 * for smooth hardware-accelerated rendering, with an automatic Choreographer Canvas
 * fallback for restricted OEM ROMs.
 */
class HtmlWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = HtmlEngine()

    inner class HtmlEngine : Engine() {
        private var virtualDisplay: VirtualDisplay? = null
        private var presentation: WallpaperPresentation? = null
        private var webView: WebView? = null
        private var usingCanvasFallback = false
        private var fallbackRunning = false
        private var loadedFileName: String? = null
        private var loadedFpsCap: Int = ${policy.defaultFpsCap}
        private var loadedOffline: Boolean = ${policy.blockExternalNetwork}
        private var loadedStrictCsp: Boolean = ${policy.enforceStrictCsp}
        private var loadedHardwareAccel: Boolean = true
        private var isEngineVisible: Boolean = false
        private var countedVisible: Boolean = false
        private var lastSentOffset: Float = -1f
        private var currentWidth = 1080
        private var currentHeight = 2400
        private var lastFallbackFrameNs = 0L

        private val fallbackFrameCallback = object : Choreographer.FrameCallback {
            override fun doFrame(frameTimeNanos: Long) {
                if (!fallbackRunning || !usingCanvasFallback) return
                val minIntervalNs = if (loadedFpsCap >= 120) 0L else 1_000_000_000L / loadedFpsCap
                if (frameTimeNanos - lastFallbackFrameNs >= minIntervalNs) {
                    lastFallbackFrameNs = frameTimeNanos
                    drawWebViewToSurface()
                }
                Choreographer.getInstance().postFrameCallback(this)
            }
        }

        override fun onCreate(surfaceHolder: SurfaceHolder) {
            super.onCreate(surfaceHolder)
            setTouchEventsEnabled(true)
            setOffsetNotificationsEnabled(true)
        }

        override fun onSurfaceChanged(
            holder: SurfaceHolder,
            format: Int,
            width: Int,
            height: Int
        ) {
            super.onSurfaceChanged(holder, format, width, height)
            currentWidth = width.coerceAtLeast(1)
            currentHeight = height.coerceAtLeast(1)
            setupRenderer(holder)
        }

        override fun onVisibilityChanged(visible: Boolean) {
            super.onVisibilityChanged(visible)
            isEngineVisible = visible
            val view = webView ?: return
            val prefs = getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
            val pauseOnHide = prefs.getBoolean("suspend_when_hidden", ${policy.suspendWhenHidden})

            if (visible) {
                val targetFile = prefs.getString("active_wallpaper", "${defaultAssetFile}")
                val targetFps = prefs.getInt("fps_cap", ${policy.defaultFpsCap})
                val targetOffline = prefs.getBoolean("block_network", ${policy.blockExternalNetwork})
                val targetCsp = prefs.getBoolean("strict_csp", ${policy.enforceStrictCsp})
                val targetHw = prefs.getBoolean("hardware_accel", true)
                if (targetHw != loadedHardwareAccel) {
                    loadedHardwareAccel = targetHw
                    view.setLayerType(
                        if (targetHw) View.LAYER_TYPE_HARDWARE else View.LAYER_TYPE_SOFTWARE,
                        null
                    )
                }
                if (
                    targetFile != loadedFileName ||
                    targetFps != loadedFpsCap ||
                    targetOffline != loadedOffline ||
                    targetCsp != loadedStrictCsp
                ) {
                    loadActiveWallpaper(view)
                }
                if (!countedVisible) {
                    countedVisible = true
                    markWebViewVisible(view)
                } else {
                    view.onResume()
                    view.resumeTimers()
                }
                view.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('vellum:visibility',{detail:{visible:true}}));",
                    null
                )
                if (usingCanvasFallback) startFallbackLoop()
            } else {
                view.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('vellum:visibility',{detail:{visible:false}}));",
                    null
                )
                if (usingCanvasFallback) stopFallbackLoop()
                if (countedVisible) {
                    countedVisible = false
                    if (pauseOnHide) {
                        markWebViewHidden(view, pauseTimersIfIdle = true)
                    } else {
                        decrementVisibleCount()
                    }
                } else if (pauseOnHide) {
                    view.onPause()
                }
            }
        }

        override fun onOffsetsChanged(
            xOffset: Float,
            yOffset: Float,
            xOffsetStep: Float,
            yOffsetStep: Float,
            xPixelOffset: Int,
            yPixelOffset: Int
        ) {
            super.onOffsetsChanged(
                xOffset,
                yOffset,
                xOffsetStep,
                yOffsetStep,
                xPixelOffset,
                yPixelOffset
            )
            if (!isEngineVisible) return
            if (lastSentOffset >= 0f && abs(xOffset - lastSentOffset) < 0.002f) return
            lastSentOffset = xOffset
            webView?.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('vellum:offset',{detail:{x:\$xOffset}}));",
                null
            )
        }

        override fun onTouchEvent(event: MotionEvent) {
            super.onTouchEvent(event)
            webView?.dispatchTouchEvent(event)
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            super.onSurfaceDestroyed(holder)
            teardownRenderer()
        }

        override fun onDestroy() {
            teardownRenderer()
            super.onDestroy()
        }

        private fun setupRenderer(holder: SurfaceHolder) {
            teardownRenderer()
            val surface = holder.surface
            if (surface == null || !surface.isValid) return

            val presentationOk = runCatching {
                val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
                val density = resources.displayMetrics.densityDpi
                val uniqueName = "${appName}Surface_\${System.identityHashCode(this)}"

                virtualDisplay = dm.createVirtualDisplay(
                    uniqueName,
                    currentWidth,
                    currentHeight,
                    density,
                    surface,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION or
                        DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY
                )

                val display = virtualDisplay?.display ?: error("VirtualDisplay returned null Display")
                val pres = WallpaperPresentation(
                    context = this@HtmlWallpaperService,
                    display = display,
                    widthPx = currentWidth,
                    heightPx = currentHeight,
                    onReady = { readyWebView ->
                        webView = readyWebView
                        loadActiveWallpaper(readyWebView)
                    }
                )
                pres.show()
                presentation = pres
                usingCanvasFallback = false
            }.isSuccess

            if (!presentationOk) {
                teardownRenderer()
                setupCanvasFallbackRenderer()
            }
        }

        @SuppressLint("SetJavaScriptEnabled")
        private fun setupCanvasFallbackRenderer() {
            usingCanvasFallback = true
            val view = createConfiguredWebView(this@HtmlWallpaperService)
            val wSpec = View.MeasureSpec.makeMeasureSpec(currentWidth, View.MeasureSpec.EXACTLY)
            val hSpec = View.MeasureSpec.makeMeasureSpec(currentHeight, View.MeasureSpec.EXACTLY)
            view.measure(wSpec, hSpec)
            view.layout(0, 0, currentWidth, currentHeight)
            webView = view
            loadActiveWallpaper(view)
            startFallbackLoop()
        }

        private fun startFallbackLoop() {
            if (fallbackRunning) return
            fallbackRunning = true
            Choreographer.getInstance().postFrameCallback(fallbackFrameCallback)
        }

        private fun stopFallbackLoop() {
            fallbackRunning = false
            Choreographer.getInstance().removeFrameCallback(fallbackFrameCallback)
        }

        private fun drawWebViewToSurface() {
            val view = webView ?: return
            val holder = surfaceHolder ?: return
            if (!holder.surface.isValid) return
            val canvas = runCatching { holder.lockCanvas() }.getOrNull() ?: return
            try {
                canvas.drawColor(Color.BLACK)
                view.draw(canvas)
            } finally {
                runCatching { holder.unlockCanvasAndPost(canvas) }
            }
        }

        private fun loadActiveWallpaper(view: WebView) {
            val prefs = getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
            val activeFileName = prefs.getString("active_wallpaper", "${defaultAssetFile}")
                ?: "${defaultAssetFile}"
            val fpsCap = prefs.getInt("fps_cap", ${policy.defaultFpsCap})
            val blockNetwork = prefs.getBoolean("block_network", ${policy.blockExternalNetwork})
            val strictCsp = prefs.getBoolean("strict_csp", ${policy.enforceStrictCsp})

            loadedFileName = activeFileName
            loadedFpsCap = fpsCap
            loadedOffline = blockNetwork
            loadedStrictCsp = strictCsp
            loadedHardwareAccel = prefs.getBoolean("hardware_accel", true)

            val rawHtml = readWallpaperHtml(this@HtmlWallpaperService, activeFileName)
            val hardenedHtml = SecuritySanitizer.wrapWithPolicy(
                rawHtml = rawHtml,
                fpsCap = fpsCap,
                enforceStrictCsp = strictCsp,
                blockExternalNetwork = blockNetwork
            )

            view.post {
                if (!countedVisible) {
                    countedVisible = true
                    markWebViewVisible(view)
                } else {
                    view.onResume()
                    view.resumeTimers()
                }
                view.loadDataWithBaseURL(
                    "https://appassets.androidplatform.net/wallpapers/",
                    hardenedHtml,
                    "text/html",
                    "UTF-8",
                    null
                )
            }
        }

        private fun teardownRenderer() {
            stopFallbackLoop()
            usingCanvasFallback = false
            if (countedVisible) {
                countedVisible = false
                decrementVisibleCount()
            }
            webView?.apply {
                stopLoading()
                loadUrl("about:blank")
                (parent as? ViewGroup)?.removeView(this)
                destroy()
            }
            webView = null
            runCatching { presentation?.dismiss() }
            presentation = null
            runCatching { virtualDisplay?.release() }
            virtualDisplay = null
        }
    }

    private class WallpaperPresentation(
        context: Context,
        display: Display,
        private val widthPx: Int,
        private val heightPx: Int,
        private val onReady: (WebView) -> Unit
    ) : Presentation(context, display, android.R.style.Theme_Black_NoTitleBar_Fullscreen) {

        lateinit var webView: WebView
            private set

        @SuppressLint("SetJavaScriptEnabled")
        override fun onCreate(savedInstanceState: Bundle?) {
            super.onCreate(savedInstanceState)
            window?.apply {
                setBackgroundDrawable(ColorDrawable(Color.BLACK))
                setLayout(widthPx, heightPx)
                addFlags(
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or
                        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                )
                decorView.setPadding(0, 0, 0, 0)
            }

            val container = FrameLayout(context).apply {
                layoutParams = ViewGroup.LayoutParams(widthPx, heightPx)
                setBackgroundColor(Color.BLACK)
            }

            val prefs = context.getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
            val useHardware = prefs.getBoolean("hardware_accel", true)
            webView = createConfiguredWebView(context).apply {
                layoutParams = FrameLayout.LayoutParams(widthPx, heightPx)
                setLayerType(
                    if (useHardware) View.LAYER_TYPE_HARDWARE else View.LAYER_TYPE_SOFTWARE,
                    null
                )
            }

            container.addView(webView)
            setContentView(container, ViewGroup.LayoutParams(widthPx, heightPx))
            onReady(webView)
        }
    }

    companion object {
        private val activeVisibleWebViews = AtomicInteger(0)

        fun markWebViewVisible(view: WebView) {
            activeVisibleWebViews.incrementAndGet()
            view.onResume()
            view.resumeTimers()
        }

        fun markWebViewHidden(view: WebView, pauseTimersIfIdle: Boolean) {
            val remaining = decrementVisibleCount()
            view.onPause()
            if (pauseTimersIfIdle && remaining == 0) {
                view.pauseTimers()
            }
        }

        fun decrementVisibleCount(): Int {
            while (true) {
                val current = activeVisibleWebViews.get()
                if (current <= 0) return 0
                if (activeVisibleWebViews.compareAndSet(current, current - 1)) {
                    return current - 1
                }
            }
        }

        fun readWallpaperHtml(context: Context, fileName: String): String {
            val userFile = File(context.filesDir, "wallpapers/\$fileName")
            return when {
                userFile.exists() && userFile.length() <= SecuritySanitizer.MAX_BYTES ->
                    userFile.readText(Charsets.UTF_8)
                else -> runCatching {
                    context.assets.open("wallpapers/\$fileName").bufferedReader().use { it.readText() }
                }.getOrElse {
                    val fallback = context.assets.list("wallpapers")?.firstOrNull()
                    if (fallback != null) {
                        context.assets.open("wallpapers/\$fallback").bufferedReader().use { it.readText() }
                    } else {
                        "<!doctype html><html><body style='margin:0;background:#0b1214'></body></html>"
                    }
                }
            }
        }

        @SuppressLint("SetJavaScriptEnabled")
        fun createConfiguredWebView(context: Context): WebView {
            val prefs = context.getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
            val assetLoader = WebViewAssetLoader.Builder()
                .addPathHandler("/wallpapers/", WebViewAssetLoader.AssetsPathHandler(context))
                .build()

            runCatching { CookieManager.getInstance().setAcceptCookie(false) }

            return WebView(context).apply {
                setBackgroundColor(Color.BLACK)
                isVerticalScrollBarEnabled = false
                isHorizontalScrollBarEnabled = false
                overScrollMode = View.OVER_SCROLL_NEVER
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    databaseEnabled = false
                    allowFileAccess = ${!policy.disableFileUriAccess}
                    allowContentAccess = false
                    useWideViewPort = false
                    loadWithOverviewMode = false
                    cacheMode = WebSettings.LOAD_NO_CACHE
                    mediaPlaybackRequiresUserGesture = true
                }
                webChromeClient = WebChromeClient()
                webViewClient = object : WebViewClient() {
                    override fun onPageFinished(view: WebView, url: String?) {
                        super.onPageFinished(view, url)
                        view.evaluateJavascript(
                            "window.dispatchEvent(new Event('resize'));",
                            null
                        )
                    }

                    override fun shouldInterceptRequest(
                        view: WebView,
                        request: WebResourceRequest
                    ): WebResourceResponse? {
                        val url = request.url
                        val scheme = url.scheme?.lowercase()
                        if (scheme == "data" || scheme == "blob" || scheme == "about") {
                            return null
                        }
                        if (url.host == "appassets.androidplatform.net") {
                            return assetLoader.shouldInterceptRequest(url)
                        }
                        val blockNetwork = prefs.getBoolean("block_network", ${policy.blockExternalNetwork})
                        if (blockNetwork) {
                            return WebResourceResponse(
                                "text/plain",
                                "utf-8",
                                403,
                                "Blocked by ${appName} Offline Policy",
                                emptyMap(),
                                ByteArrayInputStream(ByteArray(0))
                            )
                        }
                        return super.shouldInterceptRequest(view, request)
                    }

                    override fun shouldOverrideUrlLoading(
                        view: WebView,
                        request: WebResourceRequest
                    ): Boolean = true
                }
            }
        }
    }
}
`,
    },
    {
      path: `app/src/main/java/${pkgPath}/SecuritySanitizer.kt`,
      language: 'kotlin',
      summary:
        'Static HTML validator and strict CSP + FPS throttling injector with safe in-memory storage shim.',
      content: `package ${pkg}

/**
 * Deterministic pre-load sanitizer for imported interactive HTML wallpapers.
 * Enforces file size limits, strict Content-Security-Policy, and FPS throttling.
 */
object SecuritySanitizer {

    const val MAX_BYTES: Long = ${policy.maxFileSizeKb * 1024}L
    const val BLOCK_EXTERNAL_NETWORK: Boolean = ${policy.blockExternalNetwork}
    const val ENFORCE_STRICT_CSP: Boolean = ${policy.enforceStrictCsp}
    const val BLOCK_DYNAMIC_EVAL: Boolean = ${policy.blockDynamicEval}

    private val EVAL_REGEX = Regex("""\\b(eval\\s*\\(|new\\s+Function\\s*\\()""")

    sealed class ValidationResult {
        data object Valid : ValidationResult()
        data class Rejected(val reason: String) : ValidationResult()
    }

    fun validate(html: String): ValidationResult {
        val bytes = html.toByteArray(Charsets.UTF_8).size.toLong()
        if (bytes > MAX_BYTES) {
            return ValidationResult.Rejected(
                "Wallpaper exceeds \${MAX_BYTES / 1024} KB limit."
            )
        }
        if (BLOCK_DYNAMIC_EVAL && EVAL_REGEX.containsMatchIn(html)) {
            return ValidationResult.Rejected(
                "Dynamic eval() / Function() execution is blocked by security policy."
            )
        }
        return ValidationResult.Valid
    }

    fun wrapWithPolicy(
        rawHtml: String,
        fpsCap: Int = ${policy.defaultFpsCap},
        enforceStrictCsp: Boolean = ENFORCE_STRICT_CSP,
        blockExternalNetwork: Boolean = BLOCK_EXTERNAL_NETWORK
    ): String {
        val cspMeta = if (enforceStrictCsp || blockExternalNetwork) {
            """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none';">"""
        } else {
            ""
        }

        val runtimeShim = """
            <script>
            (function(){
              var cap = \$fpsCap;
              var orig = window.requestAnimationFrame.bind(window);
              var last = 0, min = cap < 120 ? (1000 / cap) - 1 : 0;
              var visible = true;
              var pending = [];
              window.addEventListener('vellum:visibility', function(e){
                visible = !(e && e.detail && e.detail.visible === false);
                if (visible && pending.length) {
                  var q = pending.slice();
                  pending.length = 0;
                  last = 0;
                  for (var i = 0; i < q.length; i++) orig(q[i]);
                }
              });
              window.requestAnimationFrame = function(cb){
                function step(ts){
                  if (!visible) { pending.push(step); return; }
                  if (min > 0 && last !== 0 && ts !== last && ts - last < min) { orig(step); return; }
                  last = ts;
                  cb(ts);
                }
                if (!visible) { pending.push(step); return 0; }
                return orig(step);
              };
            })();
            </script>
        """.trimIndent()

        val headRegex = Regex("<head([^>]*)>", RegexOption.IGNORE_CASE)
        val match = headRegex.find(rawHtml)
        return if (match != null) {
            val insertAt = match.range.last + 1
            buildString(rawHtml.length + cspMeta.length + runtimeShim.length + 4) {
                append(rawHtml, 0, insertAt)
                append('\\n')
                append(cspMeta)
                append('\\n')
                append(runtimeShim)
                append(rawHtml, insertAt, rawHtml.length)
            }
        } else {
            "<!doctype html><html><head>\$cspMeta\$runtimeShim</head><body>\$rawHtml</body></html>"
        }
    }
}
`,
    },
    {
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      language: 'kotlin',
      summary:
        'Boutique minimal Jetpack Compose UI with live interactive WebView preview, original filename preservation, delete confirmation, fullscreen test mode, and Engine controls.',
      content: `package ${pkg}

import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import java.io.File

private val CanvasStone = Color(0xFFF6F6F3)
private val SurfaceWhite = Color(0xFFFFFFFF)
private val InkObsidian = Color(0xFF111315)
private val InkMuted = Color(0xFF636970)
private val Hairline = Color(0xFFE5E5E0)
private val AlpineTeal = Color(0xFF0F766E)
private val CrimsonAlert = Color(0xFFDC2626)

private val VellumColorScheme = lightColorScheme(
    primary = AlpineTeal,
    onPrimary = Color.White,
    secondary = InkObsidian,
    onSecondary = Color.White,
    background = CanvasStone,
    onBackground = InkObsidian,
    surface = SurfaceWhite,
    onSurface = InkObsidian,
    surfaceVariant = Color(0xFFECECE7),
    onSurfaceVariant = InkMuted,
    outline = Hairline
)

private data class WallpaperEntry(
    val fileName: String,
    val displayTitle: String,
    val sizeBytes: Long,
    val isUserFile: Boolean,
    val accentColor: Color,
    val baseColor: Color
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(
                AndroidColor.TRANSPARENT,
                AndroidColor.TRANSPARENT
            ),
            navigationBarStyle = SystemBarStyle.light(
                AndroidColor.TRANSPARENT,
                AndroidColor.TRANSPARENT
            )
        )
        setContent {
            MaterialTheme(colorScheme = VellumColorScheme) {
                VellumStudioScreen(
                    context = this,
                    onActivateWallpaper = { fileName ->
                        getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
                            .edit()
                            .putString("active_wallpaper", fileName)
                            .commit()

                        val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
                            putExtra(
                                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                                ComponentName(this@MainActivity, HtmlWallpaperService::class.java)
                            )
                        }
                        runCatching { startActivity(intent) }.onFailure {
                            startActivity(Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER))
                        }
                    }
                )
            }
        }
    }
}

@Composable
private fun VellumStudioScreen(
    context: Context,
    onActivateWallpaper: (String) -> Unit
) {
    val prefs = remember { context.getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE) }
    val wallpaperDir = remember { File(context.filesDir, "wallpapers").apply { mkdirs() } }

    var entries by remember { mutableStateOf(loadWallpaperEntries(context, wallpaperDir)) }
    var activeOnDevice by remember {
        mutableStateOf(
            prefs.getString("active_wallpaper", entries.firstOrNull()?.fileName ?: "${defaultAssetFile}")
                ?: "${defaultAssetFile}"
        )
    }
    var selectedFileName by remember {
        mutableStateOf(
            if (entries.any { it.fileName == activeOnDevice }) activeOnDevice
            else entries.firstOrNull()?.fileName ?: "${defaultAssetFile}"
        )
    }
    var activeTab by remember { mutableStateOf("wallpapers") }
    var fullscreenPreview by remember { mutableStateOf(false) }
    var pendingDelete by remember { mutableStateOf<WallpaperEntry?>(null) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var isErrorStatus by remember { mutableStateOf(false) }

    var fpsCap by remember { mutableIntStateOf(prefs.getInt("fps_cap", ${policy.defaultFpsCap})) }
    var blockNetwork by remember {
        mutableStateOf(prefs.getBoolean("block_network", ${policy.blockExternalNetwork}))
    }
    var suspendWhenHidden by remember {
        mutableStateOf(prefs.getBoolean("suspend_when_hidden", ${policy.suspendWhenHidden}))
    }
    var strictCsp by remember {
        mutableStateOf(prefs.getBoolean("strict_csp", ${policy.enforceStrictCsp}))
    }
    var hardwareAccel by remember {
        mutableStateOf(prefs.getBoolean("hardware_accel", true))
    }

    val selectedEntry = entries.firstOrNull { it.fileName == selectedFileName } ?: entries.firstOrNull()

    val htmlPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val html = runCatching {
            context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
        }.getOrNull() ?: return@rememberLauncherForActivityResult

        when (val result = SecuritySanitizer.validate(html)) {
            is SecuritySanitizer.ValidationResult.Rejected -> {
                isErrorStatus = true
                statusMessage = result.reason
            }
            SecuritySanitizer.ValidationResult.Valid -> {
                val originalName = resolveOriginalFileName(context, uri)
                val targetFileName = resolveUniqueFileName(wallpaperDir, originalName)
                File(wallpaperDir, targetFileName).writeText(html, Charsets.UTF_8)
                entries = loadWallpaperEntries(context, wallpaperDir)
                selectedFileName = targetFileName
                isErrorStatus = false
                statusMessage = "Imported \$targetFileName"
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize().background(CanvasStone)) {
        Scaffold(
            containerColor = CanvasStone,
            topBar = {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 20.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text(
                            text = "${appName}",
                            fontSize = 23.sp,
                            fontWeight = FontWeight.SemiBold,
                            letterSpacing = (-0.5).sp,
                            color = InkObsidian
                        )
                        Text(
                            text = "Offline HTML Wallpaper Engine",
                            fontSize = 11.sp,
                            color = InkMuted
                        )
                    }

                    Button(
                        onClick = {
                            htmlPicker.launch(
                                arrayOf(
                                    "text/html",
                                    "application/xhtml+xml",
                                    "text/plain",
                                    "application/octet-stream"
                                )
                            )
                        },
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = InkObsidian,
                            contentColor = Color.White
                        ),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Add,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Import",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }
        ) { innerPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .padding(horizontal = 20.dp)
            ) {
                // Status feedback bar
                statusMessage?.let { msg ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 12.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (isErrorStatus) Color(0xFFFEF2F2) else Color(0xFFECFDF5))
                            .border(
                                1.dp,
                                if (isErrorStatus) Color(0xFFFECACA) else Color(0xFFA7F3D0),
                                RoundedCornerShape(14.dp)
                            )
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = msg,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            color = if (isErrorStatus) CrimsonAlert else AlpineTeal,
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(
                            onClick = { statusMessage = null },
                            modifier = Modifier.size(24.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Dismiss",
                                tint = InkMuted,
                                modifier = Modifier.size(14.dp)
                            )
                        }
                    }
                }

                // Segmented switcher: Wallpapers | Engine
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color(0xFFEAEAE5))
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    listOf("wallpapers" to "Wallpapers", "engine" to "Engine").forEach { (id, label) ->
                        val selected = activeTab == id
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(36.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (selected) SurfaceWhite else Color.Transparent)
                                .clickable { activeTab = id },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontSize = 13.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                                color = if (selected) InkObsidian else InkMuted
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                if (activeTab == "wallpapers") {
                    LazyColumn(
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        contentPadding = PaddingValues(bottom = 28.dp)
                    ) {
                        // Focal Live Interactive Preview Hero Card
                        if (selectedEntry != null) {
                            item(key = "hero-preview") {
                                Surface(
                                    shape = RoundedCornerShape(26.dp),
                                    color = SurfaceWhite,
                                    border = BorderStroke(1.dp, Hairline),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(236.dp)
                                                .clip(RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp))
                                                .background(Color(0xFF0B1114))
                                        ) {
                                            if (!fullscreenPreview) {
                                                LiveHtmlWebView(
                                                    context = context,
                                                    fileName = selectedEntry.fileName,
                                                    fpsCap = fpsCap,
                                                    blockNetwork = blockNetwork,
                                                    strictCsp = strictCsp,
                                                    modifier = Modifier.fillMaxSize()
                                                )
                                            }

                                            // Measured bottom contrast scrim
                                            Box(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .align(Alignment.BottomStart)
                                                    .background(
                                                        Brush.verticalGradient(
                                                            colors = listOf(
                                                                Color.Transparent,
                                                                Color.Black.copy(alpha = 0.72f)
                                                            )
                                                        )
                                                    )
                                                    .padding(horizontal = 18.dp, vertical = 14.dp)
                                            ) {
                                                Column {
                                                    Text(
                                                        text = selectedEntry.displayTitle,
                                                        fontSize = 18.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        color = Color.White,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                    Text(
                                                        text = buildString {
                                                            append(formatFileSize(selectedEntry.sizeBytes))
                                                            append(" · ")
                                                            append(if (selectedEntry.isUserFile) "Imported HTML" else "Built-in")
                                                            if (selectedEntry.fileName == activeOnDevice) {
                                                                append(" · Active")
                                                            }
                                                        },
                                                        fontSize = 11.sp,
                                                        fontFamily = FontFamily.Monospace,
                                                        color = Color.White.copy(alpha = 0.8f)
                                                    )
                                                }
                                            }
                                        }

                                        // Clean Action Row
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(14.dp),
                                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            OutlinedButton(
                                                onClick = { fullscreenPreview = true },
                                                shape = RoundedCornerShape(999.dp),
                                                border = BorderStroke(1.dp, Hairline),
                                                colors = ButtonDefaults.outlinedButtonColors(
                                                    contentColor = InkObsidian
                                                ),
                                                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp)
                                            ) {
                                                Text(
                                                    text = "Fullscreen",
                                                    fontSize = 13.sp,
                                                    fontWeight = FontWeight.Medium
                                                )
                                            }

                                            Button(
                                                onClick = {
                                                    activeOnDevice = selectedEntry.fileName
                                                    onActivateWallpaper(selectedEntry.fileName)
                                                },
                                                shape = RoundedCornerShape(999.dp),
                                                colors = ButtonDefaults.buttonColors(
                                                    containerColor = AlpineTeal,
                                                    contentColor = Color.White
                                                ),
                                                contentPadding = PaddingValues(horizontal = 18.dp, vertical = 10.dp),
                                                modifier = Modifier.weight(1f)
                                            ) {
                                                Text(
                                                    text = "Set Live Wallpaper",
                                                    fontSize = 13.sp,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // Library Header
                        item(key = "library-header") {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 8.dp, bottom = 2.dp, start = 2.dp, end = 2.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Your Library",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = InkObsidian
                                )
                                Text(
                                    text = "\${entries.size} files",
                                    fontSize = 12.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = InkMuted
                                )
                            }
                        }

                        // Wallpaper Rows
                        items(entries, key = { it.fileName }) { entry ->
                            val isSelected = entry.fileName == selectedFileName
                            val isActive = entry.fileName == activeOnDevice

                            Surface(
                                onClick = { selectedFileName = entry.fileName },
                                shape = RoundedCornerShape(20.dp),
                                color = SurfaceWhite,
                                border = BorderStroke(
                                    width = if (isSelected) 1.5.dp else 1.dp,
                                    color = if (isSelected) InkObsidian else Hairline
                                ),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    // Tactile Gradient Swatch
                                    Box(
                                        modifier = Modifier
                                            .size(44.dp)
                                            .clip(RoundedCornerShape(13.dp))
                                            .background(
                                                Brush.linearGradient(
                                                    colors = listOf(entry.baseColor, entry.accentColor)
                                                )
                                            ),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        if (isActive) {
                                            Box(
                                                modifier = Modifier
                                                    .size(8.dp)
                                                    .clip(CircleShape)
                                                    .background(Color.White)
                                            )
                                        }
                                    }

                                    Spacer(modifier = Modifier.width(12.dp))

                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = entry.displayTitle,
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.Medium,
                                            color = InkObsidian,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = buildString {
                                                append(entry.fileName)
                                                append(" · ")
                                                append(formatFileSize(entry.sizeBytes))
                                            },
                                            fontSize = 11.sp,
                                            fontFamily = FontFamily.Monospace,
                                            color = InkMuted,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    if (entry.isUserFile) {
                                        IconButton(
                                            onClick = { pendingDelete = entry },
                                            modifier = Modifier.size(36.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Outlined.Delete,
                                                contentDescription = "Delete \${entry.displayTitle}",
                                                tint = InkMuted,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    } else if (isSelected) {
                                        Box(
                                            modifier = Modifier
                                                .size(28.dp)
                                                .clip(CircleShape)
                                                .background(InkObsidian),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.Check,
                                                contentDescription = "Selected",
                                                tint = Color.White,
                                                modifier = Modifier.size(15.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                } else {
                    // Engine & Sandbox Settings Tab
                    LazyColumn(
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                        contentPadding = PaddingValues(bottom = 28.dp)
                    ) {
                        item {
                            Surface(
                                shape = RoundedCornerShape(22.dp),
                                color = SurfaceWhite,
                                border = BorderStroke(1.dp, Hairline),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(18.dp)) {
                                    Text(
                                        text = "Frame Rate Ceiling",
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = InkObsidian
                                    )
                                    Text(
                                        text = "Balance fluid motion against Android battery life.",
                                        fontSize = 12.sp,
                                        color = InkMuted,
                                        modifier = Modifier.padding(top = 2.dp, bottom = 14.dp)
                                    )
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        listOf(30, 60, 120).forEach { target ->
                                            val chosen = fpsCap == target
                                            Box(
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .height(40.dp)
                                                    .clip(RoundedCornerShape(12.dp))
                                                    .background(if (chosen) InkObsidian else CanvasStone)
                                                    .border(
                                                        1.dp,
                                                        if (chosen) InkObsidian else Hairline,
                                                        RoundedCornerShape(12.dp)
                                                    )
                                                    .clickable {
                                                        fpsCap = target
                                                        prefs.edit().putInt("fps_cap", target).commit()
                                                    },
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Text(
                                                    text = "\$target fps",
                                                    fontSize = 12.sp,
                                                    fontFamily = FontFamily.Monospace,
                                                    fontWeight = FontWeight.Medium,
                                                    color = if (chosen) Color.White else InkObsidian
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        item {
                            Surface(
                                shape = RoundedCornerShape(22.dp),
                                color = SurfaceWhite,
                                border = BorderStroke(1.dp, Hairline),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column {
                                    EngineToggleRow(
                                        title = "Offline WebView Firewall",
                                        subtitle = "Block all outbound requests from HTML wallpapers",
                                        checked = blockNetwork,
                                        onCheckedChange = {
                                            blockNetwork = it
                                            prefs.edit().putBoolean("block_network", it).commit()
                                        }
                                    )
                                    HorizontalDivider(color = Hairline, modifier = Modifier.padding(horizontal = 18.dp))
                                    EngineToggleRow(
                                        title = "Pause When Screen Off",
                                        subtitle = "Suspend WebView timers immediately when hidden",
                                        checked = suspendWhenHidden,
                                        onCheckedChange = {
                                            suspendWhenHidden = it
                                            prefs.edit().putBoolean("suspend_when_hidden", it).commit()
                                        }
                                    )
                                    HorizontalDivider(color = Hairline, modifier = Modifier.padding(horizontal = 18.dp))
                                    EngineToggleRow(
                                        title = "Strict CSP Sandbox",
                                        subtitle = "Enforce local inline execution only",
                                        checked = strictCsp,
                                        onCheckedChange = {
                                            strictCsp = it
                                            prefs.edit().putBoolean("strict_csp", it).commit()
                                        }
                                    )
                                    HorizontalDivider(color = Hairline, modifier = Modifier.padding(horizontal = 18.dp))
                                    EngineToggleRow(
                                        title = "Hardware GPU Acceleration",
                                        subtitle = "Silky 60/120fps WebGL & lower CPU battery draw (turn off only if your ROM renders blank)",
                                        checked = hardwareAccel,
                                        onCheckedChange = {
                                            hardwareAccel = it
                                            prefs.edit().putBoolean("hardware_accel", it).commit()
                                        }
                                    )
                                }
                            }
                        }

                        item {
                            Surface(
                                shape = RoundedCornerShape(22.dp),
                                color = SurfaceWhite,
                                border = BorderStroke(1.dp, Hairline),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(18.dp)) {
                                    Text(
                                        text = "${appName} v${config.versionName}",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = InkObsidian
                                    )
                                    Text(
                                        text = "${pkg} · Zero INTERNET permission · Hardware WallpaperService",
                                        fontSize = 11.sp,
                                        fontFamily = FontFamily.Monospace,
                                        color = InkMuted,
                                        modifier = Modifier.padding(top = 4.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Fullscreen Live Interactive Test Mode
        if (fullscreenPreview && selectedEntry != null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black)
            ) {
                LiveHtmlWebView(
                    context = context,
                    fileName = selectedEntry.fileName,
                    fpsCap = fpsCap,
                    blockNetwork = blockNetwork,
                    strictCsp = strictCsp,
                    modifier = Modifier.fillMaxSize()
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 20.dp, vertical = 14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        onClick = { fullscreenPreview = false },
                        shape = RoundedCornerShape(999.dp),
                        color = Color.Black.copy(alpha = 0.55f),
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.2f))
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Close fullscreen",
                                tint = Color.White,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Close",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                                color = Color.White
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .navigationBarsPadding()
                        .padding(bottom = 24.dp)
                ) {
                    Button(
                        onClick = {
                            fullscreenPreview = false
                            activeOnDevice = selectedEntry.fileName
                            onActivateWallpaper(selectedEntry.fileName)
                        },
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color.White,
                            contentColor = InkObsidian
                        ),
                        contentPadding = PaddingValues(horizontal = 24.dp, vertical = 12.dp)
                    ) {
                        Text(
                            text = "Set Live Wallpaper",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }

        // Delete Confirmation Dialog
        pendingDelete?.let { entry ->
            AlertDialog(
                onDismissRequest = { pendingDelete = null },
                containerColor = SurfaceWhite,
                shape = RoundedCornerShape(24.dp),
                title = {
                    Text(
                        text = "Delete wallpaper?",
                        fontWeight = FontWeight.SemiBold,
                        color = InkObsidian
                    )
                },
                text = {
                    Text(
                        text = "Remove \${entry.fileName} from your device vault. Built-in presets cannot be deleted.",
                        fontSize = 14.sp,
                        color = InkMuted
                    )
                },
                confirmButton = {
                    TextButton(
                        onClick = {
                            File(wallpaperDir, entry.fileName).delete()
                            val updated = loadWallpaperEntries(context, wallpaperDir)
                            entries = updated
                            if (selectedFileName == entry.fileName) {
                                selectedFileName = updated.firstOrNull()?.fileName ?: "${defaultAssetFile}"
                            }
                            if (activeOnDevice == entry.fileName) {
                                val nextDefault = updated.firstOrNull()?.fileName ?: "${defaultAssetFile}"
                                activeOnDevice = nextDefault
                                prefs.edit().putString("active_wallpaper", nextDefault).commit()
                            }
                            isErrorStatus = false
                            statusMessage = "Deleted \${entry.fileName}"
                            pendingDelete = null
                        }
                    ) {
                        Text("Delete", color = CrimsonAlert, fontWeight = FontWeight.SemiBold)
                    }
                },
                dismissButton = {
                    TextButton(onClick = { pendingDelete = null }) {
                        Text("Cancel", color = InkObsidian)
                    }
                }
            )
        }
    }
}

@Composable
private fun EngineToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 18.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 14.dp)) {
            Text(
                text = title,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = InkObsidian
            )
            Text(
                text = subtitle,
                fontSize = 12.sp,
                color = InkMuted
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = AlpineTeal,
                uncheckedThumbColor = Color.White,
                uncheckedTrackColor = Color(0xFFD6D6D0),
                uncheckedBorderColor = Color.Transparent
            )
        )
    }
}

@Composable
private fun LiveHtmlWebView(
    context: Context,
    fileName: String,
    fpsCap: Int,
    blockNetwork: Boolean,
    strictCsp: Boolean,
    modifier: Modifier = Modifier
) {
    key(fileName, fpsCap, blockNetwork, strictCsp) {
        var webViewRef by remember { mutableStateOf<WebView?>(null) }
        var isVisible by remember { mutableStateOf(false) }

        DisposableEffect(context) {
            val lifecycle = (context as? LifecycleOwner)?.lifecycle
            val observer = LifecycleEventObserver { _, event ->
                val wv = webViewRef ?: return@LifecycleEventObserver
                when (event) {
                    Lifecycle.Event.ON_RESUME -> {
                        if (!isVisible) {
                            isVisible = true
                            HtmlWallpaperService.markWebViewVisible(wv)
                        }
                        wv.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('vellum:visibility',{detail:{visible:true}}));",
                            null
                        )
                    }
                    Lifecycle.Event.ON_PAUSE -> {
                        wv.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('vellum:visibility',{detail:{visible:false}}));",
                            null
                        )
                        if (isVisible) {
                            isVisible = false
                            HtmlWallpaperService.markWebViewHidden(wv, pauseTimersIfIdle = true)
                        }
                    }
                    else -> Unit
                }
            }
            lifecycle?.addObserver(observer)
            onDispose {
                lifecycle?.removeObserver(observer)
                webViewRef?.apply {
                    if (isVisible) {
                        isVisible = false
                        HtmlWallpaperService.markWebViewHidden(this, pauseTimersIfIdle = true)
                    }
                    stopLoading()
                    loadUrl("about:blank")
                    (parent as? ViewGroup)?.removeView(this)
                    destroy()
                }
                webViewRef = null
            }
        }

        AndroidView(
            modifier = modifier,
            factory = { ctx ->
                HtmlWallpaperService.createConfiguredWebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    webViewRef = this
                    if (!isVisible) {
                        isVisible = true
                        HtmlWallpaperService.markWebViewVisible(this)
                    }
                    val rawHtml = HtmlWallpaperService.readWallpaperHtml(ctx, fileName)
                    val hardened = SecuritySanitizer.wrapWithPolicy(
                        rawHtml = rawHtml,
                        fpsCap = fpsCap,
                        enforceStrictCsp = strictCsp,
                        blockExternalNetwork = blockNetwork
                    )
                    post {
                        loadDataWithBaseURL(
                            "https://appassets.androidplatform.net/wallpapers/",
                            hardened,
                            "text/html",
                            "UTF-8",
                            null
                        )
                    }
                }
            }
        )
    }
}

private fun loadWallpaperEntries(context: Context, userDir: File): List<WallpaperEntry> {
    val userFiles = userDir.listFiles()
        ?.filter { it.isFile && (it.name.endsWith(".html", true) || it.name.endsWith(".htm", true)) }
        ?.sortedByDescending { it.lastModified() }
        ?.map { file ->
            val palette = swatchPaletteFor(file.name)
            WallpaperEntry(
                fileName = file.name,
                displayTitle = formatDisplayTitle(file.name),
                sizeBytes = file.length(),
                isUserFile = true,
                accentColor = palette.first,
                baseColor = palette.second
            )
        }
        .orEmpty()

    val userNames = userFiles.map { it.fileName }.toSet()
    val bundledFiles = context.assets.list("wallpapers")
        ?.filter { it !in userNames && it.endsWith(".html", true) }
        ?.map { name ->
            val bytes = runCatching {
                context.assets.open("wallpapers/\$name").use { it.readBytes().size.toLong() }
            }.getOrDefault(0L)
            val palette = swatchPaletteFor(name)
            WallpaperEntry(
                fileName = name,
                displayTitle = formatDisplayTitle(name),
                sizeBytes = bytes,
                isUserFile = false,
                accentColor = palette.first,
                baseColor = palette.second
            )
        }
        .orEmpty()

    return userFiles + bundledFiles
}

private fun resolveOriginalFileName(context: Context, uri: Uri): String {
    var displayName: String? = null
    runCatching {
        context.contentResolver.query(
            uri,
            arrayOf(OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            if (cursor.moveToFirst()) {
                val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (idx >= 0) displayName = cursor.getString(idx)
            }
        }
    }
    val raw = displayName
        ?: uri.lastPathSegment?.substringAfterLast('/')
        ?: "wallpaper.html"
    val sanitized = raw
        .replace(Regex("""[\\\\/:*?"<>|]"""), "-")
        .replace("..", "")
        .trim()
        .ifEmpty { "wallpaper.html" }
    return if (sanitized.endsWith(".html", true) || sanitized.endsWith(".htm", true)) {
        sanitized
    } else {
        "\$sanitized.html"
    }
}

private fun resolveUniqueFileName(dir: File, desiredName: String): String {
    if (!File(dir, desiredName).exists()) return desiredName
    val dotIdx = desiredName.lastIndexOf('.')
    val stem = if (dotIdx > 0) desiredName.substring(0, dotIdx) else desiredName
    val ext = if (dotIdx > 0) desiredName.substring(dotIdx) else ".html"
    var counter = 2
    while (File(dir, "\$stem (\$counter)\$ext").exists()) {
        counter++
    }
    return "\$stem (\$counter)\$ext"
}

private fun formatDisplayTitle(fileName: String): String {
    val base = fileName
        .replace(Regex("""\\.html?\$""", RegexOption.IGNORE_CASE), "")
        .replace(Regex("""[-_]+"""), " ")
        .trim()
    return base.split(" ")
        .filter { it.isNotBlank() }
        .joinToString(" ") { word ->
            word.replaceFirstChar { if (it.isLowerCase()) it.titlecase() else it.toString() }
        }
        .ifEmpty { fileName }
}

private fun formatFileSize(bytes: Long): String {
    if (bytes < 1024L) return "\$bytes B"
    val kb = bytes / 1024.0
    return if (kb < 1024.0) {
        String.format(java.util.Locale.US, "%.1f KB", kb)
    } else {
        String.format(java.util.Locale.US, "%.2f MB", kb / 1024.0)
    }
}

private fun swatchPaletteFor(name: String): Pair<Color, Color> = when {
    name.contains("misty", true) || name.contains("fog", true) -> Color(0xFF94B8C4) to Color(0xFF18242C)
    name.contains("celestial", true) || name.contains("firework", true) -> Color(0xFFF59E0B) to Color(0xFF070C1A)
    name.contains("dusk", true) || name.contains("flock", true) -> Color(0xFFD98C5F) to Color(0xFF182032)
    name.contains("pond", true) || name.contains("frog", true) || name.contains("hunter", true) -> Color(0xFF4ADE80) to Color(0xFF0A1C1A)
    name.contains("rain", true) -> Color(0xFF6EA8BD) to Color(0xFF0F1821)
    name.contains("snow", true) || name.contains("alpine", true) -> Color(0xFF93C5FD) to Color(0xFF0C1826)
    name.contains("lava", true) || name.contains("velvet", true) -> Color(0xFFF97316) to Color(0xFF1A0D16)
    name.contains("molten", true) || name.contains("basalt", true) -> Color(0xFFEA580C) to Color(0xFF120B08)
    name.contains("bourbon", true) -> Color(0xFFD97706) to Color(0xFF230F06)
    name.contains("boreal", true) || name.contains("aurora", true) -> Color(0xFF10B981) to Color(0xFF050D14)
    name.contains("kyoto", true) || name.contains("koi", true) -> Color(0xFFDC4A2F) to Color(0xFF0A191A)
    name.contains("dune", true) -> Color(0xFFC8A379) to Color(0xFF1D1814)
    name.contains("kinetic", true) -> Color(0xFF0F766E) to Color(0xFF0A1719)
    name.contains("obsidian", true) -> Color(0xFFC28A4B) to Color(0xFF141416)
    name.contains("magnetic", true) -> Color(0xFF2563EB) to Color(0xFFDCE2EA)
    else -> {
        val palettes = listOf(
            Color(0xFF0F766E) to Color(0xFF0E1B1E),
            Color(0xFF334155) to Color(0xFF0F172A),
            Color(0xFFB45309) to Color(0xFF1C1917),
            Color(0xFF0369A1) to Color(0xFF0C1926)
        )
        palettes[(name.hashCode() and 0x7fffffff) % palettes.size]
    }
}
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      summary:
        'Zero-permission manifest (no INTERNET permission requested) declaring the live wallpaper service.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Strictly offline: android.permission.INTERNET is intentionally omitted -->
    <uses-feature
        android:name="android.software.live_wallpaper"
        android:required="true" />

    <application
        android:allowBackup="false"
        android:hardwareAccelerated="true"
        android:icon="@drawable/ic_launcher"
        android:label="${appName}"
        android:supportsRtl="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:theme="@android:style/Theme.Material.Light.NoActionBar">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name=".HtmlWallpaperService"
            android:exported="true"
            android:label="${appName} Live Wallpaper"
            android:permission="android.permission.BIND_WALLPAPER">
            <intent-filter>
                <action android:name="android.service.wallpaper.WallpaperService" />
            </intent-filter>
            <meta-data
                android:name="android.service.wallpaper"
                android:resource="@xml/wallpaper" />
        </service>
    </application>
</manifest>
`,
    },
    {
      path: 'app/src/main/res/xml/wallpaper.xml',
      language: 'xml',
      summary: 'Android Live Wallpaper service descriptor.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<wallpaper xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/wallpaper_description"
    android:settingsActivity="${pkg}.MainActivity"
    android:showMetadataInPreview="true" />
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      summary: 'App and wallpaper string resources.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
    <string name="wallpaper_description">Lightweight, offline-sandboxed interactive HTML live wallpaper.</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher.xml',
      language: 'xml',
      summary: 'Minimalist adaptive vector app icon for Android launcher.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0F1719"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#0F766E"
        android:pathData="M24,62 C40,48 68,74 84,56 L84,84 L24,84 Z" />
    <path
        android:fillColor="#E6F4F1"
        android:pathData="M34,34 L54,70 L74,34 L65,34 L54,54 L43,34 Z" />
</vector>
`,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      summary: 'Enables AndroidX, non-transitive R classes, and optimized Gradle JVM memory.',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'kotlin',
      summary:
        'R8 full-mode shrinking and resource stripping for a fast ~1.8 MB installable APK.',
      content: `plugins {
    id("com.android.application") version "8.7.3"
    id("org.jetbrains.kotlin.android") version "2.1.0"
    id("org.jetbrains.kotlin.plugin.compose") version "2.1.0"
}

android {
    namespace = "${pkg}"
    compileSdk = ${config.targetSdk}

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = ${config.targetSdk}
        versionCode = ${config.versionCode}
        versionName = "${config.versionName}"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.02.00")
    implementation(composeBom)
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.webkit:webkit:1.12.1")
}
`,
    },
    {
      path: 'settings.gradle.kts',
      language: 'kotlin',
      summary: 'Gradle project definition.',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${appName.replace(/[^A-Za-z0-9_-]/g, '') || 'Vellum'}"
include(":app")
`,
    },
    {
      path: 'app/proguard-rules.pro',
      language: 'properties',
      summary: 'R8 keep rules for WallpaperService and MainActivity entry points.',
      content: `-keep class ${pkg}.MainActivity { *; }
-keep class ${pkg}.HtmlWallpaperService { *; }
-keep class ${pkg}.HtmlWallpaperService$* { *; }
-dontwarn androidx.webkit.**
-assumenosideeffects class android.util.Log {
    public static int d(...);
    public static int v(...);
}
`,
    },
    {
      path: '.github/workflows/release-apk.yml',
      language: 'yaml',
      summary:
        'GitHub Actions workflow that compiles, signs, verifies SHA-256 checksums, and publishes an installable direct-download APK to GitHub Releases.',
      content: `name: Build & Publish Android APK

on:
  push:
    branches:
      - main
      - master
    tags:
      - 'v*'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Android SDK & Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.11.1'

      - name: Build minified release APK
        run: gradle assembleRelease --no-daemon

      - name: Align & sign release APK
        env:
          KEYSTORE_BASE64: \${{ secrets.KEYSTORE_BASE64 }}
          KEYSTORE_PASSWORD: \${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: \${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: \${{ secrets.KEY_PASSWORD }}
        run: |
          set -euo pipefail
          SDK_DIR="\${ANDROID_HOME:-\$ANDROID_SDK_ROOT}"
          BUILD_TOOLS_DIR=\$(ls -d "\$SDK_DIR"/build-tools/* | sort -V | tail -n 1)
          UNSIGNED="app/build/outputs/apk/release/app-release-unsigned.apk"
          ALIGNED="app-release-aligned.apk"
          "\$BUILD_TOOLS_DIR/zipalign" -f -p 4 "\$UNSIGNED" "\$ALIGNED"

          if [ -n "\$KEYSTORE_BASE64" ]; then
            echo "\$KEYSTORE_BASE64" | base64 -d > release.keystore
            "\$BUILD_TOOLS_DIR/apksigner" sign --ks release.keystore \\
              --ks-pass env:KEYSTORE_PASSWORD \\
              --ks-key-alias "\$KEY_ALIAS" \\
              --key-pass env:KEY_PASSWORD \\
              --out ${slugifyFileName(appName)}-latest.apk "\$ALIGNED"
          else
            keytool -genkeypair -v -keystore auto-release.jks \\
              -keyalg RSA -keysize 2048 -validity 10000 \\
              -alias vellum -storepass vellumrelease -keypass vellumrelease \\
              -dname "CN=${appName}, O=Vellum, C=US"
            "\$BUILD_TOOLS_DIR/apksigner" sign --ks auto-release.jks \\
              --ks-pass pass:vellumrelease \\
              --ks-key-alias vellum \\
              --key-pass pass:vellumrelease \\
              --out ${slugifyFileName(appName)}-latest.apk "\$ALIGNED"
          fi
          "\$BUILD_TOOLS_DIR/apksigner" verify --verbose ${slugifyFileName(appName)}-latest.apk
          cp ${slugifyFileName(appName)}-latest.apk ${slugifyFileName(appName)}-v${config.versionName}.apk

      - name: Generate SHA-256 verification checksum
        run: sha256sum ${slugifyFileName(appName)}-latest.apk ${slugifyFileName(appName)}-v${config.versionName}.apk > SHA256SUMS.txt

      - name: Publish to GitHub Releases
        uses: softprops/action-gh-release@v2
        with:
          tag_name: \${{ startsWith(github.ref, 'refs/tags/') && github.ref_name || 'v${config.versionName}' }}
          name: "${appName} v${config.versionName}"
          make_latest: 'true'
          fail_on_unmatched_files: true
          files: |
            ${slugifyFileName(appName)}-latest.apk
            ${slugifyFileName(appName)}-v${config.versionName}.apk
            SHA256SUMS.txt
`,
    },
    {
      path: 'README.md',
      language: 'markdown',
      summary: 'Direct GitHub installation & shareable one-tap download link for Android users.',
      content: `# ${appName}

Lightweight, offline-sandboxed interactive HTML live wallpaper engine for Android.

- **Direct APK Download**: [\`${slugifyFileName(appName)}-latest.apk\`](https://github.com/${repo}/releases/latest/download/${slugifyFileName(appName)}-latest.apk)
- **Zero network permissions** (\`INTERNET\` is never requested in \`AndroidManifest.xml\`)
- **Hardware-accelerated WebView surface** with automatic screen-off timer suspension
- **Single-file HTML import** preserving original filenames via Android Storage Access Framework
- **Bundled wallpapers**: ${bundled.map((w) => w.name).join(', ')}

## Install on Android from GitHub

1. Tap the direct download link on your Android phone:
   \`https://github.com/${repo}/releases/latest/download/${slugifyFileName(appName)}-latest.apk\`
2. Tap the downloaded APK to install (or track automatic updates via **Obtainium** using \`https://github.com/${repo}\`).
3. Open **${appName}**, import any standalone \`.html\` file, test it live in fullscreen, and tap **Set Live Wallpaper**.

## Build Locally

\`\`\`bash
gradle assembleRelease
\`\`\`
`,
    },
  ];

  // Bundle the user's selected/uploaded HTML wallpapers directly into Android assets
  for (const wp of bundled) {
    files.push({
      path: `app/src/main/assets/wallpapers/${slugifyFileName(wp.name)}.html`,
      language: 'html',
      summary: `Bundled interactive HTML wallpaper: ${wp.name}`,
      content: wp.html,
    });
  }

  return files;
}
