/**
 * Trakt → Letterboxd, the only way Letterboxd allows: a CSV for its importer (letterboxd.com/import), uploaded by hand. One row per film play on
 * Trakt, with the TMDB and IMDb id (Letterboxd matches by them first), the day in Oslo and whether it is a rewatch. A play Letterboxd has already
 * (the same film within a day in the diary: the RSS-fed `letterboxd` table, or the diary.csv of a Letterboxd export) is left out, so neither a
 * Letterboxd entry Trakt got from film-sync nor one that was always on both comes back as a second entry. Ratings are left out unless asked for:
 * an imported rating replaces the one on Letterboxd, and the import cannot be undone. Pure.
 */

import { near, osloDay } from "./days.ts"

export interface TraktPlay {
  watchedAt: number
  tmdbId: number | null
  imdbId: string | null
  title: string
  year: number | null
}

/** A diary entry Letterboxd has: from the feed (with a TMDB id) or from an export's diary.csv (title and year only). */
export interface DiaryEntry {
  watchedOn: string
  tmdbId: number | null
  title: string
  year: number | null
}

export interface ImportRow {
  tmdbId: number | null
  imdbId: string | null
  title: string
  year: number | null
  watchedOn: string
  rewatch: boolean
  rating10: number | null
}

const name = (title: string, year: number | null): string => `${title.trim().toLowerCase()} (${year ?? "?"})`

/** The rows to import, oldest first. `ratings` (TMDB id → 1–10) is put on each film's last row; `null` leaves ratings out. `from` (`YYYY-MM-DD`) leaves out what is older. */
export function importRows(plays: readonly TraktPlay[], diary: readonly DiaryEntry[], ratings: ReadonlyMap<number, number> | null, from: string | null = null): ImportRow[] {
  const byTmdb = new Map<number, string[]>()
  const byName = new Map<string, string[]>()
  for (const entry of diary) {
    if (entry.tmdbId !== null) byTmdb.set(entry.tmdbId, [...(byTmdb.get(entry.tmdbId) ?? []), entry.watchedOn])
    byName.set(name(entry.title, entry.year), [...(byName.get(name(entry.title, entry.year)) ?? []), entry.watchedOn])
  }
  const film = (play: TraktPlay): string => (play.tmdbId !== null ? `tmdb:${play.tmdbId}` : play.imdbId !== null ? `imdb:${play.imdbId}` : name(play.title, play.year))
  const seen = new Set<string>()
  const lastDay = new Map<string, string>()
  const rows: ImportRow[] = []
  for (const play of plays.toSorted((a, b) => a.watchedAt - b.watchedAt)) {
    const day = osloDay(play.watchedAt)
    const key = film(play)
    const rewatch = seen.has(key)
    seen.add(key)
    if (from !== null && day < from) continue
    const days = [...(play.tmdbId === null ? [] : (byTmdb.get(play.tmdbId) ?? [])), ...(byName.get(name(play.title, play.year)) ?? [])]
    if (days.some((known) => near(known, day))) continue
    // Two plays of a film on one day are one entry to Letterboxd (it matches an import by film and day).
    if (lastDay.get(key) === day) continue
    lastDay.set(key, day)
    rows.push({ tmdbId: play.tmdbId, imdbId: play.imdbId, title: play.title, year: play.year, watchedOn: day, rewatch, rating10: null })
  }
  if (ratings !== null) {
    for (const [tmdbId, rating] of ratings) {
      const last = rows.findLast((row) => row.tmdbId === tmdbId)
      if (last !== undefined) last.rating10 = rating
    }
  }
  return rows
}

const field = (value: string | number | null): string => {
  const text = value === null ? "" : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** The rows as Letterboxd's import CSV, in files of at most `maxBytes` (Letterboxd takes 1 MB a file), each with the header. */
export function importFiles(rows: readonly ImportRow[], withRatings: boolean, maxBytes = 1_000_000): string[] {
  const header = ["tmdbID", "imdbID", "Title", "Year", "WatchedDate", "Rewatch", ...(withRatings ? ["Rating10"] : [])].join(",")
  const files: string[] = []
  let current: string[] = []
  let size = header.length + 1
  for (const row of rows) {
    const values = [row.tmdbId, row.imdbId, row.title, row.year, row.watchedOn, row.rewatch ? "true" : "false", ...(withRatings ? [row.rating10] : [])]
    const line = values.map(field).join(",")
    const bytes = new TextEncoder().encode(line).length + 1
    if (current.length > 0 && size + bytes > maxBytes) {
      files.push(`${[header, ...current].join("\n")}\n`)
      current = []
      size = header.length + 1
    }
    current.push(line)
    size += bytes
  }
  if (current.length > 0) files.push(`${[header, ...current].join("\n")}\n`)
  return files
}

/** A CSV file as rows of fields (quotes as RFC 4180: `""` is a quote inside a quoted field, which may hold commas and line breaks). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let value = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        value += '"'
        i++
      } else if (char === '"') quoted = false
      else value += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      row.push(value)
      value = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++
      row.push(value)
      rows.push(row)
      row = []
      value = ""
    } else value += char
  }
  if (value !== "" || row.length > 0) rows.push([...row, value])
  return rows.filter((r) => r.some((cell) => cell !== ""))
}

/** The entries of a Letterboxd export's diary.csv (`Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date`): the day watched, the title and the year. */
export function parseDiaryCsv(text: string): DiaryEntry[] {
  const [head = [], ...rows] = parseCsv(text.replace(/^﻿/, ""))
  const at = (column: string): number => head.indexOf(column)
  const [nameAt, yearAt, watchedAt] = [at("Name"), at("Year"), at("Watched Date")]
  if (nameAt < 0 || watchedAt < 0) throw new Error("not a Letterboxd diary.csv: it has no Name or Watched Date column")
  return rows.flatMap((row) => {
    const watchedOn = row[watchedAt] ?? ""
    const title = row[nameAt] ?? ""
    if (!/^\d{4}-\d{2}-\d{2}$/.test(watchedOn) || title === "") return []
    const year = Number(row[yearAt] ?? "")
    return [{ watchedOn, tmdbId: null, title, year: Number.isInteger(year) && year > 0 ? year : null }]
  })
}
