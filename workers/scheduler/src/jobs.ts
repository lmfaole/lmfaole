/** Every scheduled job on the account: the Worker (its service binding in wrangler.jsonc) and when, in UTC. The Worker's `scheduled` gets this cron and the tick's time. */

export const JOBS = [
  // ListenBrainz, Last.fm, Steam, RetroAchievements, Trakt, Letterboxd into D1.
  { binding: "ACTIVITY", cron: "0 */3 * * *" },
  // Spotify's new liked songs loved on Last.fm, Mondays.
  { binding: "LIKES_SYNC", cron: "0 5 * * 1" },
  // The new Letterboxd diary entries to Trakt, half an hour after activity has read the feed.
  { binding: "FILM_SYNC", cron: "30 */3 * * *" },
  // The shared sources into the start page's snapshot.
  { binding: "STARTSIDE", cron: "*/15 * * * *" },
  // The owner's public GitHub into site; at 06:15 the Hardcover shelves into library too.
  { binding: "CATALOG", cron: "15 */6 * * *" },
] as const

export type Binding = (typeof JOBS)[number]["binding"]
