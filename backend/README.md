# Wamo venue directory

The root Wamo UI uses published venues, approved offers and editorial date ideas. The compact directory moved to /directory. The original offline prototype is available locally only. Run node backend/live.test.cjs for an end-to-end rollback test with installed Chrome.

In /manage, choose Add date idea. Choose a venue, describe the plan, set its duration, optional estimated total for two and an illustrative cover. Save as a draft before publishing. Editing the same idea keeps its ID. A hidden venue also hides its published ideas until the venue returns. Use the Publish checkbox to withdraw an idea independently. Favorites and calendar entries remain device-local in wamoLive1. No social accounts or reservations are created.
Account profile setup requires a gender choice. It can be changed in profile editing and is not shown on public profile links.

The Places filter lists the main categories in `categories.json`; a venue may also have one subcategory, shown on its detail page. The place editor requires a main category and offers its matching subcategories. Existing category text is preserved; clear legacy matches are classified automatically, while other existing venues remain visible but need classification in the editor to appear under a main-category filter. A subcategory can be left unspecified when none applies.

The Places mood filter uses the ten moods and example activities in `moods.json`. Clear subcategory matches are included automatically; use the place editor to select additional applicable moods, especially for combined subcategories or specific activities that cannot be distinguished from category alone. Multiple moods may be selected. Existing venues without a clear match or an explicit tag remain unclassified for that mood.
The Places city filter shows the configured twelve cities even when a city has no listings; selecting a city matches the venue's stored city.
Places can be sorted by popularity (a verified, comparable save count), date added, rating out of five, displayed GEL price for two, or distance. Price sorting uses the lowest active offer price for two when available, otherwise the venue's estimated price for two. In the place editor, enter only verified public sorting data, using the same source for comparable save counts and ratings; leave unknown values blank. Existing listings have no recorded creation time and are not assigned a fabricated one. Listings without the selected value appear last, and options with no usable venue data are disabled. Sorting applies to the first 500 places loaded by the directory. Distance uses public venue coordinates and a one-time browser location request only when Nearest is selected; the user's location stays in browser memory and is not sent to Wamo or saved. Distances are straight-line estimates.

An authorized offer may include both an original and discounted price for two, verified with its terms. The discounted amount must match the offer percentage after rounding to tetri. The card displays the lowest-priced active offer's price pair and its matching discount; it never calculates a sale price from a general estimate or an unrelated offer. Without a verified pair, the card shows the estimated venue price if known, otherwise an unavailable message. Offer terms remain on the place detail page.

For a visual preview, open `/?pricePreview=1#places`: cards without a price or active offer show an example price pair and discount, with a notice above the results. The example is not stored, used for sorting, or shown without the preview parameter.
 The public directory and its editor use the API. The existing prototype still uses sample data in browser storage, including its offers, accounts and redemptions. Never mix those with confirmed offers.

## Local development

Use Node 24, npm ci and PostgreSQL 19. Windows defaults to C:/Program Files/PostgreSQL/19/bin. Set WAMO_PG_BIN if the tools are elsewhere. Run as an ordinary user.

- npm start initializes the private loopback cluster on port 55438 if needed, applies SQL migrations, and starts http://127.0.0.1:4178/.
- npm run db:seed adds three sourced, independent listings on request. Run once. It does not grant partnerships or offers.
- http://127.0.0.1:4178/manage requires the key in .wamo-local/admin-key.txt. Keep it private. Lock the screen after use.
- http://127.0.0.1:4178/demo/#places opens the prototype with a directory link.
- npm run test:backend runs database integration checks inside a rolled-back transaction.
- Stop the API with Ctrl+C in its terminal. npm run db:stop stops only the Wamo cluster.
- Do not delete or commit .wamo-local. Keep separate protected backups of the database. Git contains code and migrations, not venue edits or secrets.
- Never run a generic static file server from this project root. It could expose the credentials in .wamo-local. Use npm start.

## Operating rules

Use first-party public factual sources. Do not import personal contact lists, venue photographs or logos without appropriate permissions. Record the date checked. A sales refusal is distinct from a removal request. Mark the latter Removed to hide a venue. Keep a private reference to the recorded agreement for partners. Only add an offer with separate evidence for its exact terms, discount and dates. These references document your manual checks and do not authenticate the venue. Withdraw an offer if consent changes. Changing the agreement, hiding the venue or ending the partnership deactivates existing offers. Dates use Asia/Tbilisi, including the last day. Do not store confidential contract content in the reference fields.

## Optional cloud pilot

Do not deploy until ready to expose published entries to the internet. GitHub repository visibility does not determine service visibility. The cloud service excludes the demo. It does not synchronize with the local database.

1. Create an isolated free Neon project for Wamo. Use a dedicated empty database and a direct TLS connection, not a pooled endpoint. Use a role allowed to create schemas and the wamo_app role. Do not reuse the database for other applications.
2. Connect only the Wamo repository to Render. Create a Blueprint using render.yaml. Confirm the web service is Free and the region suits the database. Store the direct Neon URL in DATABASE_URL in the provider dashboard. Never paste credentials into source, GitHub, screenshots or chat.
3. Render generates ADMIN_KEY. Store it in a password manager. The cloud key is different from the local key. Startup applies migrations and switches application sessions to wamo_app. Use a separate migration job and restricted database credentials for production.
4. The directory starts empty. Review and enter records through /manage or set WAMO_SEED=yes temporarily to load the three initial public entries after checking their sources. Revert to no after seeding. Transfer additional reviewed local records separately.
5. Check /health, /api/venues and /manage over HTTPS. Confirm private details stay private. The public query accepts q, city and offers=1, with a 500-row maximum. Never place admin keys in URLs. Automatic redeployment is off.
6. Free instances may sleep and usage limits can interrupt service. Monitor database size, compute hours, network traffic, connections, errors, response times and backup recovery. Upgrade based on those measurements. Add pagination, rate limiting, per-person authentication, roles, audit logging, backup and restore tests before a wider release. The bearer key is for a single trusted operator during development.

## API

- GET /api/venues and GET /api/venues/:id return published directory entries only.
- With Authorization Bearer key, GET and POST /api/admin/venues, PUT /api/admin/venues/:id, POST /api/admin/venues/:id/offers and DELETE /api/admin/offers/:id manage the catalog. DELETE withdraws the offer and retains the record.
- The SQL view excludes internal outreach, agreement and approval fields. Only valid, active offers for published partners appear.
