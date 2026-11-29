package com.kaizen.iiet.trial;

import android.app.Activity;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintJob;
import android.print.PrintManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.util.Collections;

final class NativeReportPrinter {
    private final Activity activity;
    private final Uri origin;
    private WebView report;
    private PrintJob job;

    NativeReportPrinter(Activity activity, String home) {
        this.activity = activity;
        origin = Uri.parse(home).buildUpon().path(null).build();
    }

    void attach(WebView main) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(main, "KaizenReport", Collections.singleton(origin.toString()),
                (view, message, sourceOrigin, mainFrame, reply) -> {
                    if (!mainFrame || !origin.equals(sourceOrigin)) return;
                    String html = message.getData();
                    if (html == null || html.isEmpty() || html.length() > 2_000_000) {
                        showError();
                        return;
                    }
                    print(html);
                });
    }

    private void print(String html) {
        if (report != null && (job == null || !(job.isCompleted() || job.isFailed() || job.isCancelled()))) return;
        close();
        report = new WebView(activity);
        report.getSettings().setBlockNetworkLoads(true);
        report.getSettings().setAllowFileAccess(false);
        report.getSettings().setAllowContentAccess(false);
        report.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if (view != report || job != null) return;
                try {
                    PrintManager manager = activity.getSystemService(PrintManager.class);
                    String title = activity.getString(R.string.launcher_report);
                    job = manager.print(title, view.createPrintDocumentAdapter(title), new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4.asLandscape()).build());
                } catch (RuntimeException unavailable) {
                    close();
                    showError();
                }
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == report) close();
                showError();
                return true;
            }
        });
        String policy = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">";
        report.loadDataWithBaseURL(null, policy + html, "text/html", "UTF-8", null);
    }

    void close() {
        if (report != null) report.destroy();
        report = null;
        job = null;
    }

    private void showError() {
        Toast.makeText(activity, R.string.launcher_print_error, Toast.LENGTH_SHORT).show();
    }
}
