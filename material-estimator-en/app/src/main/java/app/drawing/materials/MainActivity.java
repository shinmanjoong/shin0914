package app.drawing.materials;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JsResult;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * The app UI is the web page in assets/www. This activity hosts that page and
 * wires only camera, file picking, CSV sharing and Back to Android features.
 */
public class MainActivity extends ComponentActivity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/www/index.html";
    private static final int NAVY = Color.rgb(0x1f, 0x3a, 0x5f);
    /** The UI code (incl. the Anthropic SDK) uses Array.prototype.at etc., supported from Chromium 92. */
    private static final int MIN_WEBVIEW_MAJOR = 92;

    private WebView webView;
    private ValueCallback<Uri[]> pendingChooser;
    private Uri pendingPhoto;
    private File pendingPhotoFile;

    private final ActivityResultLauncher<Uri> takePicture =
            registerForActivityResult(new ActivityResultContracts.TakePicture(), ok -> {
                // Some camera apps return RESULT_OK even when saving failed. Never pass an empty file.
                boolean saved = ok && pendingPhoto != null && pendingPhotoFile != null && pendingPhotoFile.length() > 0;
                if (ok && !saved) {
                    Toast.makeText(this, "The photo was not saved. Take it again or pick one from your gallery.", Toast.LENGTH_LONG).show();
                }
                deliver(saved ? new Uri[]{pendingPhoto} : null);
                pendingPhoto = null;
                pendingPhotoFile = null;
            });

    private final ActivityResultLauncher<Intent> pickFiles =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
                Intent data = result.getData();
                if (result.getResultCode() != RESULT_OK || data == null) {
                    deliver(null);
                    return;
                }
                ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() > 0) {
                    Uri[] uris = new Uri[clip.getItemCount()];
                    for (int i = 0; i < uris.length; i++) uris[i] = clip.getItemAt(i).getUri();
                    deliver(uris);
                } else if (data.getData() != null) {
                    deliver(new Uri[]{data.getData()});
                } else {
                    deliver(null);
                }
            });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String webViewProblem = checkWebView();
        if (webViewProblem != null) {
            showWebViewProblem(webViewProblem);
            return;
        }
        // Draw edge to edge with transparent system bars: light icons on the navy top, dark icons on the white bottom.
        // (Android 8–14 otherwise leaves a grey status bar and black navigation bar.)
        EdgeToEdge.enable(this,
                SystemBarStyle.dark(Color.TRANSPARENT),
                SystemBarStyle.light(Color.TRANSPARENT, Color.argb(0x80, 0x1b, 0x1b, 0x1b)));

        // [navy area, status bar height] + [WebView] + [white area, nav bar/keyboard height]
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);
        View top = new View(this);
        top.setBackgroundColor(NAVY);
        View bottom = new View(this);
        bottom.setBackgroundColor(Color.WHITE);
        webView = new WebView(this);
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
        // App state (settings, history) lives in localStorage, so always start from the first screen.
        // (restoreState can return null after process death and leave a blank screen.)
        webView.loadUrl(START_URL);
        new Thread(this::cleanCache).start();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView == null) { finish(); return; }
                webView.evaluateJavascript("(window.__onBack && window.__onBack()) === true", handled -> {
                    // Move to background instead of closing, so prepared drawings and inputs survive.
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
        int major;
        try {
            major = Integer.parseInt(version.split("\\.")[0]);
        } catch (NumberFormatException e) {
            return null; // Do not block if the version cannot be read.
        }
        if (major < MIN_WEBVIEW_MAJOR) {
            return "Android System WebView is too old (installed " + version + ", needs " + MIN_WEBVIEW_MAJOR + " or later).";
        }
        return null;
    }

    private void showWebViewProblem(String reason) {
        new AlertDialog.Builder(this)
                .setTitle("Update required")
                .setMessage(reason + "\n\nUpdate \"Android System WebView\" (or Chrome) from the Play Store, then reopen the app.")
                .setCancelable(false)
                .setPositiveButton("Open Play Store", (d, w) -> {
                    Intent market = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview"));
                    try {
                        startActivity(market);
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
        s.setDomStorageEnabled(true); // settings and history (localStorage)
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // read picked photos (content://)
        s.setMediaPlaybackRequiresUserGesture(true);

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
                    startActivity(new Intent(Intent.ACTION_VIEW, url)); // external links open in the browser
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // The default is to kill the whole app; recreate the view instead.
                deliver(null);
                if (view == webView) {
                    ((ViewGroup) view.getParent()).removeView(view);
                    view.destroy();
                    webView = null;
                    Toast.makeText(MainActivity.this, "Reloading the screen.", Toast.LENGTH_SHORT).show();
                    recreate();
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            // The default dialog shows a title like "https://appassets... says"; use our own.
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

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingChooser != null) pendingChooser.onReceiveValue(null);
                pendingChooser = callback;
                try {
                    if (params.isCaptureEnabled()) openCamera();
                    else if (acceptsBackup(params)) openBackupPicker();
                    else openPicker(params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    return true;
                } catch (ActivityNotFoundException | IOException e) {
                    deliver(null);
                    Toast.makeText(MainActivity.this, "Could not open the camera or file app.", Toast.LENGTH_SHORT).show();
                    return true;
                }
            }
        });

        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");
    }

    private void openCamera() throws IOException {
        File dir = new File(getCacheDir(), "camera");
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("cache dir");
        File photo = new File(dir, "drawing_" + System.currentTimeMillis() + ".jpg");
        pendingPhotoFile = photo;
        pendingPhoto = FileProvider.getUriForFile(this, getPackageName() + ".files", photo);
        takePicture.launch(pendingPhoto);
    }

    private void openPicker(boolean multiple) {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "application/pdf"});
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
        pickFiles.launch(Intent.createChooser(intent, "Choose drawings"));
    }

    /** The backup import field asks for .json files (drawing pickers ask for images/PDF). */
    private static boolean acceptsBackup(WebChromeClient.FileChooserParams params) {
        String[] types = params.getAcceptTypes();
        if (types == null) return false;
        for (String t : types) if (t != null && t.toLowerCase().contains("json")) return true;
        return false;
    }

    /** Backup files: many file apps label .json as text/plain or octet-stream, so allow any file; the page checks it. */
    private void openBackupPicker() {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        pickFiles.launch(Intent.createChooser(intent, "Choose a backup file"));
    }

    private void deliver(Uri[] uris) {
        if (pendingChooser != null) {
            pendingChooser.onReceiveValue(uris);
            pendingChooser = null;
        }
    }

    /** Features the web page calls through window.AndroidBridge */
    public class Bridge {
        /** Keeps the screen on during analysis (1–3 min) so the connection is not dropped. */
        @JavascriptInterface
        public void keepScreenOn(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void shareFile(String name, String mime, String content) {
            try {
                File dir = new File(getCacheDir(), "exports");
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("cache dir");
                File file = new File(dir, new File(name).getName()); // strip path characters
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", file);
                Intent send = new Intent(Intent.ACTION_SEND)
                        .setType(mime)
                        .putExtra(Intent.EXTRA_STREAM, uri)
                        .putExtra(Intent.EXTRA_SUBJECT, file.getName())
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(send, "Save or share take-off")));
            } catch (IOException | RuntimeException e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not save the file.", Toast.LENGTH_SHORT).show());
            }
        }
    }

    /** Clean up camera photos and exported CSVs left from earlier runs (older than a day) */
    private void cleanCache() {
        long cutoff = System.currentTimeMillis() - 24L * 60 * 60 * 1000;
        for (String name : new String[]{"camera", "exports"}) {
            File[] files = new File(getCacheDir(), name).listFiles();
            if (files == null) continue;
            for (File f : files) {
                if (f.lastModified() < cutoff) //noinspection ResultOfMethodCallIgnored
                    f.delete();
            }
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // The activity is not recreated (protects a running analysis), so apply the system font scale manually.
        if (webView != null) webView.getSettings().setTextZoom(Math.round(newConfig.fontScale * 100));
    }

    @Override
    protected void onDestroy() {
        deliver(null);
        if (webView != null) {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
