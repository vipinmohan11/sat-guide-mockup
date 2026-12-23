# SAT Mode

A ten-week SAT study plan with optional practice, a 3D robotics lab and a family progress view.

**Open it: https://sat-mode.pages.dev/**

## What's in it

- **Today** shows the date, next study session and missed work. A normal session takes about 40 minutes. If you only have 10, there's a short version.
- **Plan** shows every week. Some Saturdays are a full practice test. Sundays are for reviewing mistakes.
- **Robots** has three 3D experiments (arm calibration, rover travel and battery budgeting), side quests, things to build and teams to join. Save universities in Unis and tick off ideas for grades 10–12 in Roadmap. These choices stay on your device and travel with your backup.
- **Practice** includes Study library, Bluebook, My Practice, vocabulary, the question bank and lessons. Study tips are at the top. On sat-mode.pages.dev, sign in with Google or confirm your email before using SAT Mode.
- **You** has stickers, themes and For Mom. Study settings and progress are stored per account in the current browser. On a browser with earlier SAT Mode progress, use **Use my existing study progress** once to bring it into your account. Mom can still use the separate read-only pairing dashboard.

The private R2 worksheet service is in `backend/library/`. Only authenticated requests reach R2. Downloads are limited to 30 per account per UTC day and 1,500 across the app per UTC day. The local preview can still use SAT_help on disk.
The locally bundled Firebase Auth SDK (v11.10.0) is licensed under Apache 2.0. Its license and bundled dependency notices are included alongside the bundle.

The Cloudflare Pages deployment includes `pages/_worker.js` as `_worker.js`. It injects the public client configuration from the Pages binding `FIREBASE_WEB_CONFIG` and proxies Firebase Auth helper requests. Enable `FIREBASE_SAME_ORIGIN=true` only after adding `https://sat-mode.pages.dev/__/auth/handler` to the Google OAuth web client's authorized redirect URIs.

## Family progress
Mom opens [SAT Mode for Mom](https://sat-mode.pages.dev/?mom) on her phone and requests a pairing code. On the student’s phone, go to **You → For Mom** and approve sharing with that code. Keep using the same browser on each phone. Progress refreshes while the dashboard is open. The app does not send notifications or messages.

The hosted app uses a Cloudflare Worker and D1. Sharing is optional. Only the plan, selected SAT date, current plan day and completion flags are sent. The service stores a single current snapshot per active pairing, with separate read and update credentials. Disconnect removes the active record. Inactive records expire after 180 days. A daily cleanup removes expired records. Worksheet files, practice scores and backups stay off the service.

The Worker source and schema are in `backend/`. Deploy independently from GitHub Pages with Wrangler. For a separate instance, use your own database binding and origin and update the endpoint in `family.js`. Never commit credentials or local database files.

## Local family preview

Run `python server.py --preview --library "D:/claude/My_Apps/SAT_help"` with Python 3.12. Open http://127.0.0.1:8756/preview in a desktop browser. The demo uses an isolated sample week. The local server only exposes the catalogued practice PDFs on loopback. Keep the preview on your own computer.

1. On Mom's screen, choose **Get pairing code**.
2. On the student screen, go to **You → For Mom**. Enter the ten-digit code and choose **Start sharing**. Codes expire in ten minutes or on use.
3. Finish a session. The parent's view refreshes while open. Either side can disconnect online. Disconnect before clearing browser data or switching users.

Only the selected SAT date, current plan day, topic codes and completion flags are shared. The dashboard groups sessions by scheduled day. It excludes unscheduled activities, external scores and time spent in other apps. Changes made offline sync when the student's app is back online. Device tokens are stored outside study backups. The service stores token hashes and the latest snapshot in SQLite under the server user's .sat-guide directory. Inactive links expire after 180 days. Expired records are removed on the next service request.

For an alternative self-hosted setup, serve the app and /family/ together behind HTTPS with persistent private storage. Run the loopback service with --origin followed by the HTTPS origin, without --preview or --library. Preserve the Host and Origin headers, limit requests at the proxy and do not cache /family/ responses. Use the same browser on each device between visits.

## Put it on your iPhone

1. Open the link in Safari.
2. Tap Share, then "Add to Home Screen".
3. Open it with the red robot icon.

It opens without internet after the first time. The practice questions do need internet.

## Good to know

- Your scores stay on your phone. You don't need an account for this app, and it has no ads.
- New phone? Go to You, then Settings, and save a backup.
- The questions are in the College Board's free [question bank](https://satsuite.collegeboard.org/practice/student-question-bank). You sign in there with a free College Board account, and the app tells you which ones to pick.
- Taking the SAT on May 1 or June 5 instead of March 6? Change the date in Settings and the plan moves with it.

## Want to see how it's made?

Open `index.html` for the study plan and lab controls. Drag horizontally on each 3D scene to inspect the hardware. Tap the equation below the sliders to see how it works. The models are simplified for learning. If WebGL 2 is unavailable, the calculations still work alongside a reference image.

`robot-studio.js` builds the models locally. `studio.min.js` bundles Three.js r172 and its RoomEnvironment and RoundedBoxGeometry modules under the MIT license in THREE-LICENSE.txt. The app caches these files and the three reference views for offline use.

SAT is a trademark of the College Board, which didn't make this app and isn't connected to it.
