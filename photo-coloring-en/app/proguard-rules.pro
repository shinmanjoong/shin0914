# The page calls these through window.MoonCalmAndroid; keep them in release builds.
-keepattributes JavascriptInterface
-keepclassmembers class app.moonandcalm.photocoloring.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
