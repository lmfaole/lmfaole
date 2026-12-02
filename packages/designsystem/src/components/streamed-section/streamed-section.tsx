import { Suspense, type ReactNode } from "react"

import type { IconName } from "../../lib/icons"
import { SectionSkeleton } from "../section-skeleton/section-skeleton"

/**
 * A part of a page that arrives on its own while the rest is already shown: the server sends the frame and a skeleton at the part's final
 * height, then the part replaces it. Put one around each source that is slow, so the slowest never holds the page back. A source that can
 * fail returns its failure as a value and shows its own `ErrorMessage` (never a thrown error that takes the page down), and a part that
 * is already on screen stays there while it is renewed. The fallback is never `null`: an empty place makes the page jump.
 */
export function StreamedSection({
  title,
  icon,
  lines,
  children,
}: {
  /** The title of the `PageSection` that arrives, and its icon: the skeleton shows them where they will stand. */
  title: string
  /** The section's icon, shown in the skeleton beside the title. */
  icon: IconName
  /** How many lines the skeleton holds, so it is as high as the part that replaces it. */
  lines?: number
  /** The part that is waited for, usually an async server component that renders the `PageSection`. */
  children: ReactNode
}) {
  return <Suspense fallback={<SectionSkeleton title={title} icon={icon} {...(lines === undefined ? {} : { lines })} />}>{children}</Suspense>
}
