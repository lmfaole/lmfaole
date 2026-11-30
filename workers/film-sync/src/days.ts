/** Days as the owner lives them (Europe/Oslo): Letterboxd has only the day of a watch, Trakt a moment in UTC, and the two are the same watch when the
 *  same film falls within a day of each other (a film that ends after midnight, a log the next morning). Pure. */

const ZONE = "Europe/Oslo"
const DAY = 86_400

const parts = (at: number): Record<string, string> =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(at * 1000))
      .map((part) => [part.type, part.value]),
  )

/** The day (`YYYY-MM-DD`) in Oslo of a moment in seconds since 1970. */
export function osloDay(at: number): string {
  const { year, month, day } = parts(at)
  return `${year}-${month}-${day}`
}

/** Days since 1970 of a `YYYY-MM-DD`, to tell how far apart two days are. */
export const dayNumber = (day: string): number => Math.round(Date.parse(`${day}T00:00:00Z`) / 1000 / DAY)

/** Whether two days are at most one day apart. */
export const near = (a: string, b: string): boolean => Math.abs(dayNumber(a) - dayNumber(b)) <= 1

/** 20:00 in Oslo on a day, in seconds since 1970: the time given to a watch that has only its day (an evening is when most films are seen). */
export function eveningInOslo(day: string): number {
  // 19:00 UTC is 20:00 in winter (UTC+1); in summer (UTC+2) it is 21:00, and an hour earlier is right.
  const guess = Date.parse(`${day}T19:00:00Z`) / 1000
  return parts(guess)["hour"] === "21" ? guess - 3600 : guess
}

export const iso = (at: number): string => new Date(at * 1000).toISOString().replace(".000Z", "Z")
