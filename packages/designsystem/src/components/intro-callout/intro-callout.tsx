"use client"

import { useId, useState } from "react"

import { Icon } from "../icon/icon"
import { ActionLink } from "../internal/action"
import { Text } from "../text/text"
import { Button } from "../ui/button"
import type { IconName } from "../../lib/icons"
import { markSeen } from "../../lib/onboarding-client"
import type { LinkTo } from "../../lib/vocabulary"

/** Where focus goes when the callout is gone: the page's heading, or its main content. */
const focusPage = (): void => {
  const target = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("h1") ?? document.querySelector<HTMLElement>("main")
  if (target === null) return
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1")
  target.focus({ preventScroll: true })
}

/**
 * A short word about what a page is for, the first time a reader comes: in the flow of the page (not a dialog, nothing over the
 * content), dismissed once and for good. The server leaves it out when `seen` (from the `seen` cookie with `isSeen(seen, id, version)`),
 * so it never flashes; dismissing records `id@version` under `cookiePath` and moves focus to the page's heading. Raise `version` to show
 * a changed intro again. One sentence or two in `description`, and at most one `action` that goes somewhere. Both buttons' targets reach 0.25rem above and
 * below them (2.5rem).
 */
export function IntroCallout({
  id,
  version = 1,
  seen,
  title,
  description,
  icon = "idea",
  action,
  cookiePath,
}: {
  /** The name its dismissal is recorded under in the `seen` cookie. */
  id: string
  /** Which intro this is: raise it to show a changed one again to those who dismissed the old. */
  version?: number
  /** Whether the reader has dismissed it before, read on the server with `isSeen`; nothing is shown when it is. */
  seen: boolean
  /** What the page is, in a few words, first. */
  title: string
  /** What the page is for, in a sentence or two. */
  description: string
  /** The symbol before it; a lightbulb unless the page has a better one. */
  icon?: IconName
  /** The one place to go from it, drawn as the filled action beside «Skjønner». */
  action?: LinkTo
  /** The path the `seen` cookie is written under, the app's own. */
  cookiePath: string
}) {
  const [dismissed, setDismissed] = useState(false)
  const titleId = useId()
  if (seen || dismissed) return null
  return (
    <section aria-labelledby={titleId} className="border-border bg-muted/40 flex items-start gap-3 rounded-lg border p-4">
      <span className="pt-0.5">
        <Icon name={icon} tone="muted" />
      </span>
      <div className="grid min-w-0 flex-1 gap-3">
        <div className="grid gap-1">
          <p id={titleId} className="min-w-0 font-medium [overflow-wrap:anywhere]">
            {title}
          </p>
          <Text role="quiet">{description}</Text>
        </div>
        <div className="flex flex-wrap gap-2">
          {action === undefined ? null : (
            <ActionLink href={action.href} icon={action.icon} look="primary">
              {action.label}
            </ActionLink>
          )}
          <Button
            type="button"
            variant={action === undefined ? "outline" : "ghost"}
            className="relative after:absolute after:inset-x-0 after:-inset-y-1 pointer-coarse:after:-inset-y-1.5 after:content-['']"
            onClick={() => {
              markSeen(id, version, cookiePath)
              setDismissed(true)
              focusPage()
            }}
          >
            Skjønner
          </Button>
        </div>
      </div>
    </section>
  )
}
