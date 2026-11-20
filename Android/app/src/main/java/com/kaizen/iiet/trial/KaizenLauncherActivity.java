package com.kaizen.iiet.trial;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.widget.TextView;

import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

import com.google.androidbrowserhelper.trusted.QualityEnforcer;
import com.google.androidbrowserhelper.trusted.SessionStore;
import com.google.androidbrowserhelper.trusted.SharedPreferencesTokenStore;
import com.google.androidbrowserhelper.trusted.TwaLauncher;
import com.google.androidbrowserhelper.trusted.TwaSharedPreferencesManager;

public final class KaizenLauncherActivity extends Activity {
    private TextView status;
    private Uri trialUrl;
    private TwaLauncher launcher;
    private boolean shouldOpen;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.kaizen_launcher);
        status = findViewById(R.id.launcher_status);
        findViewById(R.id.launcher_open_browser).setOnClickListener(view -> {
            closeLauncher();
            openBrowser(CustomTabsClient.getPackageName(this, null));
        });
        prepareLaunch(getIntent(), state == null);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        prepareLaunch(intent, true);
    }

    @Override
    protected void onPostResume() {
        super.onPostResume();
        if (shouldOpen) {
            shouldOpen = false;
            openTrial();
        }
    }

    private void prepareLaunch(Intent intent, boolean openAutomatically) {
        Uri home = Uri.parse(getString(R.string.kaizen_launch_url));
        Uri link = Intent.ACTION_VIEW.equals(intent.getAction()) ? intent.getData() : null;
        trialUrl = link != null && "https".equalsIgnoreCase(link.getScheme())
                && home.getHost().equalsIgnoreCase(link.getHost())
                && link.getUserInfo() == null && (link.getPort() == -1 || link.getPort() == 443)
                ? link : home;
        shouldOpen = openAutomatically;
        status.setText(shouldOpen ? R.string.launcher_opening : R.string.launcher_browser_hint);
    }

    private void openTrial() {
        if (isFinishing()) return;
        closeLauncher();
        int teal = getColor(R.color.kaizen_teal);
        TrustedWebActivityIntentBuilder builder = new TrustedWebActivityIntentBuilder(trialUrl)
                .setDefaultColorSchemeParams(new CustomTabColorSchemeParams.Builder()
                        .setToolbarColor(teal)
                        .setNavigationBarColor(teal)
                        .build());
        try {
            launcher = new TwaLauncher(this, null, SessionStore.makeSessionId(getTaskId()),
                    new SharedPreferencesTokenStore(this));
            launcher.setStartupUptimeMillis(SystemClock.uptimeMillis());
            launcher.launch(builder, new QualityEnforcer(), null,
                    () -> status.setText(R.string.launcher_browser_hint),
                    (context, intent, provider, onLaunched) -> openBrowser(provider));
            new TwaSharedPreferencesManager(this)
                    .writeLastLaunchedProviderPackageName(launcher.getProviderPackage());
        } catch (RuntimeException failure) {
            Log.w("KaizenLauncher", "Full-screen launch unavailable: " + failure.getClass().getSimpleName());
            openBrowser(CustomTabsClient.getPackageName(this, null));
        }
    }

    private void openBrowser(String provider) {
        Intent intent = new Intent(Intent.ACTION_VIEW, trialUrl);
        if (provider != null) {
            intent.setPackage(provider);
        } else {
            // Match browser activities only, so the verified KAIZEN link cannot relaunch this app.
            intent.setSelector(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_BROWSER));
        }
        try {
            startActivity(intent);
            status.setText(R.string.launcher_browser_hint);
        } catch (ActivityNotFoundException | SecurityException failure) {
            status.setText(R.string.launcher_browser_unavailable);
        }
    }

    private void closeLauncher() {
        if (launcher != null) {
            launcher.destroy();
            launcher = null;
        }
    }

    @Override
    protected void onDestroy() {
        closeLauncher();
        super.onDestroy();
    }
}
