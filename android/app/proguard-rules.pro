-keep class dev.vellum.wallpaper.MainActivity { *; }
-keep class dev.vellum.wallpaper.HtmlWallpaperService { *; }
-keep class dev.vellum.wallpaper.HtmlWallpaperService$* { *; }
-dontwarn androidx.webkit.**
-assumenosideeffects class android.util.Log {
    public static int d(...);
    public static int v(...);
}
