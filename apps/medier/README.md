# medier

Musikk, film, TV og spill i én strøm: en side på Cloudflare Workers, <https://lmfaole.party/medier/>, laget med designsystemet
[`@lmfaole/designsystem`](https://github.com/lmfaole/lmfaole/tree/main/packages/designsystem).

## How it works

- **One page, one stream.** `/medier/` is everything heard, watched and played in a month, newest first, as the design system's `Timeline`: a heading
  for each day, one line for each play, viewing or session of play, and a run of one album or one show folded («Vis 9 spor til»). Each line links out to
  where it came from: a song to Last.fm, a film or an episode to Trakt, a diary entry to Letterboxd, a game to Steam's store or RetroAchievements. There
  is no page of our own for anything: an artist, an album, a film, a person or a game has more on the service than a page here could say, so the line is
  the link. Besides it there are only `404.astro` and `offline.astro`.
- **The address is the view** (`src/lib/stream.ts`). `?for=2026-11` is the month (a calendar month in Oslo, `src/lib/months.ts`), this month without it;
  `?type=musikk|film|tv|spill` narrows it to one kind (`FilterChips`, links, no script). At the foot, `Pager` goes to the month before and, but for this
  month, the one after: a month is the stream's natural group, so there is no «page 2» and no endless scroll. A month that is no month or has not begun,
  or a kind there is none of, is the 404. A month with nothing of the kind is `EmptyState reason="nothing-yet"` («Ingen filmer ennå»).
- **Only D1** (`src/lib/stored.ts`, `src/lib/runtime.ts`). The site reads the activity Worker's databases (`workers/activity`, which copies
  ListenBrainz's listens, Trakt's history, Letterboxd's diary and Steam's and RetroAchievements' play every three hours) and asks nothing outside
  Cloudflare: no key, no relay, no source called when a page is drawn. The stream is as fresh as the activity Worker's last run, up to three hours
  behind, on purpose. Four queries in three round trips (a batch per database), each bound to the month and capped (1 000 listens, 300 Trakt entries,
  300 diary entries, 200 sessions), and only the database a kind needs is asked:

  | Database | Query | The link out | The picture |
  | --- | --- | --- | --- |
  | `MUSIC` | `listens` by `listened_at` (the key's order) | `last.fm/music/<artist>/_/<song>` | the Cover Art Archive's cover by `release_mbid` |
  | `WATCHING` | `watches` (Trakt's slug from `raw`) and `letterboxd` (by `watched_on`, a day) | `trakt.tv/movies/…`, `/shows/…/seasons/…/episodes/…`, or the diary entry's `link` | Letterboxd's `poster` |
  | `GAMES` | the `sessions` view by `last_seen`, with the game's name | `store.steampowered.com/app/<id>/`, `retroachievements.org/game/<id>` | Steam's header from its CDN, by the app id |

  A picture is only one D1 already points to: a film or an episode from Trakt alone, and a RetroAchievements game, keep an empty frame of their shape,
  so the words of every line start at the same place (`TimelineEvent.picture`, design system 10.3.0). A film in Trakt's history and Letterboxd's diary
  on the same day in Oslo (by TMDB's id) is one line, Letterboxd's (its poster, its link, its stars), at Trakt's minute. A session from
  RetroAchievements has no length (the service does not count minutes). A database that is not bound, has no tables yet or cannot answer gives no
  lines and the others still show (`readOr` of `@lmfaole/web/d1` logs anything but a missing table). The tables are the activity Worker's: what the
  owner logged by hand (`film_log`, `tv_log`, `loves`, `ratings`, the dumps) stays there, not shown here.
- **Old addresses** (`src/lib/media.ts`, `src/middleware.ts`): every page of before leads to the stream in one 301: a medium's pages to its kind
  (`/musikk/…` → `?type=musikk`), a month's to that month (`/film/maned/2026-10/` → `?for=2026-10&type=film`), a week's to the month its Monday is in,
  the shared `/historikk/`, `/uke/…` and `/maned/…` of before to the music's, and a person or film and TV together (`/film-og-tv/…`) to every kind.
- **The same for every visitor.** No cookie is read, no form, no settings: a page that went well is kept a minute at the edge, one copy per address with
  its query (`src/lib/page-cache.ts`, `pageCache` of `@lmfaole/web/middleware`), and a visitor gets 60 pages a minute (`LIMITER`, `src/lib/guard.ts`).
  Text on screen is neutral bokmål: no «du», no first person, not the owner's name.
- **Shared with the other Astro apps** (`packages/web`, `@lmfaole/web`): the Astro config, the page cache's middleware, D1 reading, `secure`, the
  stylesheet, the tsconfig, the document and the 404 (`document.astro`/`not-found.astro`, with medier's brand and head through `attributes` and the
  slot `head`). What is medier's own (the stream, the old addresses, the CSP with analytics) stays in `src/lib/`.

## Cloudflare

- **D1**, read only: `MUSIC` → `music`, `WATCHING` → `watching`, `GAMES` → `gameplay`, the activity Worker's databases (the same `database_id`s as
  `workers/activity/wrangler.jsonc`; their migrations are its, never run from here). The deploy token must be allowed to bind them.
- **A rate limit**, `LIMITER` (namespace 1101): 60 pages a minute for an address.
- **Web Analytics** (`CF_BEACON_TOKEN`, the one `var`, empty until set; the token is public, it is in every page). The layout draws the design system's
  `WebAnalytics` on the server, as a plain script tag; nothing without a token, or on the page made ahead of time (`/offline/`). The
  Content-Security-Policy (`src/lib/guard.ts`) allows scripts only from the site and the beacon, and connections only to the site and where the beacon
  reports (`WEB_ANALYTICS_CSP`); pictures are not limited (they are the Cover Art Archive's, Letterboxd's and Steam's own).
- **Not used, on purpose:** no service binding, no secret of the Worker, no KV, no Cron Trigger of its own (the activity Worker's cron fills D1), no
  Image Transformations (a row draws a picture at 40 pixels, and the sources' own sizes are small enough), no Workers AI.

## Installed app (PWA)

The site installs on a phone or a computer and opens without the browser around it. `public/manifest.webmanifest` is the identity (`id`, `start_url` and
scope `/medier/`, never changed once installed; the brand's amber as `theme_color`, the dark page as `background_color`, `any` and `maskable` icons at 192
and 512), and `public/sw.js` the service worker: a page from the network first, with the last copy of each page (the forty last, kept by address with the
query, so a month and a kind are each a copy) when there is no network, then the stream's front page, then `/medier/offline/`; the built files and icons
from the cache. It is registered at `/medier/sw.js` with the scope `/medier/`, touches nothing outside it, and of the origin's caches only ever deletes its
own (`medier-…`). Nothing from another site is kept, a redirect or an error is never kept as a page, and a new version waits until the app is closed (no
`skipWaiting`) and then deletes the old caches: change `VERSION` in `sw.js` to make one (v8: the pages of before the stream). `ConnectionBanner` says so
when the device is offline. `InstallOffer` (`src/components/install-offer.tsx`) offers to install once, in the design system's `seen` cookie under
`/medier/`, read only in the browser. `src/pwa.test.ts` pins the manifest and runs the worker against a cache and a network of its own.

## Brand

Medier is one of the lmfaole family (design system, «Foundations / Brand», and the skill `designsystem-brand`), endorsed: «Medier · lmfaole». Its hue is
**amber** (`data-brand="amber"` on `<html>`, in `src/layouts/page.astro` and `src/pages/404.astro`) and its glyph **`play`**; the hue is only where the
design system's components put it (the current filter, the focus ring). Never in the content or around a cover. The icons (`public/favicon.svg`,
`public/favicon.png`, `public/apple-touch-icon.png`, `public/icons/amber/`) are drawn by `npm run icons` (`designsystem-app-icons --hue amber --glyph play
--out public/icons/amber`). `theme-color` is the amber of each scheme (`#9c640d` light, `#c6811c` dark), the manifest's `theme_color` the light one.
Motion and haptics are the design system's, nothing of our own: a change of page is the browser's own view transition (`transitionAttributes()`), and
`listenForHaptics()` runs once in the layout. Under reduced motion everything stands still.

- **Purpose:** show what has been listened to, watched and played, and find the way to it on the service that has it.
- **Personality:** warm, not cute; curious, not nosy; quiet, not cold.
- **Voice:** plain bokmål, neutral (no «du», no «jeg», not the owner's name), short sentences, no exclamation marks.
- **Do:** let the cover lead; link out rather than copy. **Don't:** tint covers or a source's logo amber; write a brand colour of our own.

## Set up once

1. **Cloudflare.** A Cloudflare API token that may edit Workers (and bind D1), and the account id, as GitHub Actions secrets of this repository:
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (`npm run settings:push -- <env file>`, or Settings → Secrets and variables → Actions). They are
   the only settings (`src/lib/settings.ts`). A push to `main` then deploys the site (`.github/workflows/medier.yml` at the repository's root, the steps
   of `astro-app.yml`).
2. **The address.** Astro's `base` is `/medier` (`astro.config.ts`) and the Worker has the zone route `lmfaole.party/medier*` (`wrangler.jsonc`), on the
   origin it shares with the other apps (`/`, `/start`, `/cv`, `/design/`). Everything of the site is under `/medier/`: its pages, the built files, the
   one cookie (`seen`), the service worker and the manifest.
3. **The data** is the activity Worker's (`workers/activity`): set it up there.

## Work on it

```sh
npm install                      # at the repository's root
npm test && npm run typecheck    # the stream's, the queries' and the old addresses' tests (the queries against the activity Worker's migrations), and the types
npm run dev                      # http://localhost:4321/medier/ (no D1 bound: every month is empty)
npm run preview                  # the built Worker as it runs on Cloudflare, with local D1 (empty until filled, below)
npm run deploy                   # from here, instead of from the workflow
npm run skills                   # the design system's skills, after a change to them
```

`npm run preview` reads local copies of the databases. `npx wrangler d1 export <name> --remote --output <file>` and
`npx wrangler d1 execute <name> --local --file <file>` (for `music`, `watching` and `gameplay`) give it the real ones; the activity Worker's migrations
with a few rows of your own give it a made-up month.
