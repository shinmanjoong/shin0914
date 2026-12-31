package app.moonandcalm.photocoloring;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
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
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.print.PrintHelper;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Locale;

/**
 * The app UI is the web page in assets/www (shared with the website version).
 * This activity hosts that page offline and adds what a plain WebView lacks:
 * the photo picker, saving to the gallery, the share sheet and printing.
 */
public class MainActivity extends ComponentActivity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/www/index.html";
    private static final int PAPER = Color.rgb(0xfb, 0xf6, 0xec);
    private static final int MIN_WEBVIEW_MAJOR = 80;
    /** A Letter page at 200 dpi is a few MB as PNG; anything far larger is not ours. */
    private static final int MAX_IMAGE_BYTES = 40 * 1024 * 1024;

    private WebView webView;
    private ValueCallback<Uri[]> pendingChooser;
    private volatile boolean onOwnPage;

    private final ActivityResultLauncher<PickVisualMediaRequest> pickPhoto =
            registerForActivityResult(new ActivityResultContracts.PickVisualMedia(), uri -> {
                if (pendingChooser != null) {
                    pendingChooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
                    pendingChooser = null;
                }
            });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String problem = checkWebView();
        if (problem != null) {
            showWebViewProblem(problem);
            return;
        }
        // Light app: dark system bar icons at the top and bottom.
        EdgeToEdge.enable(this, SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
                SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(PAPER);
        View top = new View(this);
        View bottom = new View(this);
        top.setBackgroundColor(PAPER);
        bottom.setBackgroundColor(PAPER);
        webView = new WebView(this);
        webView.setBackgroundColor(PAPER);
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
        s.setDomStorageEnabled(true); // remembered style and paper size (localStorage)
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.addJavascriptInterface(new Bridge(), "MoonCalmAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                Uri u = Uri.parse(url);
                onOwnPage = "https".equals(u.getScheme()) && HOST.equals(u.getHost());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("https".equals(url.getScheme()) && HOST.equals(url.getHost())) return false;
                String scheme = url.getScheme() == null ? "" : url.getScheme().toLowerCase(Locale.ROOT);
                // Only ordinary links leave the app; intent:, file:, content: and the like are ignored.
                if (!scheme.equals("https") && !scheme.equals("http") && !scheme.equals("mailto")) return true;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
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
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingChooser != null) pendingChooser.onReceiveValue(null);
                pendingChooser = callback;
                try {
                    pickPhoto.launch(new PickVisualMediaRequest.Builder()
                            .setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE)
                            .build());
                } catch (ActivityNotFoundException e) {
                    pendingChooser = null;
                    return false;
                }
                return true;
            }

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

    /** Decodes "data:image/png;base64,..." from the page; null if it is not a PNG we made. */
    private static byte[] decodePng(String dataUrl) {
        String prefix = "data:image/png;base64,";
        if (dataUrl == null || !dataUrl.startsWith(prefix) || dataUrl.length() > MAX_IMAGE_BYTES * 4L / 3 + 64) return null;
        try {
            return Base64.decode(dataUrl.substring(prefix.length()), Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static String safeName(String name) {
        String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "");
        if (n.isEmpty() || n.startsWith(".")) n = "coloring-page.png";
        if (!n.toLowerCase(Locale.ROOT).endsWith(".png")) n += ".png";
        return n.length() > 60 ? n.substring(n.length() - 60) : n;
    }

    private Uri writeShareFile(byte[] png, String name) throws IOException {
        File dir = new File(getCacheDir(), "shared");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("no cache dir");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
            f.delete();
        File file = new File(dir, safeName(name));
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(png);
        }
        return FileProvider.getUriForFile(this, getPackageName() + ".files", file);
    }

    private void openShareSheet(byte[] png, String name, String title) {
        try {
            Uri uri = writeShareFile(png, name);
            Intent send = new Intent(Intent.ACTION_SEND)
                    .setType("image/png")
                    .putExtra(Intent.EXTRA_STREAM, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(send, title));
        } catch (IOException | ActivityNotFoundException ignored) {
        }
    }

    /** Called from the page's JavaScript. Methods run on a background thread. */
    private final class Bridge {
        @JavascriptInterface
        public String saveImage(String dataUrl, String name) {
            if (!onOwnPage) return "";
            byte[] png = decodePng(dataUrl);
            if (png == null) return "Sorry, the page could not be saved.";
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                // Saving to the gallery needs a storage permission before Android 10; use the share sheet instead.
                runOnUiThread(() -> openShareSheet(png, name, "Save coloring page"));
                return "Choose where to save your page.";
            }
            ContentResolver resolver = getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, safeName(name));
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Moon and Calm");
            values.put(MediaStore.Images.Media.IS_PENDING, 1);
            Uri item = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (item == null) return "Sorry, the page could not be saved.";
            try (OutputStream out = resolver.openOutputStream(item)) {
                if (out == null) throw new IOException("no stream");
                out.write(png);
            } catch (IOException e) {
                resolver.delete(item, null, null);
                return "Sorry, the page could not be saved.";
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            resolver.update(item, values, null, null);
            return "Saved to Pictures › Moon and Calm.";
        }

        @JavascriptInterface
        public void shareImage(String dataUrl, String name) {
            if (!onOwnPage) return;
            byte[] png = decodePng(dataUrl);
            if (png != null) runOnUiThread(() -> openShareSheet(png, name, "Share coloring page"));
        }

        @JavascriptInterface
        public void printImage(String dataUrl, String jobName) {
            if (!onOwnPage) return;
            byte[] png = decodePng(dataUrl);
            if (png == null) return;
            Bitmap bitmap = BitmapFactory.decodeByteArray(png, 0, png.length);
            if (bitmap == null) return;
            String job = jobName == null || jobName.trim().isEmpty() ? "Coloring page" : jobName.trim();
            runOnUiThread(() -> {
                if (!PrintHelper.systemSupportsPrint()) return;
                PrintHelper helper = new PrintHelper(MainActivity.this);
                helper.setScaleMode(PrintHelper.SCALE_MODE_FIT);
                helper.setColorMode(PrintHelper.COLOR_MODE_MONOCHROME);
                helper.setOrientation(bitmap.getWidth() > bitmap.getHeight()
                        ? PrintHelper.ORIENTATION_LANDSCAPE : PrintHelper.ORIENTATION_PORTRAIT);
                helper.printBitmap(job, bitmap);
            });
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (webView != null) webView.getSettings().setTextZoom(Math.round(newConfig.fontScale * 100));
    }

    @Override
    protected void onDestroy() {
        if (pendingChooser != null) {
            pendingChooser.onReceiveValue(null);
            pendingChooser = null;
        }
        if (webView != null) {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
