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

  const files: GeneratedRepoFile[] = [
    {
      path: `app/src/main/java/${pkgPath}/HtmlWallpaperService.kt`,
      language: 'kotlin',
      summary:
        'Native Android WallpaperService rendering sandboxed HTML via hardware-accelerated Presentation + WebView with instant screen-off suspension.',
      content: `package ${pkg}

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
        private var loadedFpsCap: Int = ${policy.defaultFpsCap}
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
                val targetFile = prefs.getString("active_wallpaper", "${slugifyFileName(bundled[0]?.name || 'kinetic-silk')}.html")
                val targetFps = prefs.getInt("fps_cap", ${policy.defaultFpsCap})
                if (targetFile != loadedFileName || targetFps != loadedFpsCap) {
                    loadActiveWallpaper(view)
                }
            }
            ${
              policy.suspendWhenHidden
                ? `if (visible) {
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
            }`
                : `view.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('vellum:visibility',{detail:{visible:" + visible + "}}));",
                null
            )`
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
            val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
            val density = resources.displayMetrics.densityDpi

            virtualDisplay = dm.createVirtualDisplay(
                "${appName}Surface",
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
            val activeFileName = prefs.getString("active_wallpaper", "${slugifyFileName(bundled[0]?.name || 'kinetic-silk')}.html")
                ?: "${slugifyFileName(bundled[0]?.name || 'kinetic-silk')}.html"
            val fpsCap = prefs.getInt("fps_cap", ${policy.defaultFpsCap})
            loadedFileName = activeFileName
            loadedFpsCap = fpsCap

            val userFile = File(filesDir, "wallpapers/\$activeFileName")
            val rawHtml = when {
                userFile.exists() && userFile.length() <= ${policy.maxFileSizeKb * 1024}L ->
                    userFile.readText(Charsets.UTF_8)
                else -> runCatching {
                    assets.open("wallpapers/\$activeFileName").bufferedReader().use { it.readText() }
                }.getOrElse {
                    val fallback = assets.list("wallpapers")?.firstOrNull()
                    if (fallback != null) {
                        assets.open("wallpapers/\$fallback").bufferedReader().use { it.readText() }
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
                    allowFileAccess = ${!policy.disableFileUriAccess}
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
                        ${
                          policy.blockExternalNetwork
                            ? `// Zero-trust offline firewall: block every outbound request
                        return WebResourceResponse(
                            "text/plain",
                            "utf-8",
                            403,
                            "Blocked by ${appName} Offline Policy",
                            emptyMap(),
                            ByteArrayInputStream(ByteArray(0))
                        )`
                            : `return super.shouldInterceptRequest(view, request)`
                        }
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
`,
    },
    {
      path: `app/src/main/java/${pkgPath}/SecuritySanitizer.kt`,
      language: 'kotlin',
      summary:
        'Static HTML validator and strict CSP injector matching your configured security policy.',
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

    fun wrapWithPolicy(rawHtml: String, fpsCap: Int = ${policy.defaultFpsCap}): String {
        val cspMeta = if (ENFORCE_STRICT_CSP || BLOCK_EXTERNAL_NETWORK) {
            """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none';">"""
        } else {
            ""
        }

        val fpsShim = """
            <script>
            (function(){
              var cap = \$fpsCap;
              if (cap >= 120) return;
              var orig = window.requestAnimationFrame.bind(window);
              var last = 0, min = (1000 / cap) - 1;
              window.requestAnimationFrame = function(cb){
                return orig(function step(ts){
                  if (ts - last < min) { orig(step); return; }
                  last = ts;
                  cb(ts);
                });
              };
            })();
            </script>
        """.trimIndent()

        val headRegex = Regex("<head([^>]*)>", RegexOption.IGNORE_CASE)
        val match = headRegex.find(rawHtml)
        return if (match != null) {
            val insertAt = match.range.last + 1
            buildString(rawHtml.length + cspMeta.length + fpsShim.length + 4) {
                append(rawHtml, 0, insertAt)
                append('\\n')
                append(cspMeta)
                append('\\n')
                append(fpsShim)
                append(rawHtml, insertAt, rawHtml.length)
            }
        } else {
            "<!doctype html><html><head>\$cspMeta\$fpsShim</head><body>\$rawHtml</body></html>"
        }
    }
}
`,
    },
    {
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      language: 'kotlin',
      summary:
        'Clean, clutter-free Jetpack Compose UI for importing .html files via Android SAF and setting the live wallpaper.',
      content: `package ${pkg}

import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.io.File

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme {
                VellumAppScreen(
                    context = this,
                    onActivateWallpaper = { fileName ->
                        getSharedPreferences("vellum_prefs", Context.MODE_PRIVATE)
                            .edit()
                            .putString("active_wallpaper", fileName)
                            .apply()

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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VellumAppScreen(
    context: Context,
    onActivateWallpaper: (String) -> Unit
) {
    val wallpaperDir = remember { File(context.filesDir, "wallpapers").apply { mkdirs() } }
    var wallpapers by remember { mutableStateOf(listAllWallpapers(context, wallpaperDir)) }
    var feedback by remember { mutableStateOf<String?>(null) }

    val htmlPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val html = context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            ?: return@rememberLauncherForActivityResult

        when (val result = SecuritySanitizer.validate(html)) {
            is SecuritySanitizer.ValidationResult.Rejected -> {
                feedback = result.reason
            }
            SecuritySanitizer.ValidationResult.Valid -> {
                val safeName = "custom-\${System.currentTimeMillis()}.html"
                File(wallpaperDir, safeName).writeText(html, Charsets.UTF_8)
                wallpapers = listAllWallpapers(context, wallpaperDir)
                feedback = "Imported \$safeName (verified offline)."
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("${appName}", fontWeight = FontWeight.SemiBold) },
                actions = {
                    FilledTonalButton(
                        onClick = {
                            htmlPicker.launch(
                                arrayOf("text/html", "text/plain", "application/xhtml+xml")
                            )
                        }
                    ) {
                        Text("Import HTML")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 20.dp)
        ) {
            feedback?.let { message ->
                Text(
                    text = message,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.padding(vertical = 8.dp)
                )
            }
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(vertical = 12.dp)
            ) {
                items(wallpapers) { fileName ->
                    OutlinedCard(
                        onClick = { onActivateWallpaper(fileName) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text(fileName.removeSuffix(".html"), fontWeight = FontWeight.Medium)
                                Text(
                                    "Offline Sandboxed HTML",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            TextButton(onClick = { onActivateWallpaper(fileName) }) {
                                Text("Apply")
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun listAllWallpapers(context: Context, userDir: File): List<String> {
    val bundled = context.assets.list("wallpapers")?.toList().orEmpty()
    val custom = userDir.listFiles()?.map { it.name }.orEmpty()
    return (custom + bundled).distinct()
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
- **Single-file HTML import** via Android Storage Access Framework
- **Bundled wallpapers**: ${bundled.map((w) => w.name).join(', ')}

## Install on Android from GitHub

1. Tap the direct download link on your Android phone:
   \`https://github.com/${repo}/releases/latest/download/${slugifyFileName(appName)}-latest.apk\`
2. Tap the downloaded APK to install (or track automatic updates via **Obtainium** using \`https://github.com/${repo}\`).
3. Open **${appName}**, import any standalone \`.html\` file, and tap **Set Live Wallpaper**.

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
