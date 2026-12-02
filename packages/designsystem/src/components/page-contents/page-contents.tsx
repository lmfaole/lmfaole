import { useId, type ReactNode } from "react"

/** A section of the page: the `id` of its `h2` and its title. */
export interface ContentsItem {
  /** The `id` of the section's `h2`, which the link goes to. */
  id: string
  /** The section's title, as its heading says it. */
  label: string
}

/**
 * «På denne siden»: the sections of a LONG page as links to their headings, so a reader can see what is in it and go straight to a part
 * (GOV.UK's contents list, Primer's and Carbon's "on this page"). Only links to anchors on the page, never to another page: that is the
 * menu's work (`NavBar`, `SideNav`). The page's `h2`s only; a list of every heading is a second outline of the text.
 *
 * Below 56rem of room it is a short list above the text. From there it is a pane beside the text, 16-20rem, that stays in view while the
 * text scrolls, with the text at its 48rem measure: the numbers of the detail page (`LAYOUT_REM`), so it is used in `PageLayout width="pane"`.
 * A page of fewer than three sections needs no contents, and gets the text alone.
 */
export function PageContents({
  items,
  children,
}: {
  /** The page's sections, in order. */
  items: readonly ContentsItem[]
  /** The text. */
  children: ReactNode
}) {
  const id = useId()
  const main = <div className="grid min-w-0 content-start gap-6 @4xl:col-start-1 @4xl:row-start-1">{children}</div>
  if (items.length < 3) return main
  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 items-start gap-8 @4xl:grid-cols-[minmax(0,48rem)_minmax(16rem,20rem)]">
        <nav
          aria-labelledby={id}
          className="grid min-w-0 content-start gap-2 border-l pl-4 @4xl:sticky @4xl:top-4 @4xl:col-start-2 @4xl:row-start-1 @4xl:max-h-[calc(100dvh-2rem)] @4xl:overflow-y-auto"
        >
          <p id={id} className="text-sm font-medium">
            På denne siden
          </p>
          <ul className="grid gap-0.5">
            {items.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className="text-muted-foreground hover:text-foreground block py-1 text-sm">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {main}
      </div>
    </div>
  )
}
