package com.kaizen.iiet.trial;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationManagerCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public final class KaizenMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL = "kaizen_ticket_alerts";
    private static final String TICKET_PATH = "/(?:hod/tickets|admin/complaints|technician/complaint)/[a-fA-F0-9]{24}";

    static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel channel = new NotificationChannel(CHANNEL,
                context.getString(R.string.kaizen_alert_channel), NotificationManager.IMPORTANCE_HIGH);
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    static boolean channelEnabled(Context context) {
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = context.getSystemService(NotificationManager.class).getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private Notification.Builder newAlert() {
        return Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        String binding = message.getData().get("binding");
        String path = message.getData().get("path");
        if (binding == null || !binding.equals(NativePushAlerts.preferences(this).getString("binding", ""))) return;
        if (path == null || !(path.matches(TICKET_PATH) || path.matches("/(?:hod|admin|technician|management|login)"))) return;
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return;

        ensureChannel(this);
        Uri target = Uri.parse(getString(R.string.kaizen_launch_url)).buildUpon().path(path).build();
        Intent open = new Intent(Intent.ACTION_VIEW, target, this, KaizenLauncherActivity.class);
        PendingIntent tap = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE);
        String genericTitle = getString(R.string.kaizen_alert_title);
        String genericBody = getString(R.string.kaizen_alert_body);
        String title = message.getData().get("title");
        String body = message.getData().get("body");
        if (title == null || title.trim().isEmpty() || title.length() > 80 ||
                body == null || body.trim().isEmpty() || body.length() > 160) {
            title = genericTitle;
            body = genericBody;
        }
        Notification publicAlert = newAlert()
                .setSmallIcon(R.drawable.kaizen_alert_icon)
                .setContentTitle(genericTitle)
                .setContentText(genericBody)
                .build();
        Notification.Builder alert = newAlert()
                .setSmallIcon(R.drawable.kaizen_alert_icon)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setPublicVersion(publicAlert)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setAutoCancel(true)
                .setContentIntent(tap)
                .setCategory(Notification.CATEGORY_STATUS);
        if (Build.VERSION.SDK_INT < 26) alert.setDefaults(Notification.DEFAULT_ALL);
        getSystemService(NotificationManager.class).notify(path, 1, alert.build());
    }
}
