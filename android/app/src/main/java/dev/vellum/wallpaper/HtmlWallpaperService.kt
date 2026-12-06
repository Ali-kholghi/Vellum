package dev.vellum.wallpaper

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
        private var loadedFpsCap: Int = 60
        private var loadedOffline: Boolean = true
        private var loadedStrictCsp: Boolean = true
        private var loadedHardwareAccel: Boolean = false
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
            val view = webView ?: return
            val prefs = getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
            val pauseOnHide = prefs.getBoolean("suspend_when_hidden", true)

            if (visible) {
                val targetFile = prefs.getString("active_wallpaper", "kinetic-silk.html")
                val targetFps = prefs.getInt("fps_cap", 60)
                val targetOffline = prefs.getBoolean("block_network", true)
                val targetCsp = prefs.getBoolean("strict_csp", true)
                val targetHw = prefs.getBoolean("hardware_accel", false)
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
                view.onResume()
                view.resumeTimers()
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
                if (pauseOnHide) {
                    view.onPause()
                    view.pauseTimers()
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
            webView?.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('vellum:offset',{detail:{x:$xOffset}}));",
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
                val uniqueName = "VellumSurface_${System.identityHashCode(this)}"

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
            val activeFileName = prefs.getString("active_wallpaper", "kinetic-silk.html")
                ?: "kinetic-silk.html"
            val fpsCap = prefs.getInt("fps_cap", 60)
            val blockNetwork = prefs.getBoolean("block_network", true)
            val strictCsp = prefs.getBoolean("strict_csp", true)

            loadedFileName = activeFileName
            loadedFpsCap = fpsCap
            loadedOffline = blockNetwork
            loadedStrictCsp = strictCsp
            loadedHardwareAccel = prefs.getBoolean("hardware_accel", false)

            val rawHtml = readWallpaperHtml(this@HtmlWallpaperService, activeFileName)
            val hardenedHtml = SecuritySanitizer.wrapWithPolicy(
                rawHtml = rawHtml,
                fpsCap = fpsCap,
                enforceStrictCsp = strictCsp,
                blockExternalNetwork = blockNetwork
            )

            view.post {
                view.onResume()
                view.resumeTimers()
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
            webView?.apply {
                stopLoading()
                loadUrl("about:blank")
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
            val useHardware = prefs.getBoolean("hardware_accel", false)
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
        fun readWallpaperHtml(context: Context, fileName: String): String {
            val userFile = File(context.filesDir, "wallpapers/$fileName")
            return when {
                userFile.exists() && userFile.length() <= SecuritySanitizer.MAX_BYTES ->
                    userFile.readText(Charsets.UTF_8)
                else -> runCatching {
                    context.assets.open("wallpapers/$fileName").bufferedReader().use { it.readText() }
                }.getOrElse {
                    val fallback = context.assets.list("wallpapers")?.firstOrNull()
                    if (fallback != null) {
                        context.assets.open("wallpapers/$fallback").bufferedReader().use { it.readText() }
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

            return WebView(context).apply {
                setBackgroundColor(Color.BLACK)
                isVerticalScrollBarEnabled = false
                isHorizontalScrollBarEnabled = false
                overScrollMode = View.OVER_SCROLL_NEVER
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    databaseEnabled = false
                    allowFileAccess = false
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
                        if (url.host == "appassets.androidplatform.net") {
                            return assetLoader.shouldInterceptRequest(url)
                        }
                        val blockNetwork = prefs.getBoolean("block_network", true)
                        if (blockNetwork) {
                            return WebResourceResponse(
                                "text/plain",
                                "utf-8",
                                403,
                                "Blocked by Vellum Offline Policy",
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
