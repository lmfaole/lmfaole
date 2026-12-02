import type { ReactNode } from "react"

/**
 * The two parts of a documented example, shared by `Playground` and `CodeExample` so the two look alike on one page: the frame an example
 * is drawn in, and the block of its code. Not an export of the package: an app shows no code.
 */

/** The frame an example is drawn in: the page's background, a border, the example in its middle. */
export function SpecimenFrame({
  children,
}: {
  /** The example itself. */
  children: ReactNode
}) {
  return <div className="border-border bg-background flex min-h-40 min-w-0 items-center justify-center rounded-xl border p-6">{children}</div>
}

/**
 * The code of an example, as `Prose` draws a block of code, named «Kode». A long line scrolls inside the box, so the box is reached with Tab
 * and scrolled with the arrows.
 */
export function CodeBlock({
  code,
}: {
  /** The code, as it is written. */
  code: string
}) {
  return (
    <figure className="grid gap-1">
      <figcaption className="text-sm font-semibold">Kode</figcaption>
      <pre tabIndex={0} className="bg-muted overflow-x-auto rounded-lg p-4 font-mono text-sm leading-relaxed">
        <code>{code}</code>
      </pre>
    </figure>
  )
}
