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

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 화면은 assets/www/index.html 이 담당하고,
 * 이 클래스는 웹뷰가 직접 할 수 없는 일(다른 사이트의 글자 가져오기, 공유, 전화, 외부 브라우저)을 맡습니다.
 */
public class MainActivity extends Activity {

    private static final String HOME = "file:///android_asset/www/index.html";
    private static final int MAX_BYTES = 1_500_000;
    private static final int MAX_REDIRECTS = 5;
    private static final String UA =
            "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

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

    private static boolean isWebUrl(String url) {
        if (url == null) return false;
        String u = url.trim().toLowerCase(Locale.ROOT);
        return u.startsWith("http://") || u.startsWith("https://");
    }

    /** 페이지를 '글자로만' 받아옵니다. 스크립트·이미지는 실행하거나 받지 않습니다. */
    private JSONObject fetch(String startUrl) {
        JSONObject out = new JSONObject();
        JSONArray chain = new JSONArray();
        try {
            String current = startUrl.trim();
            out.put("requestedUrl", current);
            for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                if (!isWebUrl(current)) throw new IllegalArgumentException("http/https 주소만 검사할 수 있습니다.");
                chain.put(current);
                HttpURLConnection c = (HttpURLConnection) new URL(current).openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(10_000);
                c.setReadTimeout(12_000);
                c.setRequestProperty("User-Agent", UA);
                c.setRequestProperty("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5");
                c.setRequestProperty("Accept-Language", "ko-KR,ko;q=0.9");
                int code = c.getResponseCode();
                if (code >= 300 && code < 400) {
                    String loc = c.getHeaderField("Location");
                    c.disconnect();
                    if (loc == null) break;
                    current = new URL(new URL(current), loc).toString();
                    continue;
                }
                out.put("status", code);
                out.put("finalUrl", current);
                out.put("server", nz(c.getHeaderField("Server")));
                String ctype = nz(c.getContentType());
                out.put("contentType", ctype);
                InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                byte[] body = in == null ? new byte[0] : readLimited(in);
                c.disconnect();
                out.put("html", decode(body, ctype));
                out.put("ok", true);
                out.put("redirects", chain);
                return out;
            }
            throw new IllegalStateException("리다이렉트가 너무 많습니다.");
        } catch (Exception e) {
            try {
                out.put("ok", false);
                out.put("redirects", chain);
                out.put("error", e.getClass().getSimpleName() + ": " + nz(e.getMessage()));
            } catch (Exception ignored) { }
            return out;
        }
    }

    private static byte[] readLimited(InputStream in) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[16_384];
        int n;
        while ((n = in.read(buf)) != -1) {
            bos.write(buf, 0, n);
            if (bos.size() >= MAX_BYTES) break;
        }
        in.close();
        return bos.toByteArray();
    }

    private static final Pattern CHARSET = Pattern.compile("charset\\s*=\\s*[\"']?([A-Za-z0-9_\\-]+)", Pattern.CASE_INSENSITIVE);

    private static String decode(byte[] body, String contentType) {
        String cs = null;
        Matcher m = CHARSET.matcher(contentType);
        if (m.find()) cs = m.group(1);
        if (cs == null) {
            String head = new String(body, 0, Math.min(body.length, 4096), Charset.forName("ISO-8859-1"));
            Matcher m2 = CHARSET.matcher(head);
            if (m2.find()) cs = m2.group(1);
        }
        try {
            return new String(body, cs == null ? Charset.forName("UTF-8") : Charset.forName(cs));
        } catch (Exception e) {
            return new String(body, Charset.forName("UTF-8"));
        }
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
