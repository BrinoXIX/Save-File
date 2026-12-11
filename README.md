# SaveFile

A personal collection club for games, movies, series, and journals. Includes a member dashboard, email sign-up/sign-in, private account collections, light/dark themes, cinematic banners, and Christmas decorations.

**This is a standalone GitHub-ready edition.** It does not depend on ChatGPT Sites, its sign-in system, or its database. Your existing hosted SaveFile remains separate; migrate games with Export/Import below.

## What you need

- A GitHub account, a Supabase project, a Vercel account, and your RAWG API key.
- No computer installation is needed to deploy using the three dashboards.
- For local development: Node.js 22.12+ and npm.

**Architecture:** React/Vite frontend → Supabase Auth + PostgreSQL + Realtime. RAWG search goes through an authenticated Vercel server function, keeping the RAWG key out of the browser.

## 1. Set up Supabase

1. Create a new project at https://supabase.com/dashboard. Keep the database password somewhere safe; the app does not need it.
2. Open **SQL Editor → New query**. Paste the complete contents of `supabase/schema.sql` and run it **once**. This creates the table, validation rules, owner-only row-level security (RLS), and Realtime publication.
3. Open the project's **Connect** dialog or **Settings → API Keys**. Copy the **Project URL** and **publishable key** (`sb_publishable_...`). A legacy `anon` key also works. These two values are designed for browser use with RLS. Do **not** use a secret or `service_role` key.
4. In **Authentication → Users**, choose **Add user → Create new user**. Create your personal email/password account and enable auto-confirm if offered. Use a strong password.
5. Keep **Allow new users to sign up** and the **Email** provider enabled. The public **Create account** form collects a display name, email, and password. Keep email confirmation enabled and configure custom SMTP for confirmation and password-reset delivery to members outside your Supabase team. The built-in mail service has recipient restrictions and quotas.
6. After deployment in step 3 below, set **Authentication → URL Configuration → Site URL** to your final `https://...vercel.app` URL. Add the exact same origin (with trailing `/`) to allowed Redirect URLs. Add `http://localhost:5173/` only if developing locally. These settings are needed for confirmation and password-reset emails.

Keep RLS enabled. The schema does not allow anonymous reads or writes; signed-in accounts can only read and change their own rows.

## 2. Upload to GitHub yourself

1. Extract `SaveFile-GitHub.zip` on your computer.
2. Create a repository on GitHub, e.g. `savefile`.
3. Choose **Add file → Upload files** and upload the **contents inside the SaveFile folder**, not the ZIP itself. `package.json`, `src`, `api`, and `supabase` must be at the repository root.
4. Include `package-lock.json` and `vercel.json`. Hidden files such as `.gitignore` and `.env.example` may not appear in the file picker; add them separately using GitHub's Create new file if needed. They contain no real credentials.
5. Commit the upload. Do not upload `node_modules`, `dist`, `.env.local`, or real API keys.

## 3. Deploy the FULL app on Vercel

1. At https://vercel.com/new, import your GitHub repository.
2. Framework preset: **Vite**. Root directory: repository root. Build command: `npm run build`. Output: `dist`. Use **Node.js 22.x** or a newer supported version.
3. Before deploying, add these Environment Variables (production, and preview if you want preview builds):

| Name | Value | Visibility |
|---|---|---|
| `VITE_SUPABASE_URL` | Your Supabase Project URL | Browser-safe |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key or legacy anon key | Browser-safe; RLS protects records |
| `RAWG_API_KEY` | Your RAWG API key | Server-only; never add `VITE_` |

4. Deploy. Vercel deploys `api/rawg.mjs` as a server function along with the frontend. You do not need to run your own Node server.
5. Copy the final deployment URL into Supabase URL Configuration as described above.
6. Open the URL and sign in with the account you created in Supabase.

**GitHub stores the code. Vercel runs the app and RAWG server function. Supabase stores your games. GitHub Pages alone cannot run the included server function.**

After changing environment variables, redeploy. After code changes are committed to GitHub, Vercel can deploy them automatically.

## 4. iPhone ↔ laptop sync

Open the **same deployed URL** and sign in with the **same email/password** on both devices.

- Create, edit, rate, change status, or remove a game on either device.
- Changes save to Supabase, then Realtime reloads the other open device's collection.
- If the live connection drops, the app checks every 30 seconds while visible, and refreshes when you return to the tab or reconnect.
- iOS can suspend background tabs/apps. The app refreshes when brought back into the foreground.
- Your library is stored online, not in browser local storage. Theme and demo-visibility preferences are device-local.
- An internet connection is required. This version does not queue offline edits.
- If both devices edit the same game at once, the last successful save wins. An already open detail/editor view remains stable while you read or edit it; close and reopen it to see changes from another device.

On iPhone Safari, open the site, tap **Share → Add to Home Screen**. The app includes standalone display settings and iPhone icons. Sign in again if the installed app has a separate session from Safari.

## 5. Move your existing games

1. In the original SaveFile app, open **Settings → Export** to download `SaveFile-collection.json`.
2. In this new app, sign in, open **Settings → Import backup**, and select that file.
3. Import adds valid new games to your online account and skips matching game IDs or RAWG IDs. It does not overwrite existing games. All imported rows are saved in one transaction; an invalid import reports an error.
4. Check the new collection on both devices before deciding what to do with your old app.

Imports accept a SaveFile JSON array of up to 2,000 games / 10 MB. The package contains no copies of your private game records or credentials.

## Everyday use

- **Add a game:** Search RAWG, select a result, review its artwork/developer/date/genres/synopsis, choose a status and rating, then save. Manual entry also works.
- **Open a saved game:** Read-only details. Tap **Edit game** to change it. Saving returns to details; Cancel discards unsaved edits.
- **Posters:** Paste a public HTTPS image URL. Images are referenced by URL, not uploaded to Supabase Storage. RAWG often provides landscape artwork; replace it with a portrait link if desired.
- **Ratings:** Personal score from 0–10, including decimals; leave blank for unrated.
- **Export:** Download a JSON backup anytime in Settings.
- **Sign out:** Settings → Connected account → Sign out.
- **Forgot password:** Use the link on the sign-in screen. Configure Supabase SMTP for reliable delivery; its default email service has restrictions and quotas. Account sign-in itself works with the dashboard-created confirmed account.

## Local development (optional)

```sh
npm ci
```

Copy `.env.example` to `.env.local`, then insert your own values. For frontend/database development:

```sh
npm run dev
```

Vite serves the UI on its printed localhost URL. Supabase still uses your configured project. **Plain Vite does not serve `/api/rawg`.** To test RAWG locally, use the Vercel CLI from this project, link the Vercel project, pull development variables, and run `vercel dev`, or test the deployed Vercel site. Do not run a separate Vite server at the same time as `vercel dev`.

```sh
npx vercel link
npx vercel env pull .env.local
npx vercel dev
```

Use whichever localhost origin the CLI prints in Supabase Redirect URLs when testing password resets.

```sh
npm test
npm run build
```

Tests include game validation, the authenticated RAWG proxy (mocked upstream), and PostgreSQL ownership/CRUD constraints using PGlite. Real Supabase credentials are not required for these tests.

## Final two-device check

1. Sign in on laptop and iPhone with the same account.
2. On iPhone, add a manual test game. Confirm it appears on laptop without refreshing.
3. On laptop, open it, tap Edit, set a rating and Completed status, save. Close/reopen the detail view on iPhone and confirm both values.
4. Remove the test game; confirm it disappears on the other device.
5. Search for a real game via RAWG and add it. Confirm artwork and metadata are populated.
6. Reload both devices; confirm your library persists.

This bundle is built and locally checked, but live Supabase login, live cross-device delivery, and real RAWG responses require your configured accounts and keys. No cloud accounts or database have been created for you.

## Troubleshooting

| Issue | Check |
|---|---|
| “One last step” setup screen | Set both `VITE_SUPABASE_*` variables and redeploy. |
| Login fails | Use the dashboard-created confirmed email/password account; check project URL/key. |
| Database/table or permission error | Run `supabase/schema.sql` in the same project used by the environment variables. Keep its RLS policies. |
| Games differ between devices | Same deployment URL, Supabase project, and login email; ensure both devices are online. |
| Updates only appear after 30 seconds | Confirm `savefile_games` is enabled in the `supabase_realtime` publication and Realtime is reachable. The schema enables it automatically. |
| RAWG search returns 404 or HTML locally | Use `vercel dev` or the deployed site, not plain Vite for that function. |
| RAWG reports missing/rejected key | Set or correct server-only `RAWG_API_KEY` in Vercel and redeploy. |
| Password reset email missing | Check SMTP, spam, Supabase delivery limits, Site URL and Redirect URLs. |
| Poster does not display | Use a direct public image URL that permits loading from other sites. |

## Files

- `src/Library.tsx`: collection UI, read-only details, editor, backup import/export and live refresh.
- `src/main.tsx`: sign-in, password-reset and session gate.
- `src/data.ts`: database queries and authenticated RAWG requests.
- `api/rawg.mjs`: server-only RAWG proxy.
- `supabase/schema.sql`: database, validation, RLS and Realtime setup.
- `tests/`: repeatable local checks.
- `public/`: app icons and web app manifest.

## Official references and attribution

- Supabase React setup: https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
- Password auth: https://supabase.com/docs/guides/auth/passwords
- RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Realtime: https://supabase.com/docs/guides/realtime/postgres-changes
- Vite on Vercel: https://vercel.com/docs/frameworks/frontend/vite
- Vercel Node functions: https://vercel.com/docs/functions/runtimes/node-js
- RAWG: https://rawg.io/apidocs

The UI credits and links to RAWG wherever game discovery data is shown. Sample cover images are externally hosted Steam artwork. Game titles and artwork belong to their respective rights holders. Sample entries are clearly marked Preview and are not automatically saved to your account.

## Read-only collection sharing

Apply `supabase/sharing.sql` once to an existing database (already applied to the hosted Save-File project). Use the header Share icon to create and copy an unlisted collection link. Visitors need no account or keys. They can filter, search and read game details; updates are fetched every 30 seconds. Turning sharing off invalidates the link; enabling it again creates a new token. Anyone receiving or forwarding a valid link can view the shared collection.

The capability RPC intentionally uses SECURITY DEFINER with an empty search path to return only allowlisted game fields and the featured logo for one enabled random token. Both source tables remain inaccessible to anonymous users. Supabase's anonymous/authenticated security-definer advisories are expected for this deliberate public read endpoint; tests cover missing/wrong tokens, owner isolation, write denial and revocation. No email, other auth metadata or previous video URLs are returned.

Banner settings now accept a featured game and logo only. Existing logos are preserved; video/GIF URLs are ignored and no video requests are made.

## Library design and personal reviews

The library uses a sidebar-free top navigation, a personal dashboard, cinematic game banners, responsive shelves, and tangerine/sage accents in ink and ivory themes. Featured game logos remain customizable; video backgrounds are not supported.

Saved game details stay read-only. Expand **About the game** with its arrow to read the synopsis. **My review** appears below it; choose **Write a review** or **Edit review** to open the editor, then save. Reviews support plain text and line breaks up to 10,000 characters, sync with the game, and are included in backups and enabled shared collections.

For a new database, apply `supabase/schema.sql`, then `supabase/sharing.sql`, then `supabase/reviews.sql`. For an existing installation with sharing, apply only `supabase/reviews.sql` once. The review migration is already applied to the hosted Save-File project. Existing games without reviews remain valid.

Tests cover review validation, backup roundtrips, database constraints, and public review reads without permitting anonymous writes.

## Blogs & stories

Apply `supabase/blogs.sql` after `sharing.sql` (already applied on the hosted project). Open **Journal** in the top navigation or your dashboard. **Write a post** accepts a title, an optional direct HTTPS cover image URL, and plain-text content with preserved line breaks. Images are linked, not uploaded. Saved posts open read-only with Edit and Delete controls for the owner. Delete asks for confirmation.

Posts start as private drafts. Tick **Publish to my shared collection** to include a post in your existing enabled share link. Visitors need no login or RAWG key and cannot edit. Unpublish a post or disable collection sharing to remove public access on the next refresh. The public RPC returns only published content for a valid token; table access remains owner-only under RLS. The security-definer advisory is intentional for this capability endpoint, with grants restricted and an empty search path. Tests cover isolation, private drafts, validation, published reads and token revocation.

Posts sync on tab focus, reconnect, visibility changes, and every 30 seconds while visible. They are stored separately from games; the current game Export/Import does not include blog posts. Unsaved writing is not an offline draft; save before refreshing or leaving.

### Journal photo imports

Journal replaces the Blogs & stories label and adds story search, private/published filters, and a featured story layout. Choose **Import a photo** in the post editor, pick JPG/PNG/WebP (up to 20 MB / 50 MP), choose landscape, square, portrait or original proportions, adjust zoom and horizontal/vertical position, then choose an output width and **Use photo**. Save the post to sync it. Original photos are unchanged; HEIC must be exported as JPG first. Cropping currently applies to imported journal covers, not external image links or game posters.

Apply `supabase/blog_images.sql` after `blogs.sql`. Imported covers are optimized JPEGs capped at 700,000 encoded characters and stored with the post, inheriting its draft privacy and published sharing. Smaller sources are not upscaled. This avoids public upload URLs for private drafts; it is intended for a personal journal, not a large photo archive. HTTPS image links remain supported. Game backup exports still exclude journal posts.

## ScreenFile — movies and series inside SaveFile

Choose **ScreenFile** in the SaveFile header, or open `/#screenfile`. Return using **SaveFile**. It uses the same Supabase session, with its own `screenfile_titles` table and owner-only RLS. The production migration was applied separately; for a new installation, run `supabase/screenfile.sql` after the main schema.

Set **TMDB_API_KEY** in the SaveFile Vercel project's server environment and redeploy. Alternatively set **TMDB_READ_ACCESS_TOKEN** (preferred if using a TMDB read token). Do not prefix either with `VITE_`, commit them, or put them in client code. `/api/tmdb` verifies the Supabase user before calling TMDB. Manual entry works without a TMDB key.

Features: movie/series search and metadata import; separate watchlist, watching, completed and on-hold filters; personal ratings/reviews; season/episode progress; editable poster, backdrop and logo links; read-only saved details with explicit editing; Christmas decorations and optional animations; light/dark modes. The featured title is the most recently updated currently-watching title, otherwise the most recently updated title. Collections refresh every 15 seconds and on focus/online/visibility return. ScreenFile is currently private and is not included in the SaveFile public share link or game backup export.

Validation: `npm test` covers owner isolation, duplicate TMDB IDs scoped by movie/TV, constraints, API authentication, TMDB filtering and server-only credentials. `npm run build` checks TypeScript and the production bundle.

## Owner-authored Updates feed

At the bottom of SaveFile, below the Journal, use **Write an update** to create a feature announcement, improvement, bug fix, or general announcement. Add an app label, optional version, and optional ScreenFile/SaveFile button. Saved drafts remain private; checking **Publish this update** includes it in the existing enabled collection share link. The owner can edit, unpublish, and delete entries. Updates refresh every 15 seconds and on return to the page; the animated connection indicator reflects successful refreshes, not server health monitoring.

For new installations run `supabase/updates.sql` after `supabase/sharing.sql`. Ownership RLS protects the table. The intentionally public `savefile_shared_updates` RPC accepts only an enabled share token and returns published entries without owner IDs. Disabling the share link revokes reads. Tests cover owner isolation, validation, draft privacy, publication and revocation. Updates are separate from game backup exports.


## Collection Club member edition

- `#dashboard` (also the default signed-in route) shows the member name, exact owner-filtered collection counts, and recent saved games. Games, ScreenFile, Journal, and Updates remain accessible without sidebars.
- Sign-up uses Supabase Auth `signUp`, not an administrative API. Display names are presentation-only metadata; they never grant permissions. Email confirmation remains enabled. A no-session signup displays confirmation instructions.
- New members start with empty personal collections. Existing games, screen titles, posts, updates, custom banners, and share links are retained. No data migration or copying between members occurs.
- Dashboard queries explicitly filter by the signed-in user ID; database RLS independently enforces ownership. Sign-in persists across refreshes with the existing Supabase session client.
- Verification: production build and 12 database/transport tests pass; desktop/mobile, light/dark, navigation, and simulated signup-confirmation flow checked. Real email delivery requires the project's SMTP provider and was not exercised by the UI fixture.
