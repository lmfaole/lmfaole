/** Puts a Last.fm account's undated scrobbles (sent with seconds since 1970 as their time) into `undated_listens`.
 *  node scripts/undated.ts <source> <user.getrecenttracks page.json…>; running it again changes nothing. */

import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { print } from "@lmfaole/worker/env"
import { at, list, text } from "@lmfaole/worker/json"

const [source, ...files] = process.argv.slice(2)
if (source === undefined || files.length === 0) {
  console.error("usage: node scripts/undated.ts <source> <page.json…>")
  process.exit(2)
}

// Anything before ListenBrainz's earliest allowed time (October 2002) is not a real time.
const EARLIEST = 1033430400
const quote = (value: string | null | undefined): string => (value ? `'${value.replaceAll("'", "''")}'` : "NULL")
const scrobbles = files.flatMap((file) => list(at(JSON.parse(readFileSync(file, "utf8")), "recenttracks", "track")))
const undated = scrobbles.filter((s) => text(at(s, "date", "uts")) !== undefined && Number(at(s, "date", "uts")) < EARLIEST)

const sql = undated
  .map(
    (s) =>
      `INSERT OR IGNORE INTO undated_listens (source, position, artist, track, album, mbid) VALUES (${quote(source)}, ${Number(at(s, "date", "uts"))}, ${quote(text(at(s, "artist", "#text")))}, ${quote(text(at(s, "name")))}, ${quote(text(at(s, "album", "#text")))}, ${quote(text(at(s, "mbid")))});`,
  )
  .join("\n")
const file = join(mkdtempSync(join(tmpdir(), "undated-")), "undated.sql")
writeFileSync(file, sql)
print(`${undated.length} undated scrobbles from ${source}`)
execFileSync("npx", ["wrangler", "d1", "execute", "music", "--remote", "--file", file, "-y"], { stdio: "inherit" })
