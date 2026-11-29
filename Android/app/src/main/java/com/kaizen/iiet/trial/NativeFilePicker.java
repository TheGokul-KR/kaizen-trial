package com.kaizen.iiet.trial;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Process;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient.FileChooserParams;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

final class NativeFilePicker {
    private static final int PICK_MEDIA = 401;
    private static final int CAMERA_MEDIA = 402;
    private static final int CAMERA_GRANT = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final long CAPTURE_RETENTION_MS = 24 * 60 * 60 * 1000L;
    private final Activity activity;
    private final String authority;
    private final File captures;
    private ValueCallback<Uri[]> pending;
    private Uri captureUri;
    private File capture;

    NativeFilePicker(Activity activity) {
        this.activity = activity;
        authority = activity.getPackageName() + ".capture";
        captures = new File(activity.getCacheDir(), "camera");
    }

    void removeOldCaptures() {
        File[] files = captures.listFiles();
        if (files == null) return;
        long expired = System.currentTimeMillis() - CAPTURE_RETENTION_MS;
        for (File file : files) {
            if (file.lastModified() < expired) file.delete();
        }
    }

    boolean open(ValueCallback<Uri[]> callback, FileChooserParams params) {
        cancel();
        pending = callback;
        List<String> types = new ArrayList<>();
        for (String accept : params.getAcceptTypes()) {
            for (String type : accept.split(",")) {
                String mime = type.trim();
                if (mime.startsWith("image/") || mime.startsWith("video/")) types.add(mime);
            }
        }
        if (types.isEmpty()) {
            cancel();
            return true;
        }

        boolean photos = types.stream().anyMatch(type -> type.startsWith("image/"));
        boolean videos = types.stream().anyMatch(type -> type.startsWith("video/"));
        if (params.isCaptureEnabled() && photos != videos && startCamera(videos)) return true;
        boolean multiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(photos && videos ? "*/*" : photos ? "image/*" : "video/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]))
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
        try {
            activity.startActivityForResult(picker, PICK_MEDIA);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            cancel();
        }
        return true;
    }

    private boolean startCamera(boolean video) {
        try {
            if (!captures.isDirectory() && !captures.mkdirs()) return false;
            capture = File.createTempFile("capture-", video ? ".mp4" : ".jpg", captures);
            captureUri = FileProvider.getUriForFile(activity, authority, capture);
            Intent camera = new Intent(video ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE)
                    .putExtra(MediaStore.EXTRA_OUTPUT, captureUri)
                    .addFlags(CAMERA_GRANT);
            camera.setClipData(ClipData.newRawUri("KAIZEN camera output", captureUri));
            activity.startActivityForResult(camera, CAMERA_MEDIA);
            return true;
        } catch (ActivityNotFoundException | SecurityException | IOException unavailable) {
            releaseCapture(false);
            return false;
        }
    }

    void onResult(int request, int result, Intent data) {
        if (request != PICK_MEDIA && request != CAMERA_MEDIA) return;
        if (pending == null) return;
        if (result != Activity.RESULT_OK) {
            cancel();
            return;
        }
        List<Uri> selected = new ArrayList<>();
        if (request == CAMERA_MEDIA && capture != null && capture.length() > 0) {
            selected.add(captureUri);
            releaseCapture(true);
        } else {
            releaseCapture(false);
            Uri[] returned = FileChooserParams.parseResult(result, data);
            if (returned != null) {
                for (Uri uri : returned) {
                    if (isGrantedMedia(uri)) selected.add(uri);
                }
            }
        }
        complete(selected.isEmpty() ? null : selected.toArray(new Uri[0]));
    }

    private boolean isGrantedMedia(Uri uri) {
        if (uri == null || !"content".equals(uri.getScheme()) || authority.equals(uri.getAuthority())
                || activity.checkUriPermission(uri, Process.myPid(), Process.myUid(),
                Intent.FLAG_GRANT_READ_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED) return false;
        try {
            String mime = activity.getContentResolver().getType(uri);
            return mime != null && (mime.startsWith("image/") || mime.startsWith("video/"));
        } catch (RuntimeException inaccessible) {
            return false;
        }
    }

    private void releaseCapture(boolean keep) {
        if (captureUri != null) activity.revokeUriPermission(captureUri, CAMERA_GRANT);
        if (!keep && capture != null) capture.delete();
        captureUri = null;
        capture = null;
    }

    void cancel() {
        releaseCapture(false);
        complete(null);
    }

    private void complete(Uri[] result) {
        ValueCallback<Uri[]> callback = pending;
        pending = null;
        if (callback != null) callback.onReceiveValue(result);
    }
}
