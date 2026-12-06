package dev.vellum.wallpaper

import android.annotation.SuppressLint
import android.app.Presentation
import android.content.Context
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Bundle
import android.service.wallpaper.WallpaperService
import android.view.MotionEvent
import android.view.SurfaceHolder
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.io.File

/**
 * High-performance, zero-network HTML Live Wallpaper Service.
 * Renders directly onto the WallpaperService Surface via VirtualDisplay + Presentation
 * so hardware CSS/Canvas acceleration runs smoothly while pausing immediately when hidden.
 */
class HtmlWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = HtmlEngine()

    inner class HtmlEngine : Engine() {
        private var virtualDisplay: VirtualDisplay? = null
        private var presentation: WallpaperPresentation? = null
        private var webView: WebView? = null
        private var loadedFileName: String? = null
        private var loadedFpsCap: Int = 60
        private var currentWidth = 1080
        private var currentHeight = 2400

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
            if (visible) {
                val prefs = getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
                val targetFile = prefs.getString("active_wallpaper", "kinetic-silk.html")
                val targetFps = prefs.getInt("fps_cap", 60)
                if (targetFile != loadedFileName || targetFps != loadedFpsCap) {
                    loadActiveWallpaper(view)
                }
            }
            if (visible) {
                view.onResume()
                view.resumeTimers()
                view.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('vellum:visibility',{detail:{visible:true}}));",
                    null
                )
            } else {
                view.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('vellum:visibility',{detail:{visible:false}}));",
                    null
                )
                view.onPause()
                view.pauseTimers()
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
            super.onOffsetsChanged(xOffset, yOffset, xOffsetStep, yOffsetStep, xPixelOffset, yPixelOffset)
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
            val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
            val density = resources.displayMetrics.densityDpi

            virtualDisplay = dm.createVirtualDisplay(
                "VellumSurface",
                currentWidth,
                currentHeight,
                density,
                holder.surface,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY
            )

            val display = virtualDisplay?.display ?: return
            presentation = WallpaperPresentation(this@HtmlWallpaperService, display).also { pres ->
                pres.show()
                webView = pres.webView
                loadActiveWallpaper(pres.webView)
            }
        }

        private fun loadActiveWallpaper(view: WebView) {
            val prefs = getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
            val activeFileName = prefs.getString("active_wallpaper", "kinetic-silk.html")
                ?: "kinetic-silk.html"
            val fpsCap = prefs.getInt("fps_cap", 60)
            loadedFileName = activeFileName
            loadedFpsCap = fpsCap

            val userFile = File(filesDir, "wallpapers/$activeFileName")
            val rawHtml = when {
                userFile.exists() && userFile.length() <= 524288L ->
                    userFile.readText(Charsets.UTF_8)
                else -> runCatching {
                    assets.open("wallpapers/$activeFileName").bufferedReader().use { it.readText() }
                }.getOrElse {
                    val fallback = assets.list("wallpapers")?.firstOrNull()
                    if (fallback != null) {
                        assets.open("wallpapers/$fallback").bufferedReader().use { it.readText() }
                    } else {
                        "<!doctype html><html><body style='margin:0;background:#0b1214'></body></html>"
                    }
                }
            }

            val hardenedHtml = SecuritySanitizer.wrapWithPolicy(
                rawHtml = rawHtml,
                fpsCap = fpsCap
            )
            view.loadDataWithBaseURL(
                "https://appassets.androidplatform.net/wallpapers/",
                hardenedHtml,
                "text/html",
                "UTF-8",
                null
            )
        }

        private fun teardownRenderer() {
            webView?.apply {
                stopLoading()
                loadUrl("about:blank")
                destroy()
            }
            webView = null
            presentation?.dismiss()
            presentation = null
            virtualDisplay?.release()
            virtualDisplay = null
        }
    }

    private class WallpaperPresentation(
        context: Context,
        display: android.view.Display
    ) : Presentation(context, display) {

        lateinit var webView: WebView
            private set

        @SuppressLint("SetJavaScriptEnabled")
        override fun onCreate(savedInstanceState: Bundle?) {
            super.onCreate(savedInstanceState)
            val assetLoader = WebViewAssetLoader.Builder()
                .addPathHandler("/wallpapers/", WebViewAssetLoader.AssetsPathHandler(context))
                .build()

            webView = WebView(context).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                setBackgroundColor(android.graphics.Color.BLACK)
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = false
                    databaseEnabled = false
                    allowFileAccess = false
                    allowContentAccess = false
                    cacheMode = WebSettings.LOAD_NO_CACHE
                    mediaPlaybackRequiresUserGesture = true
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView,
                        request: WebResourceRequest
                    ): WebResourceResponse? {
                        val url = request.url
                        if (url.host == "appassets.androidplatform.net") {
                            return assetLoader.shouldInterceptRequest(url)
                        }
                        // Zero-trust offline firewall: block every outbound request
                        return WebResourceResponse(
                            "text/plain",
                            "utf-8",
                            403,
                            "Blocked by Vellum Offline Policy",
                            emptyMap(),
                            ByteArrayInputStream(ByteArray(0))
                        )
                    }

                    override fun shouldOverrideUrlLoading(
                        view: WebView,
                        request: WebResourceRequest
                    ): Boolean = true
                }
            }
            setContentView(webView)
        }
    }
}
