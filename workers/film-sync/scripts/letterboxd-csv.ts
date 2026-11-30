/**
 * `npm run letterboxd-csv -- [--out letterboxd-import] [--diary <diary.csv>] [--from YYYY-MM-DD] [--ratings]`: Trakt's film plays (D1 `watching`,
 * which workers/activity fills) as Letterboxd import CSVs, for letterboxd.com/import by hand. What Letterboxd's diary has (the feed in `letterboxd`,
 * and the diary.csv of a Letterboxd export where it is given) is left out. `--ratings` puts Trakt's ratings in too: on Letterboxd they replace the
 * ones there, and an import cannot be undone, so look at the file first.
 */

import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { parseArgs } from "node:util"

import { importFiles, importRows, parseDiaryCsv, type DiaryEntry, type TraktPlay } from "../src/csv.ts"

const { values } = parseArgs({
  options: { out: { type: "string", default: "letterboxd-import" }, diary: { type: "string" }, from: { type: "string" }, ratings: { type: "boolean", default: false } },
})
if (values.from !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(values.from)) {
  console.error("--from is a day: YYYY-MM-DD")
  process.exit(2)
}

type Row = Record<string, unknown>
const query = (sql: string): Row[] => {
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "watching", "--remote", "--json", "--command", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 256 * 1024 * 1024 })
  return (JSON.parse(out) as { results: Row[] }[]).flatMap((part) => part.results)
}
const number = (value: unknown): number | null => (value === null || value === undefined || value === "" ? null : Number(value))

const plays: TraktPlay[] = query("SELECT watched_at, tmdb_id, imdb_id, title, year FROM watches WHERE type = 'movie'").map((row) => ({
  watchedAt: Number(row["watched_at"]),
  tmdbId: number(row["tmdb_id"]),
  imdbId: typeof row["imdb_id"] === "string" && row["imdb_id"] !== "" ? row["imdb_id"] : null,
  title: String(row["title"]),
  year: number(row["year"]),
}))
const diary: DiaryEntry[] = query("SELECT watched_on, tmdb_id, title, year FROM letterboxd").map((row) => ({
  watchedOn: String(row["watched_on"]),
  tmdbId: number(row["tmdb_id"]),
  title: String(row["title"]),
  year: number(row["year"]),
}))
if (values.diary !== undefined) diary.push(...parseDiaryCsv(readFileSync(values.diary, "utf8")))
const ratings = values.ratings
  ? new Map(
      query("SELECT json_extract(raw, '$.movie.ids.tmdb') AS tmdb_id, rating FROM ratings WHERE type = 'movie'")
        .filter((row) => number(row["tmdb_id"]) !== null)
        .map((row) => [Number(row["tmdb_id"]), Number(row["rating"])] as const),
    )
  : null

const rows = importRows(plays, diary, ratings, values.from ?? null)
const files = importFiles(rows, values.ratings)
mkdirSync(values.out, { recursive: true })
files.forEach((text, i) => writeFileSync(join(values.out, `trakt-${String(i + 1).padStart(2, "0")}.csv`), text))
console.log(`${plays.length} film plays on Trakt, ${diary.length} diary entries on Letterboxd: ${rows.length} rows in ${files.length} files in ${values.out}/`)
if (values.diary === undefined) console.log("Without --diary only the diary entries the feed has shown are left out: give the diary.csv of a Letterboxd export for the rest.")
