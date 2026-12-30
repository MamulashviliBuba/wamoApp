# Wamo / წამო — project handover
Updated 2026-12-29. Read this first, then inspect only files relevant to the current request. The user's latest instructions take priority.

## Working locally
- Windows repo C:\Users\Korisnik\Desktop\Wamo\wamoApplication (MamulashviliBuba/wamoApp, main). Confirm the working directory. Other VS Code projects are unrelated.
- Reuse http://127.0.0.1:4178/?pricePreview=1 and /manage. If offline, run npm.cmd run dev from the repo. This starts the local PostgreSQL setup and Node/Fastify server with backend watching. Never serve the repo root statically. /demo/ is the older prototype.
- There are extensive uncommitted changes. Check git status and relevant diffs before editing. Preserve local work and data. No broad rollbacks, cleanup, seeding, commits, pushes or deployments unless requested. Cleanup of unused assets and code is postponed until explicitly requested.
- Production uses Render and Neon PostgreSQL. Keep .wamo-local, keys, credentials and account data private. Use local admin preview for premium screens where possible. Never assume temporary membership is still active.

## Where to edit
- Live UI in backend/public. Start with live.js for hash routes, rendering and actions, theme.css and live.css for styling. Check directory.html for shared assets. Admin uses manage.html and manage.js.
- stories.js handles social posts, accounts.js profiles, day.js and plans.js planning. Server modules live in backend, including api.cjs, ideas.cjs, photos.cjs, random-date.cjs, stories.cjs and billing.cjs. SQL changes go in backend/migrations. See backend/README.md and backend/BILLING.md when relevant.
- Small visual requests should get focused edits and a targeted mobile check around 375px. Use node --check for touched JS and relevant node --test backend/<feature>.test.cjs for behavior changes. Run broader checks for shared logic or milestones. Keep updates brief and avoid reloading the whole project or history.

## Design and navigation
- Work page by page. Preserve the core structure and existing behavior. Use Georgian copy by default, keep localization and light/dark themes. Target mobile iOS and Android. Reuse existing controls, rounded corners, subtle gradients, rose accents and gold price shimmer. Avoid heavy shadows.
- WamoPlaceControl loads /assets/fonts/georgianMain.ttf with adjusted metrics. Check optical centering of Georgian glyphs, numbers and icons. Keep tags on one row where possible. Reuse Locations filters, custom selects and spacing. See DESIGN_SYSTEM.md for additional context.
- Switching main tabs should return to their root views. The left drawer blocks the rest of the app and hides bottom navigation.

## Latest checkpoint
- #feed is the curated Date Ideas library. #date/e2d8c368-23cd-4041-bd3a-01c5fff6d8d6 is the approved regular reference. #incognito/03a9e7b4-7128-49c8-be10-d2a9a5586b71 is the secret example. IDs are local examples only.
- Both share the date header, plannedIntro and plannedFooter in live.js. Keep back/title/share above the photo, expand and heart on it, gold estimated cost for two, metadata, description and calendar action. Footer shows რა წაიღოთ, საუკეთესო დრო and მსგავსი იდეები. Incognito suggestions use city and mood. Admin tips are visible before reveal, so keep them spoiler-free.
- Only admins author curated ideas. Members and active trials can browse. Keep unrevealed destinations private on the server. First reveal needs location anywhere, subsequent reveals require arrival at the preceding venue. Preserve confirmed emergency reveal. Incognito uses an illustrative cover before reveal.

## Product decisions and future work
- Georgia first. Businesses stay free. Membership is per person. Planned promotional totals for 1/3/5/6/12 months are 10/27/40/48/84 GEL with a seven-day trial. Verify billing readiness before claiming live charges. Recurring payments require explicit consent. Venue payments go directly to venues. Business app comes later.
- Randomizer should filter before choosing. Respect city, mood, environment and total estimated cost for two across stops. Open-now applies to immediate plans. Later plans may include currently closed venues. Durations are approximate. No meal-time restrictions. Keep categories extensible.
- Profile is planned last. Revisit favorites-based suggestions and partner preferences then. Expand categories after core pages. Verify example coordinates, hours, prices and offers before launch. These are product decisions and reminders, not a claim that every feature is complete.
