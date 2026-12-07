package dev.vellum.wallpaper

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
            prefs.getString("active_wallpaper", entries.firstOrNull()?.fileName ?: "kinetic-silk.html")
                ?: "kinetic-silk.html"
        )
    }
    var selectedFileName by remember {
        mutableStateOf(
            if (entries.any { it.fileName == activeOnDevice }) activeOnDevice
            else entries.firstOrNull()?.fileName ?: "kinetic-silk.html"
        )
    }
    var activeTab by remember { mutableStateOf("wallpapers") }
    var fullscreenPreview by remember { mutableStateOf(false) }
    var pendingDelete by remember { mutableStateOf<WallpaperEntry?>(null) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var isErrorStatus by remember { mutableStateOf(false) }

    var fpsCap by remember { mutableIntStateOf(prefs.getInt("fps_cap", 60)) }
    var blockNetwork by remember {
        mutableStateOf(prefs.getBoolean("block_network", true))
    }
    var suspendWhenHidden by remember {
        mutableStateOf(prefs.getBoolean("suspend_when_hidden", true))
    }
    var strictCsp by remember {
        mutableStateOf(prefs.getBoolean("strict_csp", true))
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
                statusMessage = "Imported $targetFileName"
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
                            text = "Vellum",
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
                                    text = "${entries.size} files",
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
                                                contentDescription = "Delete ${entry.displayTitle}",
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
                                                    text = "$target fps",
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
                                        text = "Vellum v1.0.0",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = InkObsidian
                                    )
                                    Text(
                                        text = "dev.vellum.wallpaper · Zero INTERNET permission · Hardware WallpaperService",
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
                        text = "Remove ${entry.fileName} from your device vault. Built-in presets cannot be deleted.",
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
                                selectedFileName = updated.firstOrNull()?.fileName ?: "kinetic-silk.html"
                            }
                            if (activeOnDevice == entry.fileName) {
                                val nextDefault = updated.firstOrNull()?.fileName ?: "kinetic-silk.html"
                                activeOnDevice = nextDefault
                                prefs.edit().putString("active_wallpaper", nextDefault).commit()
                            }
                            isErrorStatus = false
                            statusMessage = "Deleted ${entry.fileName}"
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
                context.assets.open("wallpapers/$name").use { it.readBytes().size.toLong() }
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
        .replace(Regex("""[\\/:*?"<>|]"""), "-")
        .replace("..", "")
        .trim()
        .ifEmpty { "wallpaper.html" }
    return if (sanitized.endsWith(".html", true) || sanitized.endsWith(".htm", true)) {
        sanitized
    } else {
        "$sanitized.html"
    }
}

private fun resolveUniqueFileName(dir: File, desiredName: String): String {
    if (!File(dir, desiredName).exists()) return desiredName
    val dotIdx = desiredName.lastIndexOf('.')
    val stem = if (dotIdx > 0) desiredName.substring(0, dotIdx) else desiredName
    val ext = if (dotIdx > 0) desiredName.substring(dotIdx) else ".html"
    var counter = 2
    while (File(dir, "$stem ($counter)$ext").exists()) {
        counter++
    }
    return "$stem ($counter)$ext"
}

private fun formatDisplayTitle(fileName: String): String {
    val base = fileName
        .replace(Regex("""\.html?$""", RegexOption.IGNORE_CASE), "")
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
    if (bytes < 1024L) return "$bytes B"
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
