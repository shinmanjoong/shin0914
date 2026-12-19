package app.saju.fortune.en;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;

import androidx.activity.ComponentActivity;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;

/**
 * The app UI is the web page in assets/www (shared with the iOS, desktop and website versions).
 * This activity hosts that page offline and connects the Android Back button.
 */
public class MainActivity extends ComponentActivity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/www/index.html";
    private static final int NIGHT = Color.rgb(0x12, 0x0d, 0x2e);
    /** The UI uses optional chaining and other modern JS, supported from Chromium 80. */
    private static final int MIN_WEBVIEW_MAJOR = 80;

    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String problem = checkWebView();
        if (problem != null) {
            showWebViewProblem(problem);
            return;
        }
        // Dark app: light system bar icons at the top and bottom.
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(NIGHT);
        View top = new View(this);
        View bottom = new View(this);
        top.setBackgroundColor(NIGHT);
        bottom.setBackgroundColor(NIGHT);
        webView = new WebView(this);
        webView.setBackgroundColor(NIGHT);
        root.addView(top, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        root.addView(webView, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(bottom, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        setContentView(root);

        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets sys = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(sys.left, 0, sys.right, 0);
            top.getLayoutParams().height = sys.top;
            bottom.getLayoutParams().height = Math.max(sys.bottom, ime.bottom);
            top.requestLayout();
            bottom.requestLayout();
            return WindowInsetsCompat.CONSUMED;
        });

        setUpWebView();
        webView.loadUrl(START_URL);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView == null) { finish(); return; }
                webView.evaluateJavascript("(window.__onBack && window.__onBack()) === true", handled -> {
                    if (!"true".equals(handled)) moveTaskToBack(true);
                });
            }
        });
    }

    /** Returns why WebView is missing or too old, or null if it is fine. */
    private String checkWebView() {
        PackageInfo pkg;
        try {
            pkg = WebViewCompat.getCurrentWebViewPackage(this);
        } catch (RuntimeException e) {
            pkg = null;
        }
        if (pkg == null) return "Android System WebView was not found on this device.";
        String version = pkg.versionName == null ? "" : pkg.versionName;
        try {
            int major = Integer.parseInt(version.split("\\.")[0]);
            if (major < MIN_WEBVIEW_MAJOR) {
                return "Android System WebView is too old (installed " + version + ", needs " + MIN_WEBVIEW_MAJOR + " or later).";
            }
        } catch (NumberFormatException ignored) {
            // Do not block if the version cannot be read.
        }
        return null;
    }

    private void showWebViewProblem(String reason) {
        new AlertDialog.Builder(this)
                .setTitle("Update required")
                .setMessage(reason + "\n\nUpdate \"Android System WebView\" (or Chrome) from the Play Store, then reopen the app.")
                .setCancelable(false)
                .setPositiveButton("Open Play Store", (d, w) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview")));
                    } catch (ActivityNotFoundException e) {
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW,
                                    Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview")));
                        } catch (ActivityNotFoundException ignored) {
                        }
                    }
                    finish();
                })
                .setNegativeButton("Close", (d, w) -> finish())
                .show();
    }

    private void setUpWebView() {
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debuggable);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // profile and saved picks (localStorage)
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        // Serve assets from an https origin so the page behaves like a normal website.
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("https".equals(url.getScheme()) && HOST.equals(url.getHost())) return false;
                String scheme = url.getScheme() == null ? "" : url.getScheme().toLowerCase(java.util.Locale.ROOT);
                // Only ordinary links leave the app; intent:, file:, content: and the like are ignored.
                if (!scheme.equals("https") && !scheme.equals("http") && !scheme.equals("tel") && !scheme.equals("mailto")) return true;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url)); // external links (tel:, https:) leave the app
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // The default is to kill the whole app; recreate the screen instead.
                if (view == webView) {
                    ((ViewGroup) view.getParent()).removeView(view);
                    view.destroy();
                    webView = null;
                    recreate();
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            // Replace the default "https://appassets... says" dialog title with plain dialogs.
            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("OK", (d, w) -> result.confirm())
                        .setNegativeButton("Cancel", (d, w) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("OK", (d, w) -> result.confirm())
                        .setOnCancelListener(d -> result.confirm())
                        .show();
                return true;
            }
        });
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // The activity is not recreated on config changes, so apply the system font scale manually.
        if (webView != null) webView.getSettings().setTextZoom(Math.round(newConfig.fontScale * 100));
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
