# Wamo / წამო

## Run and review

For the PostgreSQL directory use `npm start` and open http://127.0.0.1:4178/. See [backend setup](backend/README.md) for administration, testing and cloud deployment. Do not serve the repository root with a generic static server because it contains private local configuration. For the offline demo open index.html directly or visit http://127.0.0.1:4178/demo/. Storage is separate for each origin. The standalone review.html has route links and a width, theme and language preview. Use fictitious details only.

Run `npm ci` and `npm test` with Node and installed Chrome. The offline Playwright suite uses isolated contexts and refreshes five PNG previews. Run `node visual.cjs after` for a contact sheet and route screenshots. The before directory is a historical reference. Use `node flows.cjs` for additional functional checks.

## Frontend

Classic deferred-by-order scripts support file URLs without a bundler. state.js handles local defaults, tab state and UI enhancements. discovery.js covers the featured rail, filters, map and sample wallet. planning.js calculates the calendar and local itineraries. community.js contains post tools, partner demos and dashboard controls. locale.js provides a Georgian source dictionary alongside inline tr strings. design.css extends style.css. See DESIGN_SYSTEM.md and ROADMAP.md.

The wamoDesign1 object now includes version 2 defaults. Existing recognized arrays and extra fields survive loading. Missing storage and invalid JSON fall back to demo values. Local storage is unencrypted and capacity limited. Uploaded photos are resized JPEG data URLs. A failed save shows feedback and leaves edits in memory. Settings offers a confirmed reset. Password fields are only used in demo forms. Preview query mode skips writes.

Prices are fictitious. The local planner assumes one listed package per two guests, rounds up for odd groups and adds a 30 minute gap between stops. Availability, transit and dietary suitability are unverified. Replace localPlanner.generate and the loadDemo/save boundary for connected services. No payments, invitations, location tracking, account security, enforced audience controls or external reminders are provided. Translation coverage is partial. Sample photography illustrates the mood, not verified venue identity.

## Original project notes

Open index.html in a modern browser. Open review.html to jump to individual screens. No build or login is needed. Open this folder in VS Code to edit the files.

- app.js contains the screens, hash navigation, forms and local state.
- data.js contains fictional sample listings, demo posts and tab labels.
- style.css controls the colors, type and layout.
- games.js contains two independent mini-game sketches.
- assets contains local imagery, an original SVG logo approximation, Lucide icons and Noto Sans Georgian with their licenses.
- npm test uses playwright-core with an installed Chrome browser in a temporary offline context. The checks folder contains local preview images.

This is a responsive browser prototype. It does not contain a server, production accounts, real subscriptions, live reservations, message delivery, real location data, AI models or mobile app binaries. The map, games and business dashboards are illustrative. Some language controls translate only the main labels. Avoid personal information. Demo changes stay in this browser's local storage under wamoDesign1. File URL storage behavior varies by browser. Clearing that item resets the sample state.

Sample photography from Unsplash (https://unsplash.com/license). Image identifiers on images.unsplash.com/photo- followed by the ID below.

party 1519671482749-fd09be7ccebf
boat 1476514525535-07fb3b4ae5f1
spa 1540555700478-4be289fbecef
wine 1510812431401-41d2bd2722f3
dinner 1517248135467-4c7edcad34c4
concert 1501386761578-eac5c94b800a
park 1506784983877-45594efa4cbe
coffee 1442512595331-e89e73853f31
movie 1489599849927-2ee91cede3ba
rooftop 1514933651103-005eec06c04b
mountains 1464822759023-fed622ff2c3b
sea 1500375592092-40eb2168fd21
toast 1511795409834-ef04bbd61622
friends 1528605248644-14dd04022da1
evening 1517457373958-b7bdd4587205
