import assert from "node:assert/strict"
import { test } from "node:test"

import { importFiles, importRows, parseCsv, parseDiaryCsv, type TraktPlay } from "./csv.ts"

const at = (isoTime: string): number => Date.parse(isoTime) / 1000
const play = (isoTime: string, tmdbId: number | null, title = "Film", year: number | null = 2020): TraktPlay => ({ watchedAt: at(isoTime), tmdbId, imdbId: tmdbId === null ? null : `tt${tmdbId}`, title, year })

test("Trakt's plays become rows by Oslo's day, a second play of a film is a rewatch, and what the diary has within a day is left out", () => {
  const rows = importRows(
    [play("2026-03-01T20:00:00Z", 1, "Heat", 1995), play("2026-11-27T23:30:00Z", 1, "Heat", 1995), play("2026-05-01T20:00:00Z", 2, "Alien", 1979), play("2026-06-01T20:00:00Z", null, "Ran", 1985)],
    [
      { watchedOn: "2026-05-02", tmdbId: 2, title: "Alien", year: 1979 },
      { watchedOn: "2026-06-01", tmdbId: null, title: "ran", year: 1985 },
    ],
    null,
  )
  assert.deepEqual(rows, [
    { tmdbId: 1, imdbId: "tt1", title: "Heat", year: 1995, watchedOn: "2026-03-01", rewatch: false, rating10: null },
    { tmdbId: 1, imdbId: "tt1", title: "Heat", year: 1995, watchedOn: "2026-11-28", rewatch: true, rating10: null },
  ])
})

test("two plays on one day are one row, --from leaves out what is older (but it still counts for a rewatch), and a rating goes on the film's last row", () => {
  const rows = importRows([play("2026-01-01T18:00:00Z", 1), play("2026-01-01T21:00:00Z", 1), play("2026-02-01T20:00:00Z", 1), play("2026-02-03T20:00:00Z", 1)], [], new Map([[1, 8]]), "2026-02-01")
  assert.deepEqual(
    rows.map((row) => [row.watchedOn, row.rewatch, row.rating10]),
    [
      ["2026-02-01", true, null],
      ["2026-02-03", true, 8],
    ],
  )
})

test("the CSV has Letterboxd's columns, quotes what needs it, and is split into files under the size", () => {
  const rows = importRows([play("2026-01-01T20:00:00Z", 1, 'Crouching Tiger, "Hidden" Dragon', 2000), play("2026-01-02T20:00:00Z", 2, "Alien", 1979)], [], new Map([[2, 9]]))
  assert.deepEqual(importFiles(rows, true), ['tmdbID,imdbID,Title,Year,WatchedDate,Rewatch,Rating10\n1,tt1,"Crouching Tiger, ""Hidden"" Dragon",2000,2026-01-01,false,\n2,tt2,Alien,1979,2026-01-02,false,9\n'])
  const split = importFiles(rows, false, 90)
  assert.equal(split.length, 2)
  assert.ok(split.every((file) => file.startsWith("tmdbID,imdbID,Title,Year,WatchedDate,Rewatch\n")))
})

test("a Letterboxd export's diary.csv is read by its columns, quotes and all", () => {
  assert.deepEqual(parseCsv('a,"b,c"\r\n"d ""e""",f\n'), [
    ["a", "b,c"],
    ['d "e"', "f"],
  ])
  const diary = "﻿Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2026-01-02,\"Crouching Tiger, Hidden Dragon\",2000,https://boxd.it/x,4,,,2026-01-01\n2026-01-03,Bad,,,,,,\n"
  assert.deepEqual(parseDiaryCsv(diary), [{ watchedOn: "2026-01-01", tmdbId: null, title: "Crouching Tiger, Hidden Dragon", year: 2000 }])
  assert.throws(() => parseDiaryCsv("Title,Year\n"), /diary\.csv/)
})
