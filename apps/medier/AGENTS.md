# AGENTS.md

A public site on Cloudflare Workers: never commit a key or a token. Every setting is listed once in `src/lib/settings.ts` (the repository's two secrets for the deploy;
`npm run settings:push` sets them). Kept small on purpose; read `README.md` first.

- UI follows the design system's skills in `.claude/skills/` (`npm run skills`, checked in CI): components and tokens only, no `className`,
  `style` or stylesheet of our own, Norwegian bokmål on screen, run `designsystem-review` before calling UI work done. Motion and haptics too: brand motion only through the design system's
  signature parts, page changes by `transitionAttributes()` on `<html>`, buzzes by `data-haptic` or the components
  (README, «Brand»); no animation, duration or vibration of our own.
- Data: the site writes nothing and asks nothing outside Cloudflare. It is a reader of the activity Worker's D1 databases (`MUSIC`, `WATCHING`, `GAMES`), only `SELECT`, never a write or a
  migration: the queries are `src/lib/stored.ts` (named columns, bound to one month, capped, a batch per database, tested against `workers/activity/migrations` with `node:sqlite`), the Worker's end
  `src/lib/runtime.ts` (`readOr`: a database that cannot answer gives no lines). There is no key, no relay, no source called when a page is drawn, and no secret of the Worker: `src/lib/settings.ts`
  lists only the two Cloudflare secrets the deploy uses. Keep it so: a line that needs more than D1 has is a link out, never a fetch.
- One page: the stream (`src/pages/index.astro`, made by `src/lib/stream.ts`, pure, with a test), and `404.astro` and `offline.astro`. No page of our own for an artist, an album, a film, a
  person or a game, now or later: what a line cannot say, the service it links to says. No Wrapped, no counts, no charts, no «spiller nå». The month and the kind are in the address
  (`?for=2026-11`, `?type=film`); a picture is only one D1 already points to (`TimelineEvent.picture`). An old address leads to the stream with a 301 (`movedTo` in `src/lib/media.ts`).
- What it shares with the other Astro apps (the Astro config, the page cache's middleware, D1 reading, `secure`, the stylesheet, the tsconfig, the document and the 404: `document.astro`/`not-found.astro`
  with medier's brand and head through `attributes` and the slot `head`) is `packages/web` (`@lmfaole/web`); what is medier's own (the stream, the old addresses, the CSP with analytics) stays in `src/lib/`.
- The site is <https://lmfaole.party/medier/>: Astro's `base` `/medier` and the zone route `lmfaole.party/medier*` (`wrangler.jsonc`), on an origin shared with other apps (`/`, `/jobb/`, `/cv`, `/design/`). Nothing of the site leaves
  `/medier/`: every address of its own through `import.meta.env.BASE_URL` (never a hard-coded `/…`), every cookie with `Path=/medier/` (the install offer's `seen`, `src/components/install-offer.tsx`), the service worker's scope and caches
  (`public/sw.js`, only its own `medier-…` caches), the manifest and `public/_headers`.
- `CF_BEACON_TOKEN` is the one `var` in `wrangler.jsonc`, and the CSP is built in `src/lib/guard.ts` (never loosen it beyond the site and the beacon). See the README's «Cloudflare» for what is deliberately not used.
- The site is public and shows only the owner's data, the same for every visitor: no forms, no settings, and the server never reads a cookie, so a page may be kept in a shared cache (`src/middleware.ts`,
  `src/lib/page-cache.ts`). Text on screen is neutral bokmål: no «du»/«din», no first person, not the owner's name.
- Check before saying done: `npm test`, `npm run typecheck`, `npm run build`, and look at the page in a browser (`npm run dev`, or `npm run preview` for the Worker as it runs), phone width too.

## Git: work on main

- **Everything is committed straight to `main` and pushed.** There are no other branches: no feature branch, no release branch, no pull
  request of our own, not for a large change or a major version either. A change too big for one commit is several commits on `main`, each
  one that builds and passes the tests.
- Start with `git switch main && git pull --rebase`. Before a push, the checks this file names pass (typecheck, tests, build). Push with
  `git push origin main`; when it is refused, `git pull --rebase` and push again. Never `--force`, never rewrite what is pushed.
- A branch that turns up anyway (from a tool, an agent or a bot) is merged into `main` (fast-forward or rebase) and deleted, here and on
  GitHub (`git push origin --delete <branch>`), in the same session.
- The design system is the workspace `packages/designsystem` of this repository (`"@lmfaole/designsystem": "*"`); after a change to its skills, `npm run skills` brings them in step.
