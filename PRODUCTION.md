# KAIZEN production hosting

The college can host the website and API together as one Node.js 24 service behind a public HTTPS domain. The same URL supports the browser and an Android build made for that origin. Keep the existing trial service and test accounts separate from the college environment.

## Services

| Service | Production requirement |
| --- | --- |
| Website and API | An always-on Node service with automatic restarts, HTTPS, health monitoring and WebSocket support. Use the college cloud or a paid web service if the college chooses managed hosting. |
| Tickets and accounts | A college-owned MongoDB deployment with scheduled backups and a tested restore. Use a database user scoped to the KAIZEN database. |
| Ticket and repair photos | A college-owned ImageKit account with private uploads, sufficient storage and a backup or export arrangement for original files. KAIZEN generates short-lived links for authorized ticket viewers. |
| Invitations and password reset | A college-owned Brevo account and an authenticated sending domain. Check invite and reset delivery to a college test inbox before launch. |
| Alerts | A production Web Push key pair for browsers. Android background alerts use Firebase Cloud Messaging and require a configured Android release. |

## Create the service

1. In the college hosting environment, build the checked-out repository from its root.

   ~~~sh
   npm --prefix Backend ci --omit=dev
   npm --prefix Frontend/hostel-frontend ci --include=dev
   npm --prefix Frontend/hostel-frontend run build
   ~~~

2. Set these variables in the hosting service's environment. Keep private values in the service's secret store.

   | Key | Value |
   | --- | --- |
   | `KAIZEN_PRODUCTION_WEB` | `1` |
   | `NODE_ENV` | `production` |
   | `PORT` | Use the port assigned by the hosting platform. |
   | `FRONTEND_URL` | Public HTTPS origin without a trailing slash, such as `https://maintenance.example.edu`. |
   | `MONGO_URI` | Production database URI including the database name. |
   | `JWT_SECRET` | A newly generated, high-entropy secret dedicated to this deployment. |
   | `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT` | Credentials and URL endpoint for the college media library. |
   | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | Transactional email key and verified sender. `BREVO_SENDER_NAME` is optional. |
   | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Production Web Push key pair and a contact such as `mailto:it@example.edu`. |

   The production frontend calls `/api` on its own origin. Leave the trial mode disabled on this deployment. Keep `ADMIN_EMAIL` and `ADMIN_PASSWORD` out of the running service. A fresh installation can use them once with `node createAdmin.js` from the Backend folder to create its initial admin.

3. Start the service with `npm --prefix Backend start`. Probe `/health` and confirm the public website opens over HTTPS from mobile data and campus Wi-Fi. Send a test admin invitation, activate it, sign in, upload and reopen a ticket photo, and check a browser alert.

## Bring over existing college data

1. Back up the old database and attachments. Restore to a separate database for rehearsal.
2. Check that existing accounts can sign in and access their own information. Review current admin permissions and confirm the old image URLs match the media endpoint or have been migrated. Files stored in the old server's uploads directory need their own backup and restore.
3. Rehearse with the college test inboxes and verify the full report, verify, assign, repair and close workflow.
4. Schedule the cutover with college IT. Stop the old service from writing to the live database before enabling production writes and reminders on the new service. Keep the previous deployment and backups available for recovery.
5. Build and sign the college Android release for the approved HTTPS domain. The installed trial APK targets the trial domain.

## Monthly reports and backups

- Admins with ticket viewing and oversight report access can open **Monthly report available** on the Admin dashboard. KAIZEN offers completed calendar months in India Standard Time and builds each PDF when requested. Reports include the recorded timeline through month end and identify fields that show current information. Save the PDF through the device’s print dialog.
- Keep a separate, scheduled database backup and an export of the original attachments in college-controlled encrypted storage. Check both with a restore or retrieval test. The report does not contain the original media or replace these backups.
- Reporting is read-only. Keep pending, in-progress, and reopened complaints with their attachments. Before introducing video deletion, have the college confirm a retention period measured from final closure and how to preserve evidence for cases under review.

## Enable Android background alerts

1. In a college-controlled Firebase project, register the Android app with the package name `com.kaizen.iiet`. Download its `google-services.json` to `Android/app/google-services.json`. Use `com.kaizen.iiet.trial` with separate Firebase and backend settings for trial delivery.
2. In Google Cloud, enable the Firebase Cloud Messaging API and give a dedicated sending service account the `cloudmessaging.messages.create` permission for the project. Store its credentials as a backend secret file, set `GOOGLE_APPLICATION_CREDENTIALS` to that file’s path, and set `KAIZEN_FCM_PROJECT_ID` to the Firebase project ID. Keep the service account key out of the Android build and source repository.
3. Build and sign the Android release with the same package and signing key as the previous version. From `Android`, run `gradlew.bat -PkaizenProductionOrigin=https://iiet-maintenancesystem.pages.dev assembleRelease bundleRelease` on Windows. Install the signed update and turn on alerts in **Settings → Notifications**.
4. With the receiving device signed in, close or minimize KAIZEN and trigger a ticket event for that account. Confirm the alert opens the ticket and that signing out stops further delivery. Android force stop prevents Firebase delivery until the app is opened again. [Firebase Android setup](https://firebase.google.com/docs/android/setup)
