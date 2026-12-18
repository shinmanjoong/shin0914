package app.report.gamblewatch;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 화면은 assets/www/index.html 이 담당하고,
 * 이 클래스는 웹뷰가 직접 할 수 없는 일(다른 사이트의 글자 가져오기, 공유, 전화, 외부 브라우저)을 맡습니다.
 */
public class MainActivity extends Activity {

    private static final String HOME = "file:///android_asset/www/index.html";

    private WebView web;
    private final ExecutorService pool = Executors.newFixedThreadPool(3);
    private final Handler main = new Handler(Looper.getMainLooper());
    private String pendingShared = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                // 앱 화면 밖으로는 절대 이동하지 않습니다. (의심 사이트를 앱 안에서 여는 일 방지)
                return !req.getUrl().toString().startsWith("file:///android_asset/");
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");

        readSharedIntent(getIntent());
        web.loadUrl(HOME);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        readSharedIntent(intent);
        if (!pendingShared.isEmpty()) {
            String js = "window.onSharedText && window.onSharedText(" + JSONObject.quote(pendingShared) + ")";
            pendingShared = "";
            web.evaluateJavascript(js, null);
        }
    }

    private void readSharedIntent(Intent intent) {
        if (intent != null && Intent.ACTION_SEND.equals(intent.getAction())) {
            String t = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (t != null) pendingShared = t;
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.goBack ? window.goBack() : false", value -> {
            if (!"true".equals(value)) MainActivity.super.onBackPressed();
        });
    }

    @Override
    protected void onDestroy() {
        pool.shutdownNow();
        super.onDestroy();
    }

    private static boolean isWebUrl(String url) { return PageFetcher.isWebUrl(url); }

    /** PageFetcher 결과를 웹 화면이 읽는 JSON 으로 바꿉니다. */
    private JSONObject fetch(String startUrl) {
        PageFetcher.Result r = PageFetcher.fetch(startUrl);
        JSONObject out = new JSONObject();
        try {
            out.put("ok", r.ok);
            out.put("requestedUrl", r.requestedUrl);
            out.put("redirects", new JSONArray(r.redirects));
            if (r.ok) {
                out.put("status", r.status);
                out.put("finalUrl", r.finalUrl);
                out.put("server", r.server);
                out.put("contentType", r.contentType);
                out.put("html", r.html);
            } else {
                out.put("error", r.error);
            }
        } catch (Exception ignored) { }
        return out;
    }

    private static String nz(String s) { return s == null ? "" : s; }

    private void toast(String msg) {
        main.post(() -> Toast.makeText(this, msg, Toast.LENGTH_SHORT).show());
    }

    /** index.html 에서 window.Native.xxx() 로 부르는 함수들 */
    private class Bridge {

        @JavascriptInterface
        public boolean isApp() { return true; }

        @JavascriptInterface
        public void fetchPage(String url, String callbackId) {
            pool.execute(() -> {
                JSONObject r = fetch(url);
                String js = "window.__onFetch(" + JSONObject.quote(callbackId) + "," + JSONObject.quote(r.toString()) + ")";
                main.post(() -> web.evaluateJavascript(js, null));
            });
        }

        @JavascriptInterface
        public String takeSharedText() {
            String t = pendingShared;
            pendingShared = "";
            return t;
        }

        @JavascriptInterface
        public void openExternal(String url) {
            if (!isWebUrl(url)) return;
            main.post(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception e) {
                    toast("브라우저를 열 수 없습니다.");
                }
            });
        }

        @JavascriptInterface
        public void dial(String number) {
            String digits = number == null ? "" : number.replaceAll("[^0-9]", "");
            if (digits.isEmpty()) return;
            main.post(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + digits)));
                } catch (Exception e) {
                    toast("전화 앱을 열 수 없습니다.");
                }
            });
        }

        @JavascriptInterface
        public void share(String subject, String text) {
            main.post(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_SUBJECT, subject);
                i.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(i, "신고 내용 보내기"));
            });
        }

        @JavascriptInterface
        public void copy(String text) {
            main.post(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("report", text));
                toast("복사했습니다.");
            });
        }
    }
}
