# Existing tools and services that sync between Trakt and Letterboxd (as of November 2026)

Method note: Research done on 2026-11-29. GitHub repository metadata (stars, last push) came from `gh search repos` that day, and READMEs were read in full from raw.githubusercontent.com. In this session the sandbox could not reach reddit, forums.trakt.tv, letterboxd.com, troypoint.com or alternativeto.net (DNS blocked). Facts from those sites come only from search-engine snippets and are marked as such. "Last push" is GitHub's `pushedAt`. It shows recent activity on any branch, not necessarily a release.

## Which GitHub projects exist, and are they maintained in 2025–2026?

### Takeaway
There are about 20 small projects and no dominant, well-maintained, two-way tool. Projects split into three groups:
- **Letterboxd→Trakt, automatic.** These use the public Letterboxd RSS feed or a scrape, plus the Trakt API.
- **Trakt→Letterboxd, semi-manual.** These use the Trakt API to write a Letterboxd import CSV that the user uploads by hand.
- **Trakt→Letterboxd via browser automation or cookies.** These are fragile because of Cloudflare.

The best-known Letterboxd→Trakt script, f0e/letterboxd-trakt-sync, now labels itself [BROKEN]. Several new 2026 projects (carsoreo, frankbrg, stevebargelt) converge on the same design: RSS plus export ZIP into Trakt, and CSV back to Letterboxd.

### Cited Findings

**Overview table (GitHub data from 2026-11-29)**

| Repo | Direction | Mechanism | Auto/manual | Stars / last push | Item mapping |
|---|---|---|---|---|---|
| f0e/letterboxd-trakt-sync | LB→Trakt (diary, ratings, watchlist) | Scrapes Letterboxd profile → Trakt API | Scheduled (Docker cron, hourly default) | 22 / 2025-08-24, title says "[BROKEN]" | not documented in README |
| carsoreo/letterboxd-trakt-sync | LB→Trakt automatic; Trakt→LB CSV | LB RSS (latest 50) + one-time export ZIP → Trakt API; Trakt → LB import CSV | LB→Trakt scheduled (cron/Task Scheduler); upload to LB manual | 0 / 2026-10-21 | TMDb id from RSS; title+year for export ZIP; Trakt search fallback |
| frankbrg/media-sync | LB→Trakt one-way (+ Plex↔Trakt) | LB RSS + CSV export → Trakt API; TMDB resolver | Scheduled (Docker + supercronic, daily default) | 0 / 2026-06-17 | TMDB id canonical, IMDb fallback, SQLite cache |
| stevebargelt/trakt-letterboxd (Rust) | Both | LB export ZIP → Trakt API; Trakt API → 2 LB CSVs | Manual CLI | 0 / 2026-07-03 | TMDB id (optional TMDB key); title+year with near-year warnings |
| louiscrc/trakt-to-letterboxd (`ttl`, PyPI) | Trakt→LB | Trakt API → CSV → Selenium/Chrome uploads to letterboxd.com/import | Semi-automatic (headed Chrome; Turnstile by hand) | 7 / 2026-09-17, says "no longer maintained" | imdbID in CSV |
| Vandaahl/PlexBridge | Plex→Trakt and Plex→LB | Plex webhooks; Trakt API; LB via copied session cookies + form POST using curl-impersonate | Real-time | 6 / 2026-06-06 | not stated |
| willtho89/librarySync | Hub: Trakt, SIMKL, Letterboxd, Stremio, AniList | Uses Letterboxd's private app API (client_id/secret pulled from the app) | Scheduled/outbox | 14 / 2026-11-28 | TMDB/TVDB/IMDb etc. metadata |
| bbeesley/trakt-to-letterboxd (npm) | Trakt→LB | Trakt API → LB CSV | Manual | 130 / 2026-05-08 | merged via Trakt ID |
| anoopsankar/Trakt2Letterboxd | Trakt→LB | Trakt API (device auth) → history + watchlist CSV | Manual | 123 / 2026-04-02 | — |
| jensb89/trakt---letterboxd-import | LB→Trakt | LB export CSV → Trakt API | Manual | 112 / 2024-05-12 | title/year, optional OMDb IMDb lookup |
| screeny05/letterboxd-trakt-sync | Both ("and vice versa") | service | — | 1 / 2022-12-12 (stale) | — |
| owenhalpert/letterboxd-to-trakt | LB watchlist→Trakt | — | Manual | 8 / 2023-07-26 (stale) | — |
| Others (small/stale or converters) | | | | KiranTheRam/LetterboxdToTraktSync (2025-04), pudszttiot/Letterboxd-2-Trakt (2025-02), vikrambajaj22 (2024-03), Jordy3D, davorg, hbar137, idiology, naimaier (2025-04), ThePsychof/Trakt2Letterboxd (2026-07), kasusoba (2026-04), lucaspsara (watchlist, 2026-10), pierswingfield/pwListManager (watchlist sync, 2026-09), JvSomeren/tautulli-watched-sync (2020) | |

Source for the stars and dates: GitHub search ("letterboxd trakt", "trakt letterboxd", "trakt2letterboxd") — [GitHub search](https://github.com/search?q=letterboxd+trakt&type=repositories)

**Per-project details**
- f0e/letterboxd-trakt-sync:
  - Syncs watched films, ratings and watchlist to Trakt. "For watched/rated films, currently this only syncs diary entries, and is Letterboxd -> Trakt only".
  - Runs in Docker with `CRON_SCHEDULE` defaulting to every hour.
  - Needs a Trakt app with the /scrobble permission.
  - [README](https://github.com/f0e/letterboxd-trakt-sync)
- f0e open issues:
  - #4 "Letterboxd 403 Forbidden (Cloudflare) breaks sync" (2026-02-02): the profile is public and opens in a browser, but the scraper gets a 403.
  - #3 "OAuthException: Unauthorized" (2025-08-31).
  - #2 "KeyError: 'day'" (2025-08-17).
  - [Issues](https://github.com/f0e/letterboxd-trakt-sync/issues)
- ElfHosted sells f0e/letterboxd-trakt-sync as a managed hosted app. A search snippet gives the price as $9/month with a 7-day trial. It is unclear whether it still works given the [BROKEN] label. — [ElfHosted docs](https://docs.elfhosted.com/app/letterboxd-trakt-sync/), [ElfHosted store](https://store.elfhosted.com/product/letterboxd-trakt-sync/)
- carsoreo/letterboxd-trakt-sync:
  - Design: a one-time Letterboxd export ZIP import, then new diary entries "every few hours from your public Letterboxd RSS feed". Trakt→LB is written as a CSV in "Letterboxd's own import format", with the columns `tmdbID,imdbID,Title,Year,WatchedDate,Rating10`. The user uploads it by hand.
  - Dedup and loops: a `state.json` prevents duplicates, and "films that came from Letterboxd are never exported back".
  - Ratings: "★★★½ → 7".
  - Undated watches: films that are only marked watched go to Trakt on their release date.
  - Matching: TMDb ID from the RSS feed, title+year for the export ZIP. Trakt search is used as a fallback and only accepted on an exact title match within a year.
  - Limitations: movies only. RSS has only the latest 50 entries. RSS works for public profiles only. Uploading to Letterboxd stays manual because "Letterboxd's terms don't allow bots on the website and its API is invite-only". Reviews, likes, lists, tags and watchlists are not synced.
  - [README](https://github.com/carsoreo/letterboxd-trakt-sync)
- frankbrg/media-sync:
  - Letterboxd (RSS + CSV export) one-way into Trakt, with Trakt↔Plex two-way.
  - The RSS feed "carries the TMDB id inline". The CSV export has no TMDB id, so those films are resolved through the TMDB API.
  - Ratings use `round(stars × 2)` (0.5★→1 … 5★→10).
  - History dedup key is `(canonical_id, watched_date)`. Rating conflicts follow a policy (most_recent / trakt / plex / none).
  - [README](https://github.com/frankbrg/media-sync)
- stevebargelt/trakt-letterboxd:
  - "Letterboxd has no usable read/write API for personal projects." It uses the LB export ZIP → Trakt API, and Trakt → a diary CSV plus a watchlist CSV (each goes to a different Letterboxd importer). "No scraping, no unofficial APIs."
  - Ratings are left out of the CSV by default because "Letterboxd's importer overwrites existing ratings with no undo".
  - Films already in Trakt history are always skipped to prevent duplicate plays.
  - Dates in `watched.csv` are Letterboxd add dates. If 10 or more films share one date, the tool treats them as a bulk import and skips them rather than backdate them.
  - Warns on near-year matches (e.g. Coco 2018 vs 2017).
  - Its state file is keyed by TMDB ID, type and date.
  - [README](https://github.com/stevebargelt/trakt-letterboxd)
- louiscrc/trakt-to-letterboxd:
  - The README opens with "Trakt made their API paywalled, so this project is no longer maintained. It should work if you have a Trakt VIP account."
  - It uploads with Chrome and needs a "Manual Cloudflare Turnstile" step. "Fully unattended / headless mode is not reliable: starting Chrome headless systematically re-triggers Cloudflare."
  - CSV columns: `Title,Year,Rating10,Rewatch,imdbID,WatchedDate`.
  - It stores the Letterboxd password in plaintext.
  - [README](https://github.com/louiscrc/trakt-to-letterboxd)
- Vandaahl/PlexBridge: "Since Letterboxd has no public API, PlexBridge offers fragile support based on cookies and form submissions". The user must copy the `letterboxd.user` and `com.xk72.webparts.csrf` cookies, which expire on logout. It uses curl-impersonate "to simulate a Chrome 120 browser to bypass Letterboxd's anti-bot protection". It also requires Plex Pass. — [README](https://github.com/Vandaahl/PlexBridge)
- willtho89/librarySync:
  - "Letterboxd unfortunately does not have a devleoper program to request API access. For personal use it is possible to extract the required information from the app". Users paste an intercepted request to pull out the client_id and secret.
  - In its rating table, Letterboxd has "No standalone rating operation". Trakt ratings are an "Integer 1–10, rounded half up".
  - [README](https://github.com/willtho89/librarySync)
- bbeesley/trakt-to-letterboxd: "Currently letterboxd only supports importing from a csv, so thats all this package does". It merges ratings with history by Trakt ID. — [README](https://github.com/bbeesley/trakt-to-letterboxd)
- anoopsankar/Trakt2Letterboxd: "The script has now been updated to the new Trakt API spec (2026)". It writes `trakt-exported-history.csv` and `trakt-exported-watchlist.csv`. — [README](https://github.com/anoopsankar/Trakt2Letterboxd)
- jensb89/trakt---letterboxd-import:
  - Importing from `watched.csv` puts every film on the same import date and time, because the file has no watch date.
  - Some rows have no year, which stops the import with an error.
  - An optional OMDb lookup gets IMDb IDs.
  - [README](https://github.com/jensb89/trakt---letterboxd-import)

### Inferences
- Every project that writes to Letterboxd automatically does one of three fragile things: browser automation through Turnstile, copied cookies with TLS impersonation, or an API key pulled from the app. Projects that are "ToS-clean" stop at producing an import CSV.
- In 2026 the RSS feed is the main read path. It carries TMDb ids, it is public, and it lists the last ~50 diary entries. The export ZIP is the read path for backfill, but it carries no TMDb/IMDb id, so it has to be matched by title and year.
- The small repos all pushed in 2026 have 0–7 stars. They look like personal tools, so their long-term maintenance is uncertain.

### Gaps
- I could not verify whether f0e's scraper fails because of Cloudflare across the board or only for some users. Issue bodies were not readable.
- Several small repos were not read in detail (KiranTheRam, pudszttiot, lucaspsara, pierswingfield, kasusoba, ThePsychof).
- Whether the ElfHosted product still works is unknown.

## Are there hosted services offering it?

### Takeaway
No hosted service syncs both ways on an ongoing basis. The offerings are:
- Trakt's own one-time Letterboxd importer, launched around November 2024.
- Letterboxd's CSV importer.
- Simkl's one-time Letterboxd ZIP import.
- ElfHosted's paid hosting of the f0e script.

CrossWatch, the self-hosted sync engine, does not appear to support Letterboxd.

### Cited Findings
- Trakt launched an importer that brings in "watched history and watchlist" from IMDB and Letterboxd. The date comes from the article URL, 2024-11. Whether ratings come across was not confirmed (search snippet only). — [AlternativeTo news](https://alternativeto.net/news/2024/11/trakt-introduces-importer-for-imdb-and-letterboxd)
- Letterboxd's importer column spec, from search snippets of the official page:
  - `tmdbID` and `imdbID` give an exact match.
  - `Rating10` takes an integer 1–10 that Letterboxd converts to the 0.5–5 scale.
  - `WatchedDate` (YYYY-MM-DD) creates a diary entry.
  - `Rewatch` is a boolean that only applies when WatchedDate is set.
  - Without an id, the importer falls back to a best-guess match on title, year and director.
  - There is no undo after the confirmation step.
  - [Letterboxd – Importing your data](https://letterboxd.com/about/importing-data/)
- Simkl offers a one-time import from a Letterboxd ZIP. A search snippet says it "won't overwrite the watched dates you already have". — [Simkl docs: Letterboxd import](https://docs.simkl.org/how-to-use-simkl/advanced-usage/import-export-data/importing-to-simkl/supported-platforms/letterboxd)
- CrossWatch, a self-hosted sync engine, links Trakt with Plex, Jellyfin, Emby, SIMKL, Tautulli, TMDb and AniList. None of the search results list Letterboxd. — [Trakt forum: CrossWatch](https://forums.trakt.tv/t/crosswatch-self-hosted-sync-engine/88091), [GitHub cenodude/CrossWatch](https://github.com/cenodude/CrossWatch)
- ElfHosted's paid hosted f0e script (see above). — [ElfHosted](https://docs.elfhosted.com/app/letterboxd-trakt-sync/)
- Self-hosted alternatives that replace both services instead of syncing them: ellite/scrob ("Your own private Letterboxd + Trakt", 626 stars, pushed 2026-11-28) and Gawain12/CineRecord (a Rust app that syncs Douban/IMDb/Trakt/TMDB/Letterboxd, pushed 2026-11-23). — [GitHub search](https://github.com/search?q=letterboxd+trakt&type=repositories)

### Inferences
- The one-time importers (Trakt, Simkl) cover the initial backfill. Ongoing sync still needs a self-hosted script.

### Gaps
- MDBList's Letterboxd support (list import vs history) was not verified.
- One user-forum snippet claims Trakt "banned developer applications like Simkl and MDbList". It is unconfirmed.
- No IFTTT/Zapier recipe for Trakt↔Letterboxd was found. In principle Letterboxd RSS → a webhook → Trakt is possible, but I found no source documenting such a recipe.

## Which approaches have broken recently and why?

### Takeaway
The approaches that break are on the Letterboxd side. Scraping and website automation run into Cloudflare (403s, Turnstile). Letterboxd's API is invite-only. On the Trakt side, 2025–2026 brought tighter free-tier limits: free accounts get only one connected third-party app, and VIP prices rose. One project reads this as the API being "paywalled".

### Cited Findings
- Scraping Letterboxd profile pages gets a Cloudflare 403 (f0e issue #4, Feb 2026). — [f0e issues](https://github.com/f0e/letterboxd-trakt-sync/issues)
- Headless Chrome "systematically re-triggers Cloudflare". Uploads need a headed browser and a Turnstile solved by hand. — [louiscrc README](https://github.com/louiscrc/trakt-to-letterboxd)
- PlexBridge needs curl-impersonate to get past Letterboxd's anti-bot protection, and its cookies expire. — [PlexBridge README](https://github.com/Vandaahl/PlexBridge)
- A Jellyscribe pull request (May 2026) handles Cloudflare 403s from Letterboxd and TMDb and suggests supplying raw cookies (search snippet). — [Jellyscribe PR #39](https://github.com/builtbyproxy/Jellyscribe/pull/39)
- Letterboxd's API is invite-only and there is no developer program. — [carsoreo README](https://github.com/carsoreo/letterboxd-trakt-sync); [librarySync README](https://github.com/willtho89/librarySync)
- Trakt: "Free Trakt accounts can only have one third-party app connected". If another app is connected, Trakt returns `HTTP 420 ... connected-app limit`. The workarounds are to reuse the other app's client ID, disconnect that app, or buy VIP. — [carsoreo README](https://github.com/carsoreo/letterboxd-trakt-sync)
- The one-connected-app limit applies to "Community Apps". Official Trakt apps are exempt (search snippet of a third-party blog). It is corroborated by an Aug 2026 Firecore (Infuse) community post. — [TROYPOINT](https://troypoint.com/trakt-limits-users-to-one-connection/), [Firecore community](https://community.firecore.com/t/shared-device-management-for-trakt-sharing/60481)
- In Feb 2025 Trakt set stricter limits for free users and raised VIP prices by 100% (headline only). — [AlternativeTo](https://alternativeto.net/news/2025/2/trakt-tv-has-set-stricter-limits-for-free-users-and-raised-vip-subscription-prices-by-100-)
- A Trakt forum post titled "Updating Trakt Limits for 2026" mentions an upcoming Fair Use Policy and the free watchlist rising from 100 to 250 items (search snippet; the page could not be fetched). — [Trakt forum](https://forums.trakt.tv/t/updating-trakt-limits-for-2026/101592)
- "Trakt made their API paywalled" (the louiscrc README, 2026). — [louiscrc](https://github.com/louiscrc/trakt-to-letterboxd). This claim conflicts with other 2026 tools: carsoreo, frankbrg and stevebargelt run on free accounts, and frankbrg explicitly says "without a Plex Pass or Trakt VIP". The more precise description is the one-connected-app limit for free accounts.
- anoopsankar had to update to a "new Trakt API spec (2026)". The device-auth URL now appears as `auth.trakt.tv/activate` in carsoreo's example. — [anoopsankar](https://github.com/anoopsankar/Trakt2Letterboxd), [carsoreo](https://github.com/carsoreo/letterboxd-trakt-sync)

### Inferences
- Letterboxd's public RSS feed (`letterboxd.com/<user>/rss/`) is the least fragile read path. Every 2026 project relies on it. I found no source saying it is blocked, but if Cloudflare starts challenging it too, these tools break the same way the scrapers did.
- A new sync tool on a free Trakt account would compete with the user's other Trakt apps for the single connected-app slot.

### Gaps
- I could not open Trakt's own announcement of the API changes, so their exact dates and scope are unverified.
- No source confirms whether Letterboxd's RSS feed is ever behind a Cloudflare challenge.

## What do users on Reddit/forums recommend in 2025–2026?

### Takeaway
I could not get direct Reddit or Trakt-forum discussions: search returned no Reddit threads and the sandbox blocked those hosts. The practice documented in tool READMEs is:
1. Do a one-time import (Trakt's built-in Letterboxd importer, or an export ZIP run through a script).
2. Keep it going with an RSS-based Letterboxd→Trakt script on a schedule.
3. Send things back to Letterboxd by uploading a generated CSV by hand.

### Cited Findings
- Letterboxd's own import page lists third-party tools, including a Trakt→Letterboxd tool (search snippet). — [Letterboxd importing](https://letterboxd.com/about/importing/)
- An ElfHosted doc suggests running CrossWatch if you want Trakt history to flow onward (search snippet). — [ElfHosted](https://docs.elfhosted.com/app/letterboxd-trakt-sync/)
- Plex forum threads ask for a Plex↔Letterboxd integration. No official one exists. — [Plex forum](https://forums.plex.tv/t/plex-and-letterboxd-integration-synchronization/931578)

### Inferences
- The lack of a dominant recommendation fits the spread of many small personal repos.

### Gaps
- Reddit (r/Letterboxd, r/trakt) sentiment for 2025–2026 is unverified. Search returned no threads and reddit.com was unreachable.

## Cross-cutting known problems (summary)
- **Ratings scale.** Letterboxd uses 0.5–5 in half stars and Trakt uses integers 1–10. Letterboxd→Trakt is lossless as ×2 (★★★½→7). Trakt→Letterboxd can use the `Rating10` CSV column, which Letterboxd converts itself; odd values like 7 map exactly to 3.5. Letterboxd's importer overwrites existing ratings with no undo. — [carsoreo](https://github.com/carsoreo/letterboxd-trakt-sync), [frankbrg](https://github.com/frankbrg/media-sync), [stevebargelt](https://github.com/stevebargelt/trakt-letterboxd), [Letterboxd import spec](https://letterboxd.com/about/importing-data/)
- **Duplicates and loops.** Tools keep local state keyed by TMDB id plus watch date, skip films already in Trakt history, and remember where each item came from so it never echoes back. — [frankbrg](https://github.com/frankbrg/media-sync), [stevebargelt](https://github.com/stevebargelt/trakt-letterboxd), [carsoreo](https://github.com/carsoreo/letterboxd-trakt-sync)
- **Rewatches.** Letterboxd's CSV `Rewatch` flag only applies when `WatchedDate` is set. Trakt stores each play separately. Dedup by (id, date) means a rewatch on the same day can collapse into one entry. — [Letterboxd spec](https://letterboxd.com/about/importing-data/), [frankbrg](https://github.com/frankbrg/media-sync)
- **Undated watches.** Films marked watched without a diary entry have no watch date. The tools either use the release date (carsoreo), the import time (jensb89), or skip films whose dates look like a bulk import (stevebargelt).
- **TV.** Letterboxd tracks films only. Items Letterboxd treats as films but Trakt has as shows (some anime, miniseries) come back unmatched. — [carsoreo](https://github.com/carsoreo/letterboxd-trakt-sync)
- **ID mapping.** The RSS feed has a TMDb id. The export ZIP has only title, year and Letterboxd URI, so it needs a TMDB or Trakt search with year tolerance. The Letterboxd import CSV accepts `tmdbID` and `imdbID` for exact matches. — [frankbrg](https://github.com/frankbrg/media-sync), [Letterboxd spec](https://letterboxd.com/about/importing-data/)
