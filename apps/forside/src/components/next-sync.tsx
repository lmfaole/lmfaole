// The next time a source is fetched, worked out with the reader's clock: nothing before the page has mounted, so the first
// render is the same on the server and in the browser, and a reader without scripts sees the rhythm beside it.
import { useSyncExternalStore } from 'react'

import { describeNext, nextRun, type Schedule } from '../lib/next-sync'

/** The reader's clock, read the first time the browser asks, and the same for the rest of the page's life. */
let readAt: Date | null = null
const clock = (): Date => (readAt ??= new Date())
/** The server, and the browser while it hydrates, have no clock. */
const noClock = (): null => null
/** The clock is read once; nothing tells of a change to it. */
const noChange = (): (() => void) => () => {}

/** The reader's clock, read once after the page has mounted; none before. */
export function useNow(): Date | null {
  return useSyncExternalStore(noChange, clock, noClock)
}

/** The time of the next fetch of a schedule, «i morgen 04:00»; a dash for a source asked only when a page is shown, and nothing before the clock is read. */
export function nextText(schedule: Schedule | null, now: Date | null): string | null {
  if (schedule === null) return '–'
  return now === null ? null : describeNext(nextRun(schedule, now), now)
}

/** The nearest next time of several schedules, with the instant for ordering; none before the clock is read. */
export function nearest(schedules: readonly Schedule[], now: Date | null): { text: string | null; at: number } {
  if (now === null || schedules.length === 0) return { text: schedules.length === 0 ? '–' : null, at: Infinity }
  const next = schedules.map((schedule) => nextRun(schedule, now)).reduce((first, time) => (time < first ? time : first))
  return { text: describeNext(next, now), at: next.getTime() }
}
