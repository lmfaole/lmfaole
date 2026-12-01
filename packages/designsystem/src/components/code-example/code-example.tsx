import type { ReactNode } from "react"

import { CodeBlock, SpecimenFrame } from "../internal/specimen"

/**
 * One fixed example of a component and the code that draws it, the code under the example: what the documentation portal shows for each
 * of a component's stories, after its `Playground`. It is drawn on the server and needs nothing in the browser, so a page of twenty
 * examples costs no script. The code is the reader's to copy, written as an app writes it (`withArgs`, `jsxOf` in `lib/playground`).
 */
export function CodeExample({
  code,
  children,
}: {
  /** The code that draws the example, as an app writes it. */
  code: string
  /** The example itself. */
  children: ReactNode
}) {
  return (
    <div className="grid gap-4">
      <SpecimenFrame>{children}</SpecimenFrame>
      <CodeBlock code={code} />
    </div>
  )
}
