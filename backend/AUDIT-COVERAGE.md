# Wamo implementation notes for the Base44 audit

This is a functional comparison with appAudit.pdf v1.1. The report describes the source app without screen captures. Wamo continues to use its own server, verified Neon accounts, PostgreSQL and the existing visual system.

## Where to check the changes

| Audit area | Wamo route and behavior | Remaining differences |
| --- | --- | --- |
| 1–4. Accounts and home | Existing verified email and Google sign-in, DOB setup, next personal or shared date, catalog search, offers and recent public stories | No Apple or Facebook provider configuration. No fabricated rankings. |
| 5–9. Discovery | #search, #places, #deals, #feed for ideas, #date/id and #business/id. City, mood, category, list, cards, sorting, venue phone and hours when entered. | Live directory only. No bulk place import, external ratings or venue review stream. Verification and redemption deferred. |
| 10–12. Planning | #random, #ai-planner and #assistant are distinct. Planner builds editable routes from published data. Mixed routes assume 15 minutes between stops and need review. | No travel-time service. Optional AI chat requires configuration. |
| 13–15. Dates and billing | #calendar has completion, private ratings, estimated costs and shared plans. #subscription keeps five individual plans with seven-day trials. | See BILLING.md. No real payments, plan changes, premium entitlement rules, payment ledger or booking commissions enabled here. |
| 16–20. Community and favorites | #community, #post/id, #archive, #together and #favorites. Photos, replies, likes, named folders, search and deletion. Authors keep their own pair posts after unlinking. Former partners lose access. | Anonymous labels. No follower graph, automatic sharing, push alerts, reporting or blocking. Replies display the latest 100. |
| 21–24. Maps and profiles | #map opens a venue map on demand with external directions. Profile shows personal stats, a completion badge and archive. #notifications computes upcoming dates and offers on open. | No clustered map, weather, device location or background alerts. DOB and email stay private. |
| 25–27. Administration | /manage reviews pending suggestions and the latest 100 public posts and replies. #for-business accepts a free application including optional image. Approval is a review decision. Add the independently verified venue separately. | No business account privileges, automatic publication, user directory or owner dashboard. Separate business application deferred. |
| 28–34. Games and preferences | /offline/ caches only game assets. Profile includes device-local logo colors. Language flags, existing themes and phone layout retained. Pull down from the top on discovery screens to refresh. | New controls are Georgian. No mandatory gender, age gate or destructive account deletion workflow. Physical Android and iOS testing remains. |

## Optional chat

Configure WAMO_CHAT_ENDPOINT with a full HTTPS chat-completions endpoint, WAMO_CHAT_MODEL and WAMO_CHAT_KEY only after selecting a provider and checking cost and data handling. The server requires consent and limits each verified account to 20 requests per Tbilisi day. Only the submitted conversation and published catalog are sent. Never put account secrets in prompts. Without configuration the assistant uses local keyword search. The itinerary builder runs without an AI connection.

## Checks

Run node --test --test-concurrency=1 backend/*.test.cjs with local PostgreSQL and Chrome available. Test data is transactional. Provider tests use simulated responses. Do not use production credentials for tests.
