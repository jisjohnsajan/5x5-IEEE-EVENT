# IEEE 5×5 — Sleigh The Code

The single Next.js page combines the event schedule, registration, timed activities, a live leaderboard and an organizer console. The Next.js server handles passwords, sessions, permissions and scoring. Supabase hosts PostgreSQL. Google Drive stores uploaded files. Written answers work without Drive.

## 1. Install and choose a database

Use Node.js 24.15+ or 26 with npm. Run `npm ci` in the project root. For a fresh checkout, copy `.env.example` to `.env.local` only if that file does not exist. Keep existing credentials when upgrading.

**Supabase PostgreSQL.** A nonempty `SUPABASE_DB_URL` selects PostgreSQL. If this workspace is already configured, keep its settings and skip provisioning. For a new project follow these steps.

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard). In its SQL Editor, run [the event migration](supabase/migrations/202612190001_event.sql) and then [the server role migration](supabase/migrations/202612190002_server_role.sql) and [class history](supabase/migrations/202612190003_class_history.sql), then [event scheduling](supabase/migrations/202612190004_event_schedule.sql) and [organizer promotions](supabase/migrations/202612190005_promotions.sql), then [owner protection](supabase/migrations/202612190006_owner.sql) once each. The second creates policies that cannot be recreated under the same names. Preserve the internal spelling `sliegh` for the schema and `sliegh_app` for the server login.
2. Set a strong unique password for `sliegh_app` using a privileged PostgreSQL session, for example with the interactive psql command `\password sliegh_app`. Store it in a password manager. Use this restricted role for the app. Its policies allow server access to event rows, so the API must enforce each participant's ownership. Keep the schema private and outside the Data API.
3. In **Connect**, copy the [session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres) connection details. Set `SUPABASE_DB_URL` in the server environment using the actual host, project reference and URL-encoded role password. The session pooler format is `postgresql://sliegh_app.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres`. Use database credentials only on the server. No Supabase browser key or Supabase Auth account is required.
4. Download the [database CA certificate](https://supabase.com/docs/guides/platform/ssl-enforcement) from the project's database settings. Set `SUPABASE_CA` to its complete PEM content with literal `\n` between lines as in the template. Remote connections verify TLS and the server hostname. Never prefix credentials with `NEXT_PUBLIC_`.
5. Check the nine tables in the SQL Editor using `SELECT table_name FROM information_schema.tables WHERE table_schema = 'sliegh' ORDER BY table_name`. Expect activities, admins, attempts, class_history, event_owner, files, runs, sessions and users. After registration, verify your own user exists in `sliegh.users`.

**Local SQLite.** Leave `SUPABASE_DB_URL` empty or unset. The first database request creates the directory and tables at `.data/sliegh-the-code.sqlite` or `DATABASE_PATH`. Use a persistent writable location outside `public/`. Back up the database using SQLite's backup tools or stop the server and back up the entire directory including WAL files. Switching databases does not copy users, roles, scores or submissions. A failed PostgreSQL connection will not automatically switch to SQLite.

Run `npm run dev` and open [the local site](http://127.0.0.1:3000). Select **Login**, then **Register**. Registration requires full name, admission number, email, phone and an 8–256 character password. Class or section is required. VML number is optional. The dashboard opens after registration. Returning participants can use email or admission number, case insensitively, with their password. The server stores salted Argon2id password hashes for new accounts, supports existing scrypt hashes and stores a digest of each seven-day session token. Signing out invalidates the session.

### Grant organizer access

On Vercel, the server uses Supabase transaction pooling (port 6543) for Supabase pooler URLs configured with port 5432. Keep queries stateless and avoid named prepared statements. Each hosted pool uses at most three connections.

After the first organizer signs in, open **All accounts**, find a registered participant by VML or admission number, expand their record and choose **Make admin**. Verify the account holder independently. Enter their admission number and your own organizer password, then choose **Confirm admin access**. The participant must sign in again. All organizers can appoint others, manage activities, grade work and export participant details. Promotions preserve previous attempts but exclude the account from rankings and participant reports. PostgreSQL records the granting organizer and time in `sliegh.admins`. All admins can see and search the full directory, including themselves and the protected owner. Filter by **Admins** or **Participants**. Only the event owner can remove another admin. Choose **Remove admin access**, confirm the target admission number and enter your own password. This signs the target out, restores their participant history and keeps their previous submissions. The owner cannot be removed in the app. The owner record also blocks deletion of the underlying admin row. Database superusers still control the schema.

For the first organizer, register a dedicated organizer account and verify the owner's identity independently. Registration accepts self-reported identifiers. In the Supabase SQL Editor, use the project owner account to grant access. The runtime role `sliegh_app` has read-only access to the admins table. Replace **both** example identifiers with the verified admission number in uppercase and email in lowercase.

```sql
BEGIN;
INSERT INTO sliegh.admins (owner)
SELECT id FROM sliegh.users
WHERE admission = 'ADM001' AND email = 'organizer@example.org'
ON CONFLICT DO NOTHING;
DELETE FROM sliegh.sessions WHERE owner IN (
  SELECT id FROM sliegh.users
  WHERE admission = 'ADM001' AND email = 'organizer@example.org'
);
INSERT INTO sliegh.event_owner (owner)
SELECT id FROM sliegh.users WHERE admission = 'ADM001' AND email = 'organizer@example.org';
SELECT u.admission, u.email FROM sliegh.admins a
JOIN sliegh.users u ON u.id = a.owner
WHERE u.admission = 'ADM001' AND u.email = 'organizer@example.org';
COMMIT;
```

Run this bootstrap only once and confirm exactly one matching account. For local SQLite use `npm run admin -- ADM001 organizer@example.org grant` and designate the owner with the same event_owner INSERT using the local table names without the schema prefix. Sign in again after role changes.


### Participant records and Excel

Open **All accounts** for contact details, marks and dated class changes. Type part of a name, VML number, admission number, class, phone or email to see up to ten suggestions. Check the VML and admission number beside each name. Click a match or use the arrow keys and Enter to open its record. Clear the search to restore the roster. Use **Download Excel report** for all participants, attempts, class history, uploads and activity rules. The report contains personal data. Store it privately and delete it when it is no longer needed. Only approved marks count. Times in Excel use UTC.

### Participant countdown

After a production build, `npm run test:concurrent` starts an isolated test server on port 3199. Three browser sessions start different activities together. The test compares remaining time, points and ranks with the organizer view, public leaderboard and Excel download.

### Event music

Select the speaker button to play the supplied Jingle Bell Jump track. Playback loops at the end of the full track. The button pauses and resumes it. The player preloads track metadata. A spinner means the track is loading. Tap it again to cancel, or use the retry icon after a network failure. With the site running locally, use `npm run test:music` to test playback, looping and pause in a muted browser.

### Deadline checks

Run `npm run build` and then `npm run test:deadlines` to repeat the one-minute browser test. It uses a disposable SQLite database on a loopback server at port 3198. Four overlapping attempts exercise deadline ordering, page refresh, logout and login, a successful submission, a late submission, organizer cutoff and personal timer expiry. The test compares displayed seconds to server time and checks that the stored deadlines never change.

The dashboard shows the shortest remaining submission time. Click or tap the clock to see all outstanding activities by event and day. Fixed cutoffs count down even before an attempt starts. Without a cutoff, the allowed duration is shown until the participant starts. Once started, the earlier of the personal timer and fixed cutoff wins. The floating clock appears outside the dashboard when there is a deadline. Expired and submitted activities leave the list automatically. Times use the server clock and deadlines display in the local time zone.

### Publish and score activities

1. In **Dashboard → Organizer console → New activity**, enter or choose an event name and set an event day, title and instructions. The event name groups activities by label within one competition. All activities still contribute to the overall standings. The day number is a label. Use the opening and submission date pickers to enforce calendar dates and times. Assign to everyone, including future registrations, or to one registered participant. Optional opening and closing times use the organizer's local time zone. Blank times mean open immediately with no global cutoff. Check all values before publishing. Published rules are locked.
2. Supply an exact answer for automatic grading. The server ignores case and surrounding spaces. Leave the answer blank for manual review. Participants must enter a written response. For manual review they may also select a successful upload made during that attempt. Uploading a file alone does not submit the answer.
3. Participants see their assigned activities. **Start activity** reveals the instructions and starts one server-timed attempt. Refreshing, closing the page or repeating Start does not reset the timer. The earlier of the individual deadline and global closing time applies.
4. Select **Submit answer** before the deadline. Wrong, rejected, late and unfinished attempts earn zero. For reviewed submissions, the server uses the original submission time regardless of review delay. Approve or reject pending work in the organizer console. Only approved scores count.
5. The defaults are 20 minutes, 100 base points and a 25-point bonus for finishing within 5 minutes. After 5 minutes the bonus disappears. Points then decrease linearly, rounded up with a minimum of one through the deadline. A correct submission at 12½ minutes earns 50 points. Adjust the limit, bonus window, base and bonus for each activity.
6. Public activity titles and times populate the mission cards and schedule. The leaderboard shows participant names and approved totals, including points from individual assignments. Shorter combined elapsed time breaks ties. If both points and time match to the millisecond, participants share a rank and the next position is skipped (1, 1, 3). A single activity uses its own elapsed time. In Excel, Participants includes overall rank and Attempts includes activity rank. Activities includes the event name, day and UTC schedule. The page polls for changes every 20 seconds when visible. Inform participants about public names before registration.

## 2. Connect the organizer's Google Drive

Only the organizer authorizes Google. Participants use their event accounts.

1. Open [Google Cloud Console](https://console.cloud.google.com/), create or select a project, then enable the [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com).
2. In **Google Auth Platform**, set up Branding with the app name, support email and contact email. Choose Internal for an eligible Workspace organization or External for a personal account. For External testing, add the organizer under Audience → Test users.
3. In Data Access, add the scope `https://www.googleapis.com/auth/drive.file`. It permits the app to work with files it creates or that are explicitly made available to it. See [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth).
4. In Clients, choose Create client → **Desktop app**. Download the JSON outside the repository and keep it private. The helper uses a [desktop OAuth loopback redirect](https://developers.google.com/identity/protocols/oauth2/native-app) with a random port, state and PKCE.
5. On the computer where you will open the consent link, run the following from the project root, substituting your JSON path.

```powershell
npm run drive:setup -- "C:\Users\you\Downloads\client_secret_example.json"
```

6. Open the printed URL on that computer within five minutes. Sign in with the Google account that should own submissions and approve the request. Return to the terminal. The helper creates **IEEE 5x5 - Sleigh The Code submissions** in My Drive, prints the folder link and appends GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN and GOOGLE_FOLDER_ID to .env.local. It refuses to overwrite existing Google settings. Keep the folder private or share it only with authorized reviewers.
7. Restart `npm run dev`. Upload a small test document and verify **Uploaded** in the dashboard and the file in the printed folder. Names look like `ADM01_42_report.pdf`. The middle number is the database submission ID. Slashes in admission numbers become hyphens. Repeated filenames create separate files.
8. Before a live event, check the consent app's publishing status. External apps in Testing can receive [refresh tokens that expire after seven days](https://developers.google.com/identity/protocols/oauth2#expiration). For longer use, configure the appropriate production audience and authorize again. To reconnect while retaining the original folder, back up .env.local securely, remove the four Google entries, run setup with the same client and owner, then restore the original GOOGLE_FOLDER_ID and restart. Verify access with a test upload.

For a remote server, run setup locally and supply the four settings through the server's secret manager. Never add credentials to public/, NEXT_PUBLIC_ variables, source control or shared archives. The Drive account needs sufficient storage.

## 3. Upload flow and operations

- Select one nonempty file up to 5,000,000 bytes with a name up to 200 characters. The server buffers it in memory and sends a [multipart upload](https://developers.google.com/workspace/drive/api/guides/manage-uploads) directly to Google. No local file copy is kept.
- Uploading means the request started. Uploaded means Drive returned a file ID. Failed means the server could not confirm success. Unconfirmed marks a pending record older than two minutes, for example after a server restart. Reopen Dashboard to refresh. Check Drive before retrying a network failure to avoid duplicate entries. History records the submission result and does not track later Drive deletions.
- For production run `npm run build` followed by `npm start`. Both dev and start bind to 127.0.0.1 on port 3000. Deploy the Next.js Node server behind an HTTPS reverse proxy. Set the server secrets on the host and restart after changes. Confirm SUPABASE_DB_URL is set for shared PostgreSQL storage. SQLite requires one server with a persistent disk. Set SECURE_COOKIES=true, pass the original host and scheme, allow multipart requests up to 5,016,384 bytes and allow time for Google to respond. Apply registration and upload rate limits at the proxy and monitor storage. SQLite on ephemeral or independently replicated serverless disks will lose or split account data.
- Registration accepts self-reported identifiers. It does not verify institutional enrollment or email ownership. For a restricted event, add roster verification before opening registration. Treat uploads as untrusted and scan them before opening. Set a retention policy for contact information and submissions.

## 4. Verify without Google credentials

Run `npm run build`, then `npm test`. Tests use a temporary SQLite database and simulated Google responses on an isolated server at port 3197. They check the OAuth callback, folder creation, responsive layout, registration, both login identifiers, logout, cross-account isolation, successful and failed uploads, mission details and FAQ. The suite uses Edge on Windows if available. Otherwise run `npx playwright install chromium` or set CHROMIUM_PATH to a compatible executable. These tests do not establish a live Google connection.

## Project structure

```text
app/
  page.tsx                   Single entry point
  layout.tsx, globals.css    Metadata, fonts, shared styling
  icon.svg                   Site icon
  api/event/route.ts         Public standings, assignments, timed attempts and review
  api/account/route.ts       GET session/history, POST register/login/logout/upload
components/
  Activities.tsx             Participant timers and organizer controls
  Experience.tsx, portal.css Account dialogs, dashboard and section composition
  Header.tsx                 Navigation and music
  Home.tsx, Home.module.css  Hero and globe controls
  GlobeCanvas.tsx, Scene.tsx Three.js rendering
  FallbackSnow.tsx           Lightweight snow effect
  Public.tsx, Public.module.css, MissionArt.tsx, data.ts
                             Event sections, artwork and live standings
lib/
  database.ts                PostgreSQL pool and SQLite adapter
  score.ts                   Scoring rules
  store.ts                   Password and session helpers
  drive.ts                   OAuth token refresh and Drive API upload
public/                      Local graphics
supabase/migrations/         PostgreSQL tables, role and policies
scripts/admin.mjs            Local organizer grant and revocation
scripts/drive.mjs            One-time Google authorization and folder creation
scripts/import-client.mjs    Private loopback form for manual client entry
scripts/start-container.mjs  Container configuration check and server startup
tests/                       activities.mjs, check.mjs, setup.mjs, mock-drive.cjs
.env.example                 Settings template
package.json, package-lock.json
tsconfig.json, next.config.ts, postcss.config.mjs
```

GET /api/account returns null or the current participant with their own files. POST /api/account?action=register|login|logout|upload uses the X-Sleigh-The-Code header set to 1. The browser sends FormData and a same-site HttpOnly session cookie. The server derives the file owner from that session.

## Container deployment

1. If Google blocks the JSON download, run `node scripts/import-client.mjs`. Open its temporary address on the same computer. Enter the Desktop client ID and secret and save locally. Then run `npm run drive:setup -- .data/drive-client.json` for the first connection. Keep both credential files private.
2. Run `docker build -t sleigh-event .`. The build context excludes local settings, databases, and test artifacts.
3. In the host's secret manager set SUPABASE_DB_URL, SUPABASE_CA and all four GOOGLE_ values from the working server. Preserve literal backslash-n line breaks in the CA. Keep SECURE_COOKIES=true. The container requires PostgreSQL and Drive settings at runtime. Route HTTPS traffic to port 3000 or the host's PORT. Apply registration rate limits at the proxy. Uploads are also limited to 20 attempts per account per ten minutes.
4. Before inviting participants, verify the organizer role, schedule, timestamps, points, Drive upload and Excel download through the HTTPS address. Keep the workbook private. Confirm the Google authorization will remain valid through the final deadline.




## Local role walkthrough

After npm run build, run `node tests/demo.mjs` and visit [the demo login](http://localhost:3100/#login). Use DEMOADMIN with DemoAdmin!25 or DEMOSTUDENT with DemoStudent!25. Sign out before switching roles. These public sample credentials work only in the temporary demo database. Each restart creates a new demo. Drive is disabled there. Keep this server on loopback. Use the main app on 127.0.0.1 port 3000 for real registrations and uploads.

The organizer can inspect marks, export Excel, update classes, publish an activity, and approve or reject the pending answer. The participant can start Snowflake sequence and submit 32. The example activities are isolated from the event.

## Load testing

After the production build, run `npm ci --prefix tests/postgres`, then `npm run test:load`. The test uses an isolated PostgreSQL 17 instance and a local Next.js production server. Install Playwright Chromium and set CHROMIUM_PATH if Microsoft Edge is unavailable. The test rotates 100 authenticated API sessions across five simultaneous activities in five rounds and checks 500 attempts, the roster, the public standings, and the exported Excel workbook. It samples the participant UI and organizer UI separately. Results are written to work/load-results.json and work/load-report.xlsx. This measures the local server and database, without internet latency or Drive transfers.

## Vercel

Import this repository as Next.js. Select Node 24.15 or newer and set SUPABASE_DB_URL, SUPABASE_CA, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, GOOGLE_FOLDER_ID and SECURE_COOKIES=true in production. Use the server environment only. On Vercel the file picker and server enforce 4 MB per file to allow for multipart overhead under the default 4.5 MB request limit. Other hosts retain 5 MB. Verify the deployed login and dashboard on HTTPS before announcing the event.
