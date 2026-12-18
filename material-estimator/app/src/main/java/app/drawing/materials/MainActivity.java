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
 * 앱 화면은 assets/www 의 웹 페이지입니다. 이 액티비티는 그 페이지를 띄우고
 * 카메라·파일 선택·CSV 공유·뒤로가기만 Android 기능으로 연결합니다.
 */
public class MainActivity extends ComponentActivity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/www/index.html";
    private static final int NAVY = Color.rgb(0x1f, 0x3a, 0x5f);
    /** 화면 코드(Anthropic SDK 포함)가 쓰는 Array.prototype.at 등은 Chromium 92 부터 지원됩니다. */
    private static final int MIN_WEBVIEW_MAJOR = 92;

    private WebView webView;
    private ValueCallback<Uri[]> pendingChooser;
    private Uri pendingPhoto;
    private File pendingPhotoFile;

    private final ActivityResultLauncher<Uri> takePicture =
            registerForActivityResult(new ActivityResultContracts.TakePicture(), ok -> {
                // 일부 카메라 앱은 저장에 실패해도 성공(RESULT_OK)을 돌려줍니다. 빈 파일은 넘기지 않습니다.
                boolean saved = ok && pendingPhoto != null && pendingPhotoFile != null && pendingPhotoFile.length() > 0;
                if (ok && !saved) {
                    Toast.makeText(this, "사진이 저장되지 않았습니다. 다시 촬영하거나 갤러리에서 골라 주세요.", Toast.LENGTH_LONG).show();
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
        // 화면 끝까지 그리고 시스템 바는 투명하게: 상단은 남색 영역 위 흰 아이콘, 하단은 흰 영역 위 어두운 아이콘.
        // (Android 8~14 는 바 색을 직접 지정하지 않으면 회색 상단바·검은 하단바가 남습니다.)
        EdgeToEdge.enable(this,
                SystemBarStyle.dark(Color.TRANSPARENT),
                SystemBarStyle.light(Color.TRANSPARENT, Color.argb(0x80, 0x1b, 0x1b, 0x1b)));

        // [상태바 높이 남색 영역] + [WebView] + [하단 시스템바/키보드 높이 흰 영역]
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
        // 앱 상태(설정·기록)는 localStorage 에 있으므로 항상 첫 화면부터 엽니다.
        // (restoreState 는 프로세스 종료 뒤 실패하면 null 을 돌려 빈 화면이 될 수 있습니다.)
        webView.loadUrl(START_URL);
        new Thread(this::cleanCache).start();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView == null) { finish(); return; }
                webView.evaluateJavascript("(window.__onBack && window.__onBack()) === true", handled -> {
                    // 앱을 닫지 않고 뒤로 보냅니다. 돌아오면 준비해 둔 도면·입력이 그대로 남아 있습니다.
                    if (!"true".equals(handled)) moveTaskToBack(true);
                });
            }
        });
    }

    /** WebView 가 없거나 너무 오래되면 이유를, 괜찮으면 null 을 돌려줍니다. */
    private String checkWebView() {
        PackageInfo pkg;
        try {
            pkg = WebViewCompat.getCurrentWebViewPackage(this);
        } catch (RuntimeException e) {
            pkg = null;
        }
        if (pkg == null) return "이 기기에서 웹 화면 구성요소(Android System WebView)를 찾을 수 없습니다.";
        String version = pkg.versionName == null ? "" : pkg.versionName;
        int major;
        try {
            major = Integer.parseInt(version.split("\\.")[0]);
        } catch (NumberFormatException e) {
            return null; // 버전을 읽을 수 없으면 막지 않습니다.
        }
        if (major < MIN_WEBVIEW_MAJOR) {
            return "Android System WebView 가 너무 오래되었습니다(현재 " + version + ", 필요 " + MIN_WEBVIEW_MAJOR + " 이상).";
        }
        return null;
    }

    private void showWebViewProblem(String reason) {
        new AlertDialog.Builder(this)
                .setTitle("업데이트가 필요합니다")
                .setMessage(reason + "\n\nPlay 스토어에서 ‘Android System WebView’(또는 Chrome)를 업데이트한 뒤 다시 열어 주세요.")
                .setCancelable(false)
                .setPositiveButton("Play 스토어 열기", (d, w) -> {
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
                .setNegativeButton("닫기", (d, w) -> finish())
                .show();
    }

    private void setUpWebView() {
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debuggable);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // 설정·기록 저장(localStorage)
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // 선택한 사진(content://) 읽기
        s.setMediaPlaybackRequiresUserGesture(true);

        // assets 를 https 주소로 제공해 일반 웹페이지처럼 동작하게 합니다.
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
                if (HOST.equals(url.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url)); // 외부 링크는 브라우저로
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // 기본 동작은 앱 전체 종료입니다. 화면만 다시 만듭니다.
                deliver(null);
                if (view == webView) {
                    ((ViewGroup) view.getParent()).removeView(view);
                    view.destroy();
                    webView = null;
                    Toast.makeText(MainActivity.this, "화면을 다시 불러옵니다.", Toast.LENGTH_SHORT).show();
                    recreate();
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            // 기본 대화상자는 "https://appassets... 의 메시지" 같은 영어 제목이 붙어 나옵니다.
            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("확인", (d, w) -> result.confirm())
                        .setNegativeButton("취소", (d, w) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("확인", (d, w) -> result.confirm())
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
                    else openPicker(params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    return true;
                } catch (ActivityNotFoundException | IOException e) {
                    deliver(null);
                    Toast.makeText(MainActivity.this, "카메라나 파일 앱을 열 수 없습니다.", Toast.LENGTH_SHORT).show();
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
        pickFiles.launch(Intent.createChooser(intent, "도면 선택"));
    }

    private void deliver(Uri[] uris) {
        if (pendingChooser != null) {
            pendingChooser.onReceiveValue(uris);
            pendingChooser = null;
        }
    }

    /** 웹 화면에서 window.AndroidBridge 로 부르는 기능 */
    public class Bridge {
        /** 분석(1~3분) 중 화면이 꺼져 연결이 끊기지 않게 합니다. */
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
                File file = new File(dir, new File(name).getName()); // 경로 문자 제거
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", file);
                Intent send = new Intent(Intent.ACTION_SEND)
                        .setType(mime)
                        .putExtra(Intent.EXTRA_STREAM, uri)
                        .putExtra(Intent.EXTRA_SUBJECT, file.getName())
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(send, "산출서 저장·공유")));
            } catch (IOException | RuntimeException e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "파일을 저장하지 못했습니다.", Toast.LENGTH_SHORT).show());
            }
        }
    }

    /** 지난 실행에서 남은 촬영 사진·내보낸 CSV 정리 (하루 지난 것만) */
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
        // 화면을 다시 만들지 않으므로(진행 중인 분석 보호) 시스템 글자 크기만 직접 반영합니다.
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
