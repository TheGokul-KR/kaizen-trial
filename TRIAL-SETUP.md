# KAIZEN college trial

The website and Android app use the same KAIZEN screens and connect to one trial backend. Create a separate trial database, use test inboxes and sample tickets, and keep the college’s existing environment file and database out of the trial. Keep service credentials and the Android signing key outside the source repository and archive.

## Publish the trial website

1. Create a MongoDB Atlas Free cluster and a database user with read and write access to the `kaizen_trial` database. In Atlas, allow the Render service’s outbound IP ranges. Add your computer’s current IP temporarily if you bootstrap the administrator from your computer.
2. Put this source in a private Git repository that Render can access. Deploy it as a new Render Blueprint using `render.yaml`. Supply the new Atlas URI as `MONGO_URI`, with `kaizen_trial` as the database name. Render generates the trial `JWT_SECRET` and supplies the HTTPS website address. Open `/health` on that address and verify it returns `ok`.
3. Configure separate trial credentials in Render. ImageKit needs `IMAGEKIT_URL_ENDPOINT` and `IMAGEKIT_PRIVATE_KEY` for evidence uploads. Brevo needs `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and `BREVO_SENDER_NAME` for invitations and password resets. Web Push needs its own `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Use a `mailto:` contact for the push subject. The `web-push` dependency in `Backend` can generate a fresh key pair with `npx --no-install web-push generate-vapid-keys`.
4. From `Backend` on your computer, configure the trial `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters. Run `npm ci` and `node createAdmin.js` to create the first trial admin. Sign in on the trial website and create test administrator, HOD, and technician accounts through the admin pages.

Render Free can take about a minute to wake after 15 minutes without traffic. Background jobs run when the service is awake. ImageKit keeps uploaded photos outside Render's temporary filesystem. Review the limits for a small trial before sharing it. [Render Free](https://render.com/docs/free) · [MongoDB Atlas pricing](https://www.mongodb.com/pricing) · [ImageKit pricing](https://imagekit.io/plans) · [Brevo free plan](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans)

## Build the installable Android app

1. Open `Android` in Android Studio with SDK 36 and Gradle 8.14.3. Set `KAIZEN_TRIAL_ORIGIN` to the trial site’s actual HTTPS address, with no path, and restart Android Studio from that environment. For a PowerShell debug build from `Android`, run `.\gradlew.bat "-PkaizenTrialOrigin=https://<trial-host>" assembleDebug` using the confirmed address.
2. In Android Studio, choose **Build → Generate Signed App Bundle or APK → APK**. Create a dedicated trial signing key stored outside this source and build the release APK. Run `apksigner verify --print-certs` on the signed APK and set its certificate SHA-256 fingerprint as `KAIZEN_ANDROID_FINGERPRINT` on the trial Render service.
3. Confirm `/.well-known/assetlinks.json` on the trial site names `com.kaizen.iiet.trial` and lists the same certificate fingerprint. Install the signed APK and launch KAIZEN from its icon on an Android device with Chrome. Verify that it opens full-screen, then exercise sign-in, a newly assigned ticket, evidence upload, and push notifications with trial accounts. [Trusted Web Activity setup](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start)

## Test through Google Play

Build a signed Android App Bundle (`.aab`) with Android Studio and upload it to a testing track in the college's authorized Play Console account. Play builds and distributes the APK for each device. Copy the SHA-256 certificate fingerprint under **App signing key certificate** in Play Console to `KAIZEN_PLAY_FINGERPRINT` on the trial service. Verify that the public Android association lists both the direct-install and Play certificates, and test a Play-installed copy before promoting a release. Keep raising the Android version code for each Play upload. [Android app signing](https://developer.android.com/studio/publish/app-signing)
