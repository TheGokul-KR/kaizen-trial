package com.kaizen.iiet.trial;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.webkit.WebView;

import androidx.core.app.NotificationManagerCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;

final class NativePushAlerts {
    private static final int PERMISSION_REQUEST = 73;
    private final Activity activity;
    private final Uri origin;
    private final SharedPreferences preferences;
    private JavaScriptReplyProxy permissionReply;
    private String permissionMessageId;

    NativePushAlerts(Activity activity, Uri home) {
        this.activity = activity;
        origin = home.buildUpon().path(null).build();
        preferences = preferences(activity);
    }

    static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("kaizen_notifications", Context.MODE_PRIVATE);
    }

    void attach(WebView page) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(page, "KaizenPush", Collections.singleton(origin.toString()),
                (view, message, sourceOrigin, mainFrame, reply) -> {
                    if (!mainFrame || !origin.equals(sourceOrigin)) return;
                    String raw = message.getData();
                    if (raw == null || raw.length() > 512) return;
                    try {
                        handle(new JSONObject(raw), reply);
                    } catch (JSONException invalid) {
                        // Ignore messages that are not from the KAIZEN bridge client.
                    }
                });
    }

    private void handle(JSONObject request, JavaScriptReplyProxy reply) {
        String id = request.optString("id");
        String action = request.optString("action");
        if (!id.matches("\\d{1,12}")) return;
        if ("disable".equals(action)) {
            String binding = preferences.getString("binding", "");
            preferences.edit().clear().apply();
            activity.getSystemService(NotificationManager.class).cancelAll();
            respond(reply, id, "off", binding, "");
            return;
        }
        if (FirebaseApp.getApps(activity).isEmpty()) {
            respond(reply, id, "unavailable", "", "");
            return;
        }

        String owner = request.optString("owner");
        if (!owner.matches("[a-fA-F0-9]{24}")) {
            respond(reply, id, "error", "", "");
            return;
        }
        String savedOwner = preferences.getString("owner", "");
        if (!savedOwner.isEmpty() && !savedOwner.equals(owner)) {
            preferences.edit().clear().apply();
            activity.getSystemService(NotificationManager.class).cancelAll();
        }
        String binding = preferences.getString("binding", "");

        switch (action) {
            case "status":
                respond(reply, id, allowed() ? (binding.isEmpty() ? "off" : "on") : "blocked", binding, "");
                return;
            case "refresh":
                if (binding.isEmpty() || !allowed()) {
                    respond(reply, id, allowed() ? "off" : "blocked", binding, "");
                } else {
                    replyWithToken(reply, id, binding);
                }
                return;
            case "enable":
                if (Build.VERSION.SDK_INT >= 33 &&
                        activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    if (permissionReply != null) {
                        respond(reply, id, "error", "", "");
                        return;
                    }
                    permissionReply = reply;
                    permissionMessageId = id;
                    activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION_REQUEST);
                } else {
                    replyWithToken(reply, id, binding);
                }
                return;
            case "confirm":
                String requestedBinding = request.optString("binding");
                if (!allowed() || !requestedBinding.matches("[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}")) {
                    respond(reply, id, "error", "", "");
                    return;
                }
                preferences.edit().putString("owner", owner).putString("binding", requestedBinding).apply();
                respond(reply, id, "on", requestedBinding, "");
                return;
            default:
                respond(reply, id, "error", "", "");
        }
    }

    void onPermissionResult(int requestCode) {
        if (requestCode != PERMISSION_REQUEST || permissionReply == null) return;
        JavaScriptReplyProxy reply = permissionReply;
        String id = permissionMessageId;
        permissionReply = null;
        permissionMessageId = null;
        replyWithToken(reply, id, preferences.getString("binding", ""));
    }

    private boolean allowed() {
        return NotificationManagerCompat.from(activity).areNotificationsEnabled() && KaizenMessagingService.channelEnabled(activity);
    }

    private void replyWithToken(JavaScriptReplyProxy reply, String id, String binding) {
        if (!allowed()) {
            respond(reply, id, "blocked", binding, "");
            return;
        }
        KaizenMessagingService.ensureChannel(activity);
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(activity, task -> {
            String token = task.isSuccessful() ? task.getResult() : null;
            respond(reply, id, token == null ? "error" : "ready", binding, token == null ? "" : token);
        });
    }

    private static void respond(JavaScriptReplyProxy reply, String id, String status, String binding, String token) {
        try {
            JSONObject data = new JSONObject();
            data.put("id", id);
            data.put("status", status);
            if (!binding.isEmpty()) data.put("binding", binding);
            if (!token.isEmpty()) data.put("token", token);
            reply.postMessage(data.toString());
        } catch (JSONException | IllegalStateException ignored) {
            // The WebView may have navigated away before the permission or token request finished.
        }
    }
}
