# WebView 에서 호출하는 자바스크립트 브리지 메서드는 이름이 바뀌면 안 됩니다.
-keepclassmembers class app.drawing.materials.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
