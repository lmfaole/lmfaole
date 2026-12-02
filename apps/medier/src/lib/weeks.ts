/**
 * The weeks of the old weekly pages (`/musikk/uke/2026-47/`, which now lead to the month the week begins in, `media.ts`), and Oslo's calendar for the months: ISO weeks (Monday to Sunday, week 1 is the one with the year's first Thursday), counted in Oslo time. A week is a half-open range of seconds, `[start, end)`, from
 * Monday 00:00 in Oslo to the next Monday 00:00, so the week that has summer time begin or end is an hour short or long and nothing falls in two weeks or none. Pure, so a test pins it.
 */

export const ZONE = 'Europe/Oslo'
const DAY = 86_400_000

export interface Week {
  /** `2026-47`: the ISO year and the week, in the address. */
  readonly id: string
  readonly year: number
  readonly number: number
  /** Unix seconds: the week begins at this moment. */
  readonly start: number
  /** Unix seconds: the next week begins at this moment (the week does not include it). */
  readonly end: number
  /** The calendar dates of its Monday and its Sunday, `YYYY-MM-DD`. */
  readonly monday: string
  readonly sunday: string
}

const PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  weekday: 'short',
})
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface Wall {
  year: number
  month: number
  day: number
  hour: number
  /** Monday is 0. */
  weekday: number
}

/** What the clock and the calendar of Oslo say at a moment. */
function wall(ms: number): Wall {
  const parts = Object.fromEntries(PARTS.formatToParts(new Date(ms)).map((part) => [part.type, part.value]))
  return {
    year: Number(parts['year']),
    month: Number(parts['month']),
    day: Number(parts['day']),
    hour: Number(parts['hour']) % 24,
    weekday: WEEKDAYS.indexOf(parts['weekday'] ?? ''),
  }
}

/** How many milliseconds Oslo is ahead of UTC at a moment (an hour, or two in summer). */
function offset(ms: number): number {
  const w = wall(ms)
  const second = Math.floor(ms / 1000) % 60
  const minute = Math.floor(ms / 60_000) % 60
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, minute, second) - Math.floor(ms / 1000) * 1000
}

/** The moment, in unix seconds, that a calendar date begins in Oslo. Midnight is never in the hour that summer time skips or repeats, so the guess is corrected once. */
export function osloMidnight(year: number, month: number, day: number): number {
  const utc = Date.UTC(year, month - 1, day)
  return (utc - offset(utc - offset(utc))) / 1000
}

const iso = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

/** The year, month and day of a `YYYY-MM-DD` date (every date here is made by `iso`, so all three are there). */
function partsOf(date: string): [number, number, number] {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number)
  return [year, month, day]
}

/** The Monday of week 1 of an ISO year, as UTC milliseconds of that calendar date: the week with 4 January in it. */
function firstMonday(year: number): number {
  const jan4 = Date.UTC(year, 0, 4)
  return jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY
}

/** The week of a calendar date (no time zone: the date is the date). */
function weekOfDate(year: number, month: number, day: number): Week {
  const date = Date.UTC(year, month - 1, day)
  const monday = date - ((new Date(date).getUTCDay() + 6) % 7) * DAY
  const thursday = monday + 3 * DAY
  const weekYear = new Date(thursday).getUTCFullYear()
  return build(weekYear, 1 + Math.round((monday - firstMonday(weekYear)) / (7 * DAY)))
}

function build(year: number, number: number): Week {
  const monday = firstMonday(year) + (number - 1) * 7 * DAY
  const [y, m, d] = partsOf(iso(monday))
  const [ny, nm, nd] = partsOf(iso(monday + 7 * DAY))
  return {
    id: `${year}-${String(number).padStart(2, '0')}`,
    year,
    number,
    start: osloMidnight(y, m, d),
    end: osloMidnight(ny, nm, nd),
    monday: iso(monday),
    sunday: iso(monday + 6 * DAY),
  }
}

/** The week with an id like `2026-47`, or `null` for anything that is no week (week 53 in a year that has 52, week 0, a made-up year). */
export function parseWeek(id: string): Week | null {
  const match = /^(\d{4})-(\d{2})$/u.exec(id)
  if (match === null) return null
  const week = build(Number(match[1]), Number(match[2]))
  return week.number >= 1 && weekOfDate(...partsOf(week.monday)).id === week.id ? week : null
}

/** The calendar date a moment is on in Oslo. */
export function dateAt(ms: number): { year: number; month: number; day: number } {
  const w = wall(ms)
  return { year: w.year, month: w.month, day: w.day }
}

/** The week a moment is in, by the calendar of Oslo. */
export function weekAt(ms: number): Week {
  const w = wall(ms)
  return weekOfDate(w.year, w.month, w.day)
}
