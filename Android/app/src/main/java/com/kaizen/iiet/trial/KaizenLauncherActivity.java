package com.kaizen.iiet.trial;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.Context;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.WebViewOutcomeReceiver;
import androidx.webkit.WebViewStartUpConfig;
import androidx.webkit.WebViewStartUpResult;
import androidx.webkit.WebViewStartupException;

import java.net.URI;
import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class KaizenLauncherActivity extends Activity {
    private static final String SAVED_PAGE = "kaizenPage";
    private static final String INTRO_COMPLETE = "introComplete";
    private static final ExecutorService WEBVIEW_WORK = Executors.newSingleThreadExecutor();

    private View panel;
    private View progress;
    private View retry;
    private View introOverlay;
    private LauncherIntro intro;
    private TextView status;
    private FrameLayout content;
    private Uri home;
    private Uri requestedPage;
    private WebView page;
    private NativeFilePicker filePicker;
    private NativeReportPrinter reportPrinter;
    private NativePushAlerts pushAlerts;
    private boolean failed;
    private boolean pageReady;
    private boolean webViewStarting;
    private boolean webViewStarted;

    private final Runnable waiting = () -> status.setText(R.string.launcher_waiting);
    private final Runnable timeout = () -> {
        if (page != null) page.stopLoading();
        showError(R.string.launcher_connection_error);
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= 29) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        setContentView(R.layout.kaizen_launcher);

        View root = findViewById(R.id.launcher_root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets insets = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(root);

        content = findViewById(R.id.launcher_content);
        panel = findViewById(R.id.launcher_panel);
        progress = findViewById(R.id.launcher_progress);
        retry = findViewById(R.id.launcher_retry);
        status = findViewById(R.id.launcher_status);
        introOverlay = findViewById(R.id.launcher_intro_overlay);
        intro = findViewById(R.id.launcher_intro);
        findViewById(R.id.launcher_intro_skip).setOnClickListener(view -> finishIntro());
        retry.setOnClickListener(view -> openPage(requestedPage));
        home = Uri.parse(getString(R.string.kaizen_launch_url));
        filePicker = new NativeFilePicker(this);
        WEBVIEW_WORK.execute(filePicker::removeOldCaptures);
        reportPrinter = new NativeReportPrinter(this, home.toString());
        pushAlerts = new NativePushAlerts(this, home);

        String savedPage = state == null ? null : state.getString(SAVED_PAGE);
        Uri restored = savedPage == null ? null : Uri.parse(savedPage);
        Uri initial = isAppPage(restored) ? restored : entryPage(getIntent());
        if (state == null && home.equals(initial) && LauncherIntro.motionEnabled()
                && !getPreferences(Context.MODE_PRIVATE).getBoolean(INTRO_COMPLETE, false)) {
            introOverlay.setVisibility(View.VISIBLE);
            panel.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
            intro.start(this::finishIntro);
        }
        // Give the launcher a frame to draw before starting the WebView provider.
        panel.postOnAnimation(() -> panel.postOnAnimation(() -> {
            if (!isFinishing() && !isDestroyed() && requestedPage == null) openPage(initial);
        }));
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri link = intent.getData();
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && isAppPage(link)) {
            openPage(link);
        } else if (Intent.ACTION_MAIN.equals(intent.getAction()) && pageReady && isAppPage(currentPage())) {
            page.evaluateJavascript("window.dispatchEvent(new Event('kaizen-check-release'))", null);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        Uri current = currentPage();
        if (isAppPage(current) && current.getEncodedQuery() == null) {
            out.putString(SAVED_PAGE, current.toString());
        }
    }

    private Uri entryPage(Intent intent) {
        Uri link = intent.getData();
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && isAppPage(link)
                && !"/".equals(link.getEncodedPath())) return link;
        return home;
    }

    private boolean isAppPage(Uri url) {
        if (!isSameOrigin(url)) return false;
        String path = url.getEncodedPath();
        if (path == null || path.isEmpty() || "/".equals(path)) return true;
        if (!path.startsWith("/") || !path.equals(URI.create(url.toString()).normalize().getRawPath())
                || path.toLowerCase(Locale.ROOT).matches(".*%(?:2e|2f|5c).*")) return false;
        String section = path.split("/", 3)[1];
        switch (section) {
            case "login": case "forgot-password": case "reset-password":
            case "admin": case "hod": case "technician": case "management": case "settings":
                return true;
            default:
                return false;
        }
    }

    private boolean isSameOrigin(Uri url) {
        try {
            URI parsed = url == null ? null : URI.create(url.toString());
            return parsed != null && "https".equalsIgnoreCase(parsed.getScheme()) && parsed.getRawUserInfo() == null
                    && home.getHost().equalsIgnoreCase(parsed.getHost())
                    && (parsed.getPort() == -1 || parsed.getPort() == 443)
                    && parsed.getRawAuthority().matches("[A-Za-z0-9.\\-]+(?::443)?");
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }

    private Uri currentPage() {
        String address = page == null ? null : page.getUrl();
        return address == null ? null : Uri.parse(address);
    }

    private void openPage(Uri url) {
        requestedPage = url;
        failed = false;
        pageReady = false;
        showLoading();
        if (!webViewStarted) {
            startWebView();
            return;
        }
        boolean initialLoad = page == null;
        if (initialLoad) {
            try {
                createWebView();
            } catch (RuntimeException unavailable) {
                destroyWebView();
                showError(R.string.launcher_unavailable);
                return;
            }
        }
        Uri destination = initialLoad && url.getEncodedQuery() == null
                ? url.buildUpon().appendQueryParameter("_kaizen_shell", getString(R.string.kaizen_release_version)).build()
                : url;
        page.loadUrl(destination.toString(), Collections.singletonMap("Cache-Control", "no-cache"));
    }

    private void startWebView() {
        if (webViewStarting) return;
        webViewStarting = true;
        WebViewStartUpConfig config = new WebViewStartUpConfig.Builder(WEBVIEW_WORK).build();
        WebViewCompat.startUpWebView(getApplicationContext(), config, new WebViewOutcomeReceiver<WebViewStartUpResult, WebViewStartupException>() {
            @Override
            public void onResult(WebViewStartUpResult result) {
                webViewStarting = false;
                webViewStarted = true;
                if (!isFinishing() && !isDestroyed() && !failed) openPage(requestedPage);
            }

            @Override
            public void onError(WebViewStartupException error) {
                webViewStarting = false;
                if (!isFinishing() && !isDestroyed()) showError(R.string.launcher_unavailable);
            }
        });
    }

    private void createWebView() {
        page = new WebView(this);
        page.setBackgroundColor(getColor(R.color.kaizen_launcher_surface));
        page.setWebViewClient(new AppNavigation());
        page.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (!isAppPage(currentPage())) {
                    callback.onReceiveValue(null);
                    return true;
                }
                return filePicker.open(callback, params);
            }
        });
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportZoom(false);
        settings.setUserAgentString(settings.getUserAgentString() + " KaizenAndroid/"
                + getString(R.string.kaizen_release_version) + " KaizenLocalIntro/1");
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSaveFormData(false);
        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(page, false);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Uri origin = home.buildUpon().path(null).build();
            WebViewCompat.addWebMessageListener(page, "KaizenSession", Collections.singleton(origin.toString()),
                    (view, message, sourceOrigin, mainFrame, reply) -> {
                        if (!mainFrame || !origin.equals(sourceOrigin) || !"persist".equals(message.getData())) return;
                        WEBVIEW_WORK.execute(() -> {
                            cookies.flush();
                            view.post(() -> {
                                if (page == view) reply.postMessage("saved");
                            });
                        });
                    });
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            boolean locked = getSystemService(KeyguardManager.class).isDeviceSecure();
            WebViewCompat.addDocumentStartJavaScript(page,
                    "if (window === window.top) window.kaizenScreenLock = " + locked + ";",
                    Collections.singleton(home.buildUpon().path(null).build().toString()));
        }
        reportPrinter.attach(page);
        pushAlerts.attach(page);
        content.addView(page, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private void showLoading() {
        panel.animate().cancel();
        panel.setAlpha(1);
        panel.setVisibility(View.VISIBLE);
        status.setText(R.string.launcher_opening);
        progress.setVisibility(View.VISIBLE);
        retry.setVisibility(View.GONE);
        clearTimers();
        panel.postDelayed(waiting, 4500);
        panel.postDelayed(timeout, 70_000);
    }

    private void showPage() {
        if (failed || panel.getVisibility() != View.VISIBLE) return;
        clearTimers();
        panel.animate().alpha(0).setDuration(160).withEndAction(() -> panel.setVisibility(View.GONE));
    }

    private void finishIntro() {
        if (introOverlay.getVisibility() == View.VISIBLE) {
            getPreferences(Context.MODE_PRIVATE).edit().putBoolean(INTRO_COMPLETE, true).apply();
        }
        intro.stop();
        introOverlay.setVisibility(View.GONE);
        panel.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
        if (pageReady && !failed) showPage();
    }

    private void showError(int message) {
        failed = true;
        finishIntro();
        clearTimers();
        panel.animate().cancel();
        panel.setAlpha(1);
        panel.setVisibility(View.VISIBLE);
        progress.setVisibility(View.GONE);
        retry.setVisibility(View.VISIBLE);
        status.setText(message);
    }

    private void clearTimers() {
        panel.removeCallbacks(waiting);
        panel.removeCallbacks(timeout);
    }

    private void openExternal(Uri url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(this, R.string.launcher_link_error, Toast.LENGTH_SHORT).show();
        }
    }

    private final class AppNavigation extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!request.isForMainFrame()) return !isSameOrigin(url);
            if (isAppPage(url)) return false;
            if (request.hasGesture() && !request.isRedirect()
                    && ("mailto".equals(url.getScheme()) || ("https".equals(url.getScheme())
                    && (!isSameOrigin(url) || url.getPath().startsWith("/uploads/"))))) {
                openExternal(url);
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            Uri started = Uri.parse(url);
            if (!isAppPage(started)) {
                view.stopLoading();
                showError(R.string.launcher_connection_error);
                return;
            }
            requestedPage = started;
        }

        @Override
        public void onPageCommitVisible(WebView view, String url) {
            if (!isAppPage(Uri.parse(url))) return;
            pageReady = true;
            clearTimers();
            if (introOverlay.getVisibility() != View.VISIBLE) showPage();
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) showError(R.string.launcher_connection_error);
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) showError(R.string.launcher_connection_error);
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            handler.cancel();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            destroyWebView();
            filePicker.cancel();
            showError(R.string.launcher_connection_error);
            return true;
        }
    }

    private void goBack() {
        if (introOverlay.getVisibility() == View.VISIBLE) finishIntro();
        else if (!failed && page != null && page.canGoBack()) page.goBack();
        else finish();
    }

    @Override
    public void onBackPressed() {
        goBack();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        filePicker.onResult(request, result, data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        pushAlerts.onPermissionResult(requestCode);
    }

    @Override
    protected void onPause() {
        if (page != null) page.onPause();
        super.onPause();
    }

    @Override
    protected void onStop() {
        if (page != null) WEBVIEW_WORK.execute(() -> CookieManager.getInstance().flush());
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (page != null) page.onResume();
    }

    private void destroyWebView() {
        if (page == null) return;
        content.removeView(page);
        page.destroy();
        page = null;
    }

    @Override
    protected void onDestroy() {
        clearTimers();
        intro.stop();
        filePicker.cancel();
        reportPrinter.close();
        destroyWebView();
        super.onDestroy();
    }
}
