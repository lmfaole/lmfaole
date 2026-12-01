import { Icon } from "../icon/icon"
import type { LinkTo } from "../../lib/vocabulary"

function Link({ to, direction }: { to: LinkTo; direction: "previous" | "next" }) {
  const next = direction === "next"
  return (
    <a
      href={to.href}
      rel={next ? "next" : "prev"}
      className={`hover:bg-muted/50 grid min-w-0 gap-0.5 rounded-xl px-4 py-3 ring-1 ring-foreground/10 ${next ? "justify-items-end text-end" : "justify-items-start"}`}
    >
      <span className="text-muted-foreground flex items-center gap-1 text-xs">
        {next ? null : <Icon name="back" size="sm" />}
        {next ? "Neste" : "Forrige"}
        {next ? <Icon name="chevron-right" size="sm" /> : null}
      </span>
      <span className="font-medium">{to.label}</span>
    </a>
  )
}

/**
 * The way on at the foot of a page that is one of a sequence (the guides of a section): the page before and the page after, each named,
 * so the reader knows where a link goes before following it (GOV.UK's and Primer's previous and next). Start and end on a wide screen,
 * under each other on a phone. The first page has no `previous`, the last no `next`; with neither, nothing is drawn.
 */
export function Pager({
  previous,
  next,
}: {
  /** The page before, at the start; none on the first page. */
  previous?: LinkTo | undefined
  /** The page after, at the end; none on the last page. */
  next?: LinkTo | undefined
}) {
  if (previous === undefined && next === undefined) return null
  return (
    <nav aria-label="Forrige og neste side" data-page-part="">
      <ul className="grid gap-3 sm:grid-cols-2">
        {previous === undefined ? null : (
          <li className="grid min-w-0">
            <Link to={previous} direction="previous" />
          </li>
        )}
        {next === undefined ? null : (
          <li className="grid min-w-0 sm:col-start-2">
            <Link to={next} direction="next" />
          </li>
        )}
      </ul>
    </nav>
  )
}
