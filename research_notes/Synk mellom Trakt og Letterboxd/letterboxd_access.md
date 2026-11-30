# Programmatic access to Letterboxd (read and write), as of November 2026

Method note: this session could not fetch letterboxd.com, api-docs.letterboxd.com or letterboxd.zendesk.com directly (the hosts are blocked by the session's network allowlist). Every Letterboxd primary-source claim below comes from search-engine extracts of those pages, retrieved 2026-11-29. The quotes are consistent across several searches, but the live pages were not read in full. Pages carry no visible "last updated" date in the extracts, so "current" means "as indexed in November 2026".

## Is the official Letterboxd API open to personal projects in 2026? How does one apply, and do they grant write scopes?

### Takeaway
No. The API is still "by request only": you email api@letterboxd.com, and the API page explicitly says Letterboxd is not granting access to private or personal projects (nor to data-analysis, recommendation or LLM projects). Technically the API supports OAuth2 and has write endpoints (log entries and the like), but a private individual cannot realistically get a key, so write access through the API is not an option for a personal Trakt to Letterboxd sync.

### Cited Findings
- Access is "available by request only": email details of the intended use to api@letterboxd.com, with the app or project title in the subject line. Letterboxd reads every application but cannot reply to each one and does not guarantee access. — [Letterboxd API page (letterboxd.com/api-beta/), indexed Nov 2026](https://letterboxd.com/api-beta/)
- "At this time we are not granting access for data-analysis, visualization or recommendation projects, for LLM or GPT-related use, for private or personal projects", nor for uses that recreate paid-tier features. — [Letterboxd API page, indexed Nov 2026](https://letterboxd.com/api-beta/)
- The help centre says Letterboxd is "working towards the release of a public API" and that developers with a specific project can apply for beta access at api@letterboxd.com. — [Letterboxd Help: "Do you have mobile apps or an API?" (undated)](https://letterboxd.zendesk.com/hc/en-us/articles/15269070369551-Do-you-have-mobile-apps-or-an-API). This wording has been around for years and conflicts in tone with the stricter API page; the API page is the stronger statement of current policy.
- For film metadata (cast, crew, synopsis, posters) Letterboxd points developers to TMDB instead. — [Letterboxd API page](https://letterboxd.com/api-beta/)
- Auth: the API docs say it uses "standard OAuth2 Password, Client Credentials, Authorization Code and Refresh Token" flows. The Password flow is "for first-party use only". The token URL is `https://api.letterboxd.com/api/v0/auth/token`. Scopes include `user` ("Must be a Letterboxd member") and `oauth:refresh`. Multiple scopes are given as a space- or plus-delimited string. — [Letterboxd API docs (api-docs.letterboxd.com)](https://api-docs.letterboxd.com)
- Parameters and endpoints marked "First Party" are only available to Letterboxd's own apps, "due to licensing restrictions". — [Letterboxd API docs](https://api-docs.letterboxd.com), as summarised in search results
- An older community Python wrapper (v0.3.0, May 2020) implemented the password grant (`grant_type=password` to `auth/token`). That was possible when keys were easier to get, and it is outdated. — [letterboxd.readthedocs.io (2020)](https://letterboxd.readthedocs.io/en/latest/_modules/letterboxd/services/auth.html)
- Community experience: an unofficial MCP server notes that approval for private or personal projects is uncertain. — [ashwnn/letterboxd-mcp (GitHub)](https://github.com/ashwnn/letterboxd-mcp). A developer who applied for an Obsidian plugin got no reply and no key, and switched to RSS (a post roughly two years old, so about 2024). — [Medium: "Building a plugin, Letterboxd for Obsidian"](https://fleker.medium.com/building-a-plugin-letterboxd-for-obsidian-4d24a4c2b5cc)
- Another project's tracker has an open item "Request Letterboxd API access for sync back", showing that sync projects still depend on an application. — [YgorPerez/filmes issue #296](https://github.com/YgorPerez/filmes/issues/296)

### Inferences
- A personal Trakt to Letterboxd sync falls squarely into the "private or personal projects" exclusion, so applying is very likely futile. Plan without the API.
- The API docs do describe write endpoints (creating log/diary entries, ratings, likes, watchlist), but the extracts I could reach do not say which scopes or which partner tier grants them. Whether a granted third-party key gets write scopes is decided per application.
- The Password grant (the simple "my own username and password" route a personal script would use) is first-party only. A third-party app would need the Authorization Code flow with an approved client.

### Gaps
- I could not read the exact `POST /log-entries` request schema or the write-related scope names (the docs page could not be fetched). From pre-2026 training knowledge there is a `POST /log-entries` endpoint (LogEntryCreationRequest with film id, diaryDetails such as diaryDate and rewatch, review, tags, rating and like). That is unverified for 2026 and should be treated as such.
- No dated Letterboxd announcement (journal post) of a policy change in 2024–2026 turned up. No Reddit r/Letterboxd threads appeared in the results.

## What does the Letterboxd ToS say about scraping and automation?

### Takeaway
The Terms of Use forbid automated access ("robots, spiders, scrapers", deep-links) and monitoring of the service unless the Terms explicitly allow it. They also forbid recreating paid-account features and building a competing service. HTML scraping, and automating writes through the website (login cookie plus CSRF, or browser automation), breaches the Terms. RSS and the official import/export tools are the sanctioned routes.

### Cited Findings
- The Terms bar collecting data by automated means unless the Terms explicitly authorize it. They name robots, spiders, scrapers and deep-links, and the clause also covers monitoring the service. — [Letterboxd Terms of Use](https://letterboxd.com/legal/terms-of-use/), as quoted in search extracts (Nov 2026)
- The Terms also forbid recreating or reproducing features that are exclusive to paid accounts, and building or operating a competing business. — [Letterboxd Terms of Use](https://letterboxd.com/legal/terms-of-use/)
- One 2026 tutorial cites a "last updated October 2026" date for the Terms. I could not verify that date. — [DEV Community: How to Scrape Letterboxd with Python (2026)](https://dev.to/viktorhendelmann/how-to-scrape-letterboxd-with-python-rss-diaries-film-ratings-watchlists-and-a-member-vs-crowd-5d98)
- In practice the site sits behind Cloudflare WAF, which fingerprints TLS and blocks plain Python clients. One project discarded the cookie+CSRF approach (toggling "watched") as a ToS risk with no documentation. — [andreub/movienight issue #101](https://github.com/andreub/movienight/issues/101)
- The unofficial library letterboxdpy uses `curl_cffi` browser TLS impersonation to get past Cloudflare and automates CSRF handling for authenticated actions (account settings, profile updates). Its diary-write support was not confirmed. — [letterboxdpy docs](https://fastfingertips.github.io/letterboxdpy/). Its users report 403s. — [nmcassa/letterboxdpy issue #191](https://github.com/nmcassa/letterboxdpy/issues/191)
- A Trakt-sync project, mrx-xo/trakt-sync, drives a real Chromium browser with Playwright. It opens the diary modal by clicking its trigger, checks for existing entries to avoid duplicates, and confirms a push by looking for a new row on the film's diary page, because the save request is not visible to Playwright's network events. — [mrx-xo/trakt-sync (GitHub)](https://github.com/mrx-xo/trakt-sync)

### Inferences
- Any automated write (Playwright, or replaying internal web endpoints) is a ToS violation and fragile: it breaks on Cloudflare or UI changes and risks the account. A ToS-clean pipeline is: generate a CSV automatically, then upload it at letterboxd.com/import by hand.
- Reading your own RSS feed is the one automated read channel Letterboxd itself advertises (see below), so polling it is the lowest-risk way to read.

### Gaps
- I did not see the full wording of the Terms, so I cannot say whether RSS polling is explicitly carved out. Letterboxd does advertise RSS as an alternative to the API.

## Exact CSV import format and behaviour (diary vs. just "watched", duplicates, half-star ratings)

### Takeaway
Import accepts a UTF-8, comma-delimited CSV (no space after commas, at most 1 MB per file, header row in every file) with these optional columns in any order: LetterboxdURI, tmdbID, imdbID, Title, Year, Directors, Rating (0.5–5 in half stars), Rating10 (1–10), WatchedDate (YYYY-MM-DD), Rewatch, Tags, Review. A row with a WatchedDate creates a diary entry. A row without one only marks the film watched and/or rated. Re-importing a film with the same WatchedDate as an existing entry updates that entry instead of duplicating it.

### Cited Findings
- Format: a CSV file with UTF-8 encoding supporting a set of column titles "in any order (other column titles are ignored)". Comma-delimited, no space after each comma. — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- Supported columns: LetterboxdURI, tmdbID, imdbID, Title, Year, Directors, Rating, Rating10, WatchedDate, Rewatch, Tags, Review. — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/); same list in [achriom: Trakt to Letterboxd (2026)](https://www.achriom.com/blog/trakt-to-letterboxd/)
- `LetterboxdURI` matches a film or diary entry by its URI. A column titled `url` is accepted for backwards compatibility. Title and Year are fallbacks used when no ID or URI is given. — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- Matching order: tmdbID, then imdbID (a bare number gets `tt` added), then exact title and year when exactly one title fits. — third-party description in [achriom (2026)](https://www.achriom.com/blog/sync-letterboxd-and-trakt/), consistent with the official page
- `Rating`: the official example uses half-star values on the 0.5–5 scale (`Title,Year,Rating` / `Top Gun,1986,5` / `Gremlins,1984,4.5` / `"Paris, Texas",1984,4`). — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- `Rating10`: "Number (optional, integers from 1–10), a rating for the film out of ten (will be converted to 0.5–5 scale)". This maps directly from Trakt's 1–10 scale. — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- `WatchedDate`: "YYYY-MM-DD (optional), creates a Diary Entry for the film on this calendar date". — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- `Rewatch`: "Boolean (optional), if true, sets the rewatch flag on the Diary Entry when WatchedDate is provided". — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- `Tags`: "String (optional), added to Diary Entry when WatchedDate is provided; use commas to delimit multiple tags". — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- `Review`: text or HTML. It is added to the diary entry when WatchedDate is given, otherwise added as a review with no date. — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- No WatchedDate means no diary entry. The film is just marked watched (and rated if a rating is given). — [andreub/movienight issue #101](https://github.com/andreub/movienight/issues/101); [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/)
- Duplicates: importing a film with a WatchedDate that matches an existing diary entry for the same film updates that entry rather than creating a new one. — [Letterboxd: Importing data](https://letterboxd.com/about/importing-data/) (official, per search extract)
- Size: 1 MB per file. Split larger files and include the header row in each one. No per-file film count is stated. — [Letterboxd: Importing your data](https://letterboxd.com/about/importing/). Movary splits its exports at 1,000 rows, which is its own choice, not a Letterboxd rule. — [Movary docs](https://docs.movary.org/features/letterboxd)
- Import targets: your account (diary, watched, ratings), a new or existing list, or your watchlist. — [Letterboxd: Importing your data](https://letterboxd.com/about/importing/)
- Export: a ZIP containing CSVs such as diary.csv (one row per viewing, with watched date), ratings.csv, watched.csv, watchlist.csv and films.csv. A third-party tool reports that diary.csv lacks direct film links, so watched.csv must be joined on. This is not official documentation. — [Movary docs](https://docs.movary.org/features/letterboxd); [achriom: Letterboxd export (2026)](https://www.achriom.com/blog/how-to-export-your-letterboxd-diary/); [pbillinger48/NextMovie PR #35](https://github.com/pbillinger48/NextMovie/pull/35)

### Inferences
- Upserts on (film, WatchedDate) make re-imports idempotent for dated rows. A sync can safely re-upload overlapping windows. The catch: two genuine viewings of the same film on the same day probably collapse into one entry, and a date shifted by a timezone (a play after midnight) creates a second entry instead of updating. — compare [gfitzp/fitzflix issue #381](https://github.com/gfitzp/fitzflix/issues/381) on same-day and after-midnight dedup pitfalls in a third-party importer
- For Trakt to Letterboxd, use one row per Trakt play: `tmdbID, imdbID, Title, Year, WatchedDate (local date), Rating10, Rewatch`, with Rewatch set to true for the second and later plays of a film. Convert Trakt's `watched_at` (UTC) to the user's local calendar date.

### Gaps
- Not confirmed from a primary source: whether a dateless re-import overwrites an existing rating, whether an empty Rating cell clears a rating, the behaviour of non-integer Rating10 values, and the import limit for "Likes" (no Like column is documented).
- There is no documented way to trigger the importer programmatically. It is a web upload form behind login.

## What does the RSS feed contain, and how many entries?

### Takeaway
`letterboxd.com/<user>/rss/` (trailing slash required) is a public feed of recent diary entries, reviews and lists. Diary items carry Letterboxd-namespace fields (watchedDate, rewatch, memberRating 0.5–5, memberLike, filmTitle, filmYear) plus `tmdb:movieId`, which is enough to read a diary into Trakt. It is a rolling window, not full history: reports say about 50 diary items (plus up to 50 list items, about 100 items in total). Watchlist and list RSS return 403.

### Cited Findings
- Letterboxd itself says every member profile has an RSS feed of new diary entries, reviews and lists, offered as an alternative to the API. — [Letterboxd API page](https://letterboxd.com/api-beta/)
- Feed at `letterboxd.com/<username>/rss/`. Without the trailing slash it returns a 302. Item fields include watched date, rating, rewatch and like flags, film title and year, and `tmdb:movieId`. — [DEV Community (2026)](https://dev.to/viktorhendelmann/how-to-scrape-letterboxd-with-python-rss-diaries-film-ratings-watchlists-and-a-member-vs-crowd-5d98)
- A sample item shows `letterboxd:memberRating` with values such as 4.0 (2020). — [Raymond Camden (2020-08-04)](https://www.raymondcamden.com/2020/08/04/sharing-your-movies-with-pipedream-and-letterboxd)
- Size: "mixes up to 50 lists in with 50 diary entries". — [DEV Community (2026)](https://dev.to/viktorhendelmann/how-to-scrape-letterboxd-with-python-rss-diaries-film-ratings-watchlists-and-a-member-vs-crowd-5d98). The feed returns 100 items mixing watches, reviews and lists. — [AtelierSuite/Reader issue #401](https://github.com/AtelierSuite/Reader/issues/401). About the 50 most recent diary items. — [Apify letterboxd-scraper](https://apify.com/ninhothedev/letterboxd-scraper). An older npm package says 20, which is probably an older feed size. — [zoetrope69/letterboxd (npm, older)](https://npmjs.com/package/letterboxd)
- `/watchlist/rss/` and `/list/<slug>/rss/` return 403. — [AtelierSuite/Reader issue #401](https://github.com/AtelierSuite/Reader/issues/401)

### Inferences
- RSS can only read recent diary entries. It cannot see dateless "watched" marks, the watchlist, full history, or (for a feed's public nature) private content. To backfill, use the CSV export once, then poll RSS often enough (for example daily) that fewer than about 50 entries are logged between polls.
- RSS has no pagination, so a missed window means lost entries. Polling frequency is the safeguard.

### Gaps
- No official spec of the feed fields or size. Counts come from third-party observation (20/50/100, conflicting). The exact number should be checked by fetching a live feed and counting `<item>` elements. This was not possible from this session.
