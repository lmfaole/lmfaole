# Writing to Trakt via its API (Nov 2026), and Trakt's own import/export

Method note (2026-11-29): forums.trakt.tv, developer.trakt.tv, trakt.docs.apiary.io, wordpress.org and whatsmynext.app could not be fetched from this session (blocked by the network allowlist). Facts about them come from search-result snippets and are marked "(snippet)". The main primary source is the official `trakt/trakt-api` GitHub repo. I cloned it; the last commit was 2026-11-27. It holds the source of the new developer portal (developer.trakt.tv): Markdown guides with `updatedAt` dates, plus Zod/OpenAPI contracts for every endpoint. Paths below are relative to https://github.com/trakt/trakt-api.

## 1. POST /sync/history and POST /sync/ratings: request shape, duplicates, limits

### Takeaway
Both endpoints take `{movies:[{ids:{tmdb|imdb|trakt|slug}, ...}]}`. History takes `watched_at`, which is a UTC datetime or one of `released`, `unknown` or `now`. Ratings take `rating` (an integer from 1 to 10) and an optional `rated_at`. **Trakt does not de-duplicate history.** If you post the same movie with the same `watched_at` twice, you get two plays, so the Worker must check for duplicates itself. The docs give no per-request item cap. The only limit is the write rate limit of 1 POST/PUT/DELETE per second.

### Cited Findings
- History add, as documented: "Add items to a user's watch history. Accepts shows, seasons, episodes and movies… Send a `watched_at` UTC datetime to mark items as watched in the past." — [projects/api/src/contracts/sync/index.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/index.ts)
- **Duplicates, verbatim:** "IMPORTANT: Please be careful with sending duplicate data. We don't verify the `item` + `watched_at` to ensure it's unique, it is up to your app to veify [sic] this and not send duplicate plays." — [sync/index.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/index.ts)
- `watched_at` schema: "a UTC datetime, `released` for its release date, `unknown` for no specific date, or `now` for the current time". A date alone such as `2021-01-01` is rejected; a full ISO datetime such as `2021-01-01T00:00:00Z` is required. `watched_at` may be omitted. — [_internal/request/historyItemsRequestSchema.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/_internal/request/historyItemsRequestSchema.ts), [_internal/request/actionDateSchema.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/_internal/request/actionDateSchema.ts), [sync/HistoryRequest.test.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/HistoryRequest.test.ts)
- Movie ids accepted in history requests (from the tests): `imdb` ("tt1234567"), `tmdb` (number), `trakt`, `slug`, and title/year matching (`{title, year}` or `{title}` alone). Movies reject `tvdb`. — [sync/HistoryRequest.test.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/HistoryRequest.test.ts)
- History response: `{ added: {movies, episodes}, updated: {movies, episodes}, not_found: … }`, returned with HTTP 200. — [sync/schema/response/historyResponseSchema.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/schema/response/historyResponseSchema.ts)
- Ratings add: "Rate one or more items. Accepts shows, seasons, episodes and movies… Items without a `rating` are skipped. Send a `rated_at` UTC datetime to mark items as rated in the past." `rating` is required and is an "integer, Between 1 and 10". — [sync/index.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/index.ts)
- Ratings schema: `movies: [{ ids, rating: int 1..10, rated_at?: datetime }]`, where `rated_at` "defaults to now". The response is HTTP 201 `{ added: counts, not_found: … }`. — [sync/schema/request/ratingsParamSchema.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/schema/request/ratingsParamSchema.ts), [sync/schema/response/ratingsResponseSchema.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/schema/response/ratingsResponseSchema.ts)
- Removing history: `POST /sync/history/remove` accepts items, or raw history `ids` (64-bit integers) to delete single plays. `GET /sync/history` returns an `id` for each play. — [sync/index.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/index.ts)
- A grep of the sync contract found no per-request maximum item count. The only "maximum" values are the 500-character limits on watchlist and favorite `notes`. — [sync/index.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/index.ts)
- Real-world duplicates: plugins (Emby, Stremio) that pushed repeated plays created duplicate history. One Emby user's account was locked after thousands of duplicate plays (snippet). — [Emby forum, 2025](https://emby.media/community/topic/148603-trakt-plugin-since-june-13th-2025-the-plugin-is-duplicating-or-multipiyng-the-number-of-plays/), [Trakt forum: Stremio duplicates](https://forums.trakt.tv/t/stremio-creating-duplicate-trakt-history-entries-for-the-same-movie-episode/106814)
- A script.trakt issue reports HTTP 429 on POST /sync/history when two writes were less than 1 s apart (snippet). — [trakt/script.trakt #618](https://github-redirect.dependabot.com/trakt/script.trakt/issues/618)

### Inferences
- For a cron Worker, keep a local record of what has already been sent, for example a D1 row per Letterboxd diary entry keyed by its id or GUID, holding the Trakt history id or a "sent" flag. Alternatively, read `GET /sync/history/movies/{id}` before posting. Never re-post blindly.
- Ratings are a per-item value, so re-posting the same rating is idempotent in practice: it overwrites the previous rating. The contract has no `updated` count for ratings, so this is inferred, not documented.
- Batch every movie into a single POST of each kind per run, and space writes at least 1 s apart.
- The meaning of the `updated` counter in the history response is not documented.

### Gaps
- No documented per-request cap on the number of items. Practical upper bounds are unknown.
- How title/year matching resolves ambiguous titles is not documented. Prefer `ids.tmdb`, which Letterboxd exposes through its TMDB link and the `tmdb:movieId` tag in its RSS feed.

## 2. OAuth: device code flow, token lifetime, refresh rotation, what to store

### Takeaway
As of Nov 2026, all OAuth routes are on **`https://auth.trakt.tv`**: `/oauth/device/code`, `/oauth/device/token`, `/oauth/token` and `/oauth/revoke`. The API itself stays on `api.trakt.tv`. **Access tokens last 7 days.** **Refresh tokens are single-use and rotate on every refresh.** `client_secret` is deprecated; it may be sent only from your own server, and new apps don't get one by default. History: in Mar 2025 Trakt shortened access tokens from about 3 months to 24 h. The Sept–Nov 2026 docs say 7 days, and refresh tokens issued before the "authentication migration" no longer refresh.

### Cited Findings
- "Every OAuth route goes to `https://auth.trakt.tv`: authorize, token, refresh, revoke, and the device flow. Every other API call stays on `https://api.trakt.tv`." (guide `updatedAt` 2026-11-27) — [guides/authentication-oauth.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/authentication-oauth.md); also at [developer.trakt.tv/docs/authentication-oauth](https://developer.trakt.tv/docs/authentication-oauth)
- Device flow: `POST /oauth/device/code` returns `device_code, user_code, verification_url, expires_in, interval`. The user enters the code at `verification_url`, which is currently `https://auth.trakt.tv/activate`; don't hardcode it. Poll `POST /oauth/device/token` with `{code, client_id, client_secret?}` at the given `interval`, and stop when `expires_in` runs out. — [authentication-oauth.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/authentication-oauth.md), [oauth/schema/response/codeResponseSchema.ts and request/deviceTokenRequestSchema.ts](https://github.com/trakt/trakt-api/tree/main/projects/api/src/contracts/oauth/schema)
- "The `access_token` is valid for **7 days**." and "Refresh tokens are **single-use**. Every successful refresh returns a new `access_token` and `refresh_token`. The refresh token used in the request is immediately invalidated, so always replace your stored tokens with the values from the response." — [authentication-oauth.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/authentication-oauth.md)
- Token response fields: `access_token, token_type, expires_in, refresh_token` ("replaces the previous refresh token, which can no longer be used"), `scope, created_at`. — [oauth/schema/response/tokenResponseSchema.ts](https://github.com/trakt/trakt-api/tree/main/projects/api/src/contracts/oauth/schema/response)
- A failed exchange returns 400 `{"error":"invalid_grant","error_description":"session not found"}`. "Refresh tokens issued before the recent authentication migration can no longer be exchanged… ask them to authorize the application again once." — [authentication-oauth.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/authentication-oauth.md)
- `client_secret`: "Deprecated. Only send it from your own server, never from a website, mobile app, or desktop app." — [oauth/schema/request/clientSecretSchema.ts](https://github.com/trakt/trakt-api/tree/main/projects/api/src/contracts/oauth/schema/request). "Apps get no Client Secret by default. If your server exchanges and refreshes tokens itself, ask for one… A Client Secret is always reviewed by a person." — [guides/create-an-app.md (updatedAt 2026-11-17)](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/create-an-app.md). The docs recommend PKCE for the authorization-code flow.
- Git history: the developer portal guides were added on 2026-09-09. The PKCE guide was added on 2026-10-02, and the auth.trakt.tv move came on 2026-11-27. "7 days" appears in all versions since 2026-09-09. — `git log` on the repo
- **Older (2025):** Trakt emailed developers on 2025-02-05 that access tokens would expire after 24 h instead of about 3 months. Sources date the change to 2025-03-04 (Emby) or 2025-03-20 (Serviio, quoting Trakt's email), and Trakt advised using `expires_in` dynamically (snippet). — [Emby forum](https://emby.media/community/topic/136113-new-trakt-api-token-expiration), [Serviio forum](https://forum.serviio.org/viewtopic.php?p=137297)
- Community confirmation of the 2026 change: a PR titled "Keep Trakt connected past the 7-day token"; another notes that concurrent refreshes fail because the second one uses an already-rotated token. — [post-kinds-for-indieweb PR #543](https://github.com/courtneyr-dev/post-kinds-for-indieweb/pull/543), [Silo-Server PR #1684 "handle Trakt's 2026 sign-in and API changes"](https://github.com/Silo-Server/silo-server/pull/1684)
- Required headers: `trakt-api-key: <client_id>` on every call, plus `Authorization: Bearer <access_token>` for OAuth calls. — [authentication-oauth.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/authentication-oauth.md)

### Inferences
- What to store:
  - Secrets: `client_id`, and `client_secret` only if granted.
  - Mutable state, for example in KV: `access_token`, `refresh_token`, and the expiry time (`created_at + expires_in`).
- On each run, refresh if the token expires within the next few hours. Write the new pair before doing anything else, because a lost response means a dead refresh token and a manual re-authorization.
- Use a single writer so refreshes never run concurrently. With a cron every 3 h, a 7-day token gives plenty of margin.
- The device flow suits a one-time manual bootstrap, for example a local script or a Worker route that prints the `user_code`. Whether the device token endpoint works without `client_secret` for apps created after Nov 2026 is implied (the parameter is optional) but not stated explicitly.

### Gaps
- Refresh-token lifetime (how long an unused refresh token stays valid) is not documented.
- The exact date of the 24 h → 7 days change and of the "authentication migration" was not found. The GitHub discussions and forum were not readable.

## 3. API and account changes 2024–2026: VIP restrictions, rate limits, app requirements

### Takeaway
- Rate limits now: 1 authenticated POST/PUT/DELETE per second, and 500 GETs every 5 min. Older docs said 1000 GETs.
- Account limits are read from `GET /users/settings`. Exceeding one returns `420`; VIP-only methods return `426`.
- Since Sept–Nov 2026, app creation needs a verified GitHub account, not VIP. Apps start as "Development" (owner plus 16 invited users), which suits a personal Worker.
- Free accounts may connect only one community (third-party) app; this has applied since July 2026.
- Unused apps are deleted after 30 days. A personal tool in regular use counts as active.
- Free limits per the 2026 limits post (snippet): watched history 100K for free and VIP alike; ratings 10K free vs 20K VIP; watchlist 250 vs 5K.

### Cited Findings
- Rate limits (guide updatedAt 2026-10-13): `AUTHED_API_POST_LIMIT` is 1 call per second for POST, PUT and DELETE; `AUTHED_API_GET_LIMIT` is 500 calls every 5 minutes; `UNAUTHED_API_GET_LIMIT` is 500 per 5 min per client ID and IP. A 429 carries `Retry-After` and `X-Ratelimit`, though some 429s from abuse-prevention systems omit both; in that case use exponential backoff with jitter. — [guides/rate-limiting.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/rate-limiting.md)
- Older figure: 1000 GET calls every 5 minutes (snippet of older Apiary docs and the apis.guru catalog). — [apis.guru](https://apis.guru/apis/trakt.tv)
- Premium developer tier: a paid monthly plan with host `apiz.trakt.tv`, higher limits, "Limited Access" endpoints, and exemption from users' Community Apps limit. "Developer Premium and user VIP are separate subscriptions." — [guides/premium.md (2026-10-13)](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/premium.md), [guides/api-use-policy.md (2026-10-20)](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/api-use-policy.md)
- "Creating an API app does not require VIP; it requires a verified GitHub account connected through the developer portal." — [api-use-policy.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/api-use-policy.md)
- Development vs production apps: "Every app starts as a Development app: you and up to 16 people you invite can sign in, and any redirect URI works… Apps for yourself or a few people stay on Development." — [create-an-app.md (2026-11-17)](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/create-an-app.md)
- Inactivity: "We will automatically delete API app registrations after 30 consecutive days with no usage… A personal tool in regular use counts as an active app, even if it serves only one person." — [api-use-policy.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/api-use-policy.md)
- Explicitly permitted uses include "A personal or self-hosted tool that syncs a user's media server activity with their own Trakt account" and "A one-off personal script that helps a user export or migrate their own watch history, ratings, or lists." — [api-use-policy.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/api-use-policy.md)
- Account limits: "Read account limits from GET /users/settings instead of hardcoding them." The `limits` object has `list.count`, `list.item_count`, `watchlist.item_count` and `favorites.item_count`; it has no history or ratings field. `420` means Account Limit Exceeded, and "automatic retries won't resolve an account limit". `426` means VIP Only. — [guides/user-account-limits.md, vip-methods.md, status-codes.md (2026-09-24)](https://github.com/trakt/trakt-api/tree/main/projects/developer/src/lib/guides), [users/schema/response/settingsResponseSchema.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/users/schema/response/settingsResponseSchema.ts)
- In the sync contract, POST /sync/history and POST /sync/ratings are tagged only "🔒 OAuth Required". They are not VIP Only or VIP Enhanced. "Add to watchlist" is "🔥 VIP Enhanced" and returns 420 when the watchlist limit is exceeded. — [sync/index.ts](https://github.com/trakt/trakt-api/blob/main/projects/api/src/contracts/sync/index.ts)
- Other status codes: `403` "invalid API key or unapproved app", `423` locked or deactivated account (headers `X-Account-Locked`, `X-Account-Deactivated`), `409` conflict. — [status-codes.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/status-codes.md), [locked-user-account.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/locked-user-account.md)
- **Feb 2025 (older):** Trakt introduced stricter free limits (about 100 items in watchlist and collection) and doubled the VIP price. From 2025-05-20, all renewals moved to the standard rate. — [AlternativeTo, Feb 2025](https://alternativeto.net/news/2025/2/trakt-tv-has-set-stricter-limits-for-free-users-and-raised-vip-subscription-prices-by-100-), [AlternativeTo, May 2025](https://alternativeto.net/news/2025/5/trakt-announces-all-vip-renewals-will-switch-to-a-new-standard-rate-doubling-prices/)
- **"Updating Trakt Limits for 2026"** forum post (about Feb 2026, snippet; the post itself was not readable):
  - Watchlist: 250 free / 5K VIP.
  - Personal lists: 5 free / 100 VIP, each with up to 250 items.
  - Watched history: 100K for both free and VIP.
  - Ratings: 10K free / 20K VIP.
  - Data exports are rate-limited.
  - Sources: [Trakt forum](https://forums.trakt.tv/t/updating-trakt-limits-for-2026/101592) (snippet via search). The PlexTraktSync discussion of 2026-02-27 confirms the 250 and 1,000-list-item figures. It also describes a split of the Library into a Digital Library (1,000 items, Plex Sync) and an "Offline Library" for third-party API apps (100 items, "not enforced yet"). — [PlexTraktSync #2407](https://github.com/Taxel/PlexTraktSync/discussions/2407)
- **One community app for free users, from 2026-07-22:** Trakt's own apps don't count, and existing connections continue for now (secondary sources). — [achriom: Simkl vs Trakt](https://www.achriom.com/blog/simkl-vs-trakt/), [NuvioSync](https://nuviosync.com/blog/trakt-one-app-limit-move-to-simkl), [TroyPoint](https://troypoint.com/trakt-limits-users-to-one-connection/). Official confirmation: Standard apps "count toward" users' "Community Apps limit". — [api-use-policy.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/api-use-policy.md)
- **App creation was VIP-only from about 2026-07-30 until about 2026-10-01** (older, now reversed):
  - 2026-08-25: Trakt support said "Creating an API application is a VIP feature for now", and that free accounts' apps where the owner was the only user "have been removed".
  - 2026-10-01: free users "can once again create a single app on their account", which requires linking GitHub.
  - Source: [jeherve/traktivity #678](https://github.com/jeherve/traktivity/issues/678); also [achriom: Simkl VIP](https://www.achriom.com/blog/simkl-vip/) (secondary).

### Inferences
- A personal Worker fits the policy and the Development-app tier. It needs the owner's Trakt account linked to a verified GitHub account.
- On a free account, the Worker's app uses up the single community-app slot. Any other third-party Trakt app, such as a Plex or Kodi scrobbler, would then need VIP, unless it was connected before July 2026 and grandfathered.
- History and ratings writes are not VIP-gated. The relevant free limits are 100K plays and 10K ratings, which are high enough for a personal film log.
- A 3-hour cron easily keeps the app "active" and stays far below the rate limits.

### Gaps
- No primary-source text was obtained for the 2026 limits table or the July 2026 one-app announcement, because forums.trakt.tv was blocked. The numbers come from search snippets and secondary blogs.
- Whether the "Offline Library" 100-item limit for API apps is enforced as of Nov 2026 is unknown. It affects collection, not history or ratings.

## 4. Trakt's built-in Letterboxd import, and Trakt export

### Takeaway
Trakt has had a built-in one-time importer since about late 2024. It accepts IMDb, Letterboxd, TV Time, CSV and JSON. For Letterboxd you upload the export zip in Trakt's settings. It imports watched history and the watchlist; ratings are reported by secondary sources. Duplicates are skipped and an import can be undone. No source confirmed whether it is VIP-only; one 2026 guide says no VIP is needed. Export is a ZIP of JSON files at app.trakt.tv/settings/data, and exports are rate-limited.

### Cited Findings
- Trakt forum announcement "Import from IMDB, Letterboxd, TV Time, CSV, or JSON files!" (about late 2024). The importer brings in watched history and watchlist, and "any import can be undone via your settings page" (snippet). — [Trakt forum #32483](https://forums.trakt.tv/t/import-from-imdb-letterboxd-tv-time-csv-or-json-files/32483)
- Secondary sources (snippets):
  - The importer is offered at sign-up; existing members find it in settings.
  - Export from Letterboxd, then upload the zip in Trakt's import settings.
  - Watched films, ratings and watchlist come along, and duplicates are skipped.
  - Sources: [What's My Next: Letterboxd–Trakt sync](https://whatsmynext.app/letterboxd-trakt-sync/), [What's My Next: Trakt to Letterboxd](https://whatsmynext.app/trakt-to-letterboxd/)
- Conflicting: achriom.com guides state Trakt has "no importer for Letterboxd files that we could confirm" (snippet). This is probably wrong or about the reverse direction, but it is noted. — [achriom: Sync Letterboxd and Trakt in 2026](https://www.achriom.com/blog/sync-letterboxd-and-trakt/)
- Official mention of the export: "For one-time imports, we recommend supporting the user's Trakt data export" at `https://app.trakt.tv/settings/data`. — [api-use-policy.md](https://github.com/trakt/trakt-api/blob/main/projects/developer/src/lib/guides/api-use-policy.md)
- The export is a ZIP of JSON files that Letterboxd cannot import directly, so a converter is needed. — [achriom: How to export your Trakt data (2026)](https://www.achriom.com/blog/how-to-export-your-trakt-data/), [fpdeb90/trakt-to-letterboxd](https://github.com/fpdeb90/trakt-to-letterboxd)
- Older: Trakt backup/export files were a VIP setting. The trakt-to-letterboxd README says "It should work if you have a Trakt VIP account". — [fpdeb90/trakt-to-letterboxd](https://github.com/fpdeb90/trakt-to-letterboxd), [claytron gist](https://gist.github.com/claytron/a651add2593705e23cd0018f8aa5a3d5)
- The 2026 limits post says Trakt limits how often data exports can be made (snippet). — [Trakt forum](https://forums.trakt.tv/t/updating-trakt-limits-for-2026/101592)

### Inferences
- Trakt's importer can do the initial bulk backfill from a Letterboxd zip. The Worker then only needs to handle new entries, for example from the Letterboxd RSS feed.
- Imports land in history, so if the Worker later re-posts the same diary entries, it creates duplicate plays. The Worker's "already sent" state should start after the import cutoff date.

### Gaps
- VIP status of the importer, its exact settings path in the new app.trakt.tv UI, and whether ratings and rewatches (diary vs watched.csv) are imported could not be verified from a primary source, because forums.trakt.tv and app.trakt.tv were not readable.

## 5. Official Letterboxd integration or scrobbler connection

### Takeaway
There is no official Letterboxd–Trakt connection or automatic sync, either way. Letterboxd has no public write API for individuals, and Trakt's official "connected" integrations are things like Plex Sync, not Letterboxd. Ongoing sync is done by community scripts using the Letterboxd RSS feed or export together with the Trakt API.

### Cited Findings
- "There is no official, automatic sync between Letterboxd and Trakt" (snippet). — [What's My Next](https://whatsmynext.app/letterboxd-trakt-sync/)
- Community tools:
  - carsoreo/letterboxd-trakt-sync: Letterboxd RSS or export to Trakt, and Trakt to a Letterboxd CSV, in pure Python stdlib. — [GitHub](https://github.com/carsoreo/letterboxd-trakt-sync)
  - gabrielmarcano/letterboxd-to-trakt-sync — [GitHub](https://github.com/gabrielmarcano/letterboxd-to-trakt-sync)
  - jensb89 import script, which needs a Trakt client ID and secret — [GitHub](https://github.com/jensb89/trakt---letterboxd-import)
- Trakt's official automatic import is Plex Sync: a VIP beta in June 2025 with automatic watched-history import, and in 2026 the "Digital Library" via Plex Sync. — [AlternativeTo, Jun 2025](https://alternativeto.net/news/2025/6/trakt-announces-plex-sync-beta-for-trakt-vips-with-automatic-watched-history-import), [PlexTraktSync #2407](https://github.com/Taxel/PlexTraktSync/discussions/2407)
- Letterboxd's own import accepts CSV (UTF-8, flexible columns), which is how Trakt data goes the other way. — [Letterboxd: Importing your data](https://letterboxd.com/about/importing-data/)

### Inferences
- The planned Worker (Letterboxd RSS to Trakt every 3 h) is the same pattern as the existing community tools. Trakt's policy explicitly allows it as a personal sync tool.

### Gaps
- I could not check whether Trakt's "Connected apps" or settings page lists any Letterboxd option in Nov 2026, because app.trakt.tv was not readable.
