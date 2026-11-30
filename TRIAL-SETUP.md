# KAIZEN college trial

The website and Android app use the same KAIZEN screens and connect to one trial backend. Create a separate trial database, use test inboxes and sample tickets, and keep the college’s existing environment file and database out of the trial. Keep service credentials and the Android signing key outside the source repository and archive.

## Publish the trial website

1. Create a MongoDB Atlas Free cluster and a database user with read and write access to the `kaizen_trial` database. In Atlas, allow the Render service’s outbound IP ranges. Add your computer’s current IP temporarily if you bootstrap the administrator from your computer.
2. Put this source in a private Git repository that Render can access. Deploy it as a new Render Blueprint using `render.yaml`. Supply the new Atlas URI as `MONGO_URI`, with `kaizen_trial` as the database name. Render generates the trial `JWT_SECRET` and supplies the HTTPS website address. Open `/health` on that address and verify it returns `ok`.
3. Configure separate trial credentials in Render. If both ImageKit settings are blank, trial evidence is stored privately in the trial MongoDB database with a 120 MiB attachment limit for the single trial instance. For ImageKit storage, set both `IMAGEKIT_URL_ENDPOINT` and `IMAGEKIT_PRIVATE_KEY`. Brevo needs `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and `BREVO_SENDER_NAME` for invitations and password resets. Web Push needs its own `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Use a `mailto:` contact for the push subject. The `web-push` dependency in `Backend` can generate a fresh key pair with `npx --no-install web-push generate-vapid-keys`.
4. From `Backend` on your computer, configure the trial `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters. Run `npm ci` and `node createAdmin.js` to create the first trial admin. Sign in on the trial website and create test administrator, HOD, and technician accounts through the admin pages.

Render Free can take about a minute to wake after 15 minutes without traffic. Background jobs run when the service is awake. ImageKit keeps uploaded photos outside Render's temporary filesystem. Review the limits for a small trial before sharing it. [Render Free](https://render.com/docs/free) · [MongoDB Atlas pricing](https://www.mongodb.com/pricing) · [ImageKit pricing](https://imagekit.io/plans) · [Brevo free plan](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans)

## Build the installable Android app

1. Open `Android` in Android Studio with SDK 36 and Gradle 8.14.3. Set `KAIZEN_TRIAL_ORIGIN` to the trial site’s actual HTTPS address, with no path, and restart Android Studio from that environment. For a PowerShell debug build from `Android`, run `.\gradlew.bat "-PkaizenTrialOrigin=https://<trial-host>" assembleDebug` using the confirmed address.
2. In Android Studio, choose **Build → Generate Signed App Bundle or APK → APK**. Create a dedicated trial signing key stored outside this source and build the release APK. Run `apksigner verify --print-certs` on the signed APK and set its certificate SHA-256 fingerprint as `KAIZEN_ANDROID_FINGERPRINT` on the trial Render service.
3. Confirm `/.well-known/assetlinks.json` on the trial site names `com.kaizen.iiet.trial` and lists the same certificate fingerprint. This lets supported Android versions open KAIZEN links in the app. Install the signed APK and launch KAIZEN from its icon. Test sign-in, a newly assigned ticket, camera and file uploads, and print-to-PDF with trial accounts. Test Retry with Wi-Fi and mobile data turned off and then back on. [Android App Links](https://developer.android.com/training/app-links)

The Android app opens its own screen using Android System WebView. It has its own sign-in session, so testers upgrading from the earlier browser-based launcher sign in again. Browser Web Push remains available on the website. The Android build receives live updates while open. Background notifications in the installed app require a separate Android push integration and device test.

The Android launcher plays the intro locally while the trial site connects. Web screens and backend fixes reach installed APKs when they load the updated site. Changes to the launcher, app icon, or Android permissions require installing a newer signed APK over the existing one or receiving the update through Google Play. An idle free Render service can still take time to wake before sign-in and tickets are available.

## Test through Google Play

Build a signed Android App Bundle (`.aab`) with Android Studio and upload it to a testing track in the college's authorized Play Console account. Play builds and distributes the APK for each device. Copy the SHA-256 certificate fingerprint under **App signing key certificate** in Play Console to `KAIZEN_PLAY_FINGERPRINT` on the trial service. Verify that the public Android association lists both the direct-install and Play certificates, and test a Play-installed copy before promoting a release. Keep raising the Android version code for each Play upload. [Android app signing](https://developer.android.com/studio/publish/app-signing)

## Move to college hosting

Run the same frontend build and Node.js start commands from `render.yaml` on the college's always-on service. Give it a public HTTPS address, enable WebSockets, and set `FRONTEND_URL` to that exact origin when running outside Render. Use college-controlled MongoDB, photo and email credentials and confirm database backups before using real tickets. Build the APK and bundle for the final college HTTPS address, verify App Links for the signing certificate, and test the installation from mobile data before rolling it out.
