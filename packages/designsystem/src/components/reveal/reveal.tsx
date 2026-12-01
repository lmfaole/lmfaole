import * as React from "react"

type Tag = "div" | "ul"

/**
 * One block rising into place when it first shows. Movement only, no fade.
 * Use it once per mount for a block the page arrives on, never for content
 * that changes on a refetch, a sort or a filter (the guide «Foundations / Motion»).
 */
export function Reveal({
  as = "div",
  children,
}: {
  /** The element it is: `ul` where the block is a list. */
  as?: Tag
  /** The block that rises. */
  children?: React.ReactNode
}) {
  return React.createElement(as, { className: "motion-reveal" }, children)
}

/**
 * A list or grid whose children rise in one after the other, six steps at
 * most. The same rules as `Reveal`: the first view only.
 */
export function Stagger({
  as = "div",
  children,
}: {
  /** The element it is: `ul` for a list, its children then `li`s. */
  as?: Tag
  /** The things that rise in turn, in order. */
  children?: React.ReactNode
}) {
  return React.createElement(as, { className: "motion-stagger" }, children)
}
