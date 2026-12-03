import { Badge } from "../badge/badge"
import { isNew } from "../../lib/onboarding"

/**
 * «Nytt» beside something that has just come (a page in the navigation, a section) for a while: until `until`. `now` is passed in, as
 * for `Time`, so the server and the browser agree. Nothing is drawn when it is no longer new. Once the reader has seen it (the `seen`
 * cookie, read with `isSeen`; `markSeen` from `lib/onboarding-client` on the new page records it), leave the badge out.
 */
export function NewBadge({
  until,
  now,
}: {
  /** The moment it stops being new (an ISO time). */
  until: string
  /** The time it is now, given by the page so the server and the browser agree. */
  now: string
}) {
  if (!isNew(until, now)) return null
  return (
    <Badge icon="new" tone="default">
      Nytt
    </Badge>
  )
}
