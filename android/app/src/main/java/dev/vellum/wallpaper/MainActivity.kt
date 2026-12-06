package dev.vellum.wallpaper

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
                val safeName = "custom-${System.currentTimeMillis()}.html"
                File(wallpaperDir, safeName).writeText(html, Charsets.UTF_8)
                wallpapers = listAllWallpapers(context, wallpaperDir)
                feedback = "Imported $safeName (verified offline)."
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Vellum", fontWeight = FontWeight.SemiBold) },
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
