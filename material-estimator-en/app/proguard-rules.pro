# JavaScript bridge methods called from the WebView must keep their names.
-keepclassmembers class app.drawing.materials.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
