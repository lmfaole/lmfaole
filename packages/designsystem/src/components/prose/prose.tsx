import type { ReactNode } from "react"

import { Heading, Text, TextLink } from "../text/text"
import { ENTITY_LINK } from "../../lib/link-style"

/**
 * A page that IS written text - a guide in the documentation portal (`apps/design`), written in MDX - in the design system's own forms.
 * `Prose` is the page's text, and `PROSE` the elements it is made of, handed to the renderer (`<Content components={PROSE} />`) so the
 * app writes no class, no style and no stylesheet of its own (README, rule 1): the design system decides every look here.
 *
 * It is NOT `Markdown`'s map, and the two are deliberately apart. `Markdown` shows text that stands INSIDE a section (a pull request's
 * description, a comment from a source): its headings are demoted to `h3` and down so they cannot break the page's outline, and it is set
 * a step smaller. A guide is the page: its headings ARE the page's sections, so they are `h2` and `h3` in the looks a section has, and its
 * text is body text. `markdown.test.ts` pins that difference where it is, which is why neither map is the other's.
 *
 * There is no `h1`: the page's title is the page's own (`PageHeader`), so a guide's text starts at `h2`.
 */

/**
 * A block of code. The renderer always gives `pre > code`, so the inline look is turned off inside the block: one box around the block,
 * never a second one around the line inside it.
 */
const CODE_BLOCK = "bg-muted overflow-x-auto rounded-lg p-4 font-mono text-sm leading-relaxed [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-[1em]"

/** A heading stands further from what is above it than a paragraph does, so the sections of a guide are read as sections. */
const ABOVE = { h2: "mt-6 first:mt-0", h3: "mt-2 first:mt-0" } as const

type Words = { children?: ReactNode }

// oxlint-disable-next-line react/only-export-components -- PROSE is the map of MDX elements to components an app hands to `<Content components>`; it belongs beside them
export const PROSE = {
  h2: ({ children, id }: Words & { id?: string }) => (
    <div className={ABOVE.h2}>
      <Heading level={2} look="part" id={id}>
        {children}
      </Heading>
    </div>
  ),
  h3: ({ children, id }: Words & { id?: string }) => (
    <div className={ABOVE.h3}>
      <Heading level={3} look="section" id={id}>
        {children}
      </Heading>
    </div>
  ),
  p: ({ children }: Words) => <Text>{children}</Text>,
  // A link out is marked and read as external; a link inside the site or to an anchor on the page is a plain link.
  a: ({ href, children }: Words & { href?: string }) =>
    href !== undefined && /^https?:\/\//i.test(href) ? (
      <TextLink href={href} external>
        {children}
      </TextLink>
    ) : (
      <a href={href} className={ENTITY_LINK}>
        {children}
      </a>
    ),
  ul: ({ children }: Words) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }: Words) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
  li: ({ children }: Words) => <li className="[overflow-wrap:anywhere]">{children}</li>,
  blockquote: ({ children }: Words) => <blockquote className="text-muted-foreground border-l-2 pl-4">{children}</blockquote>,
  code: ({ children }: Words) => <code className="bg-muted rounded px-1 py-0.5 font-mono text-[0.9em]">{children}</code>,
  pre: ({ children }: Words) => <pre className={CODE_BLOCK}>{children}</pre>,
  hr: () => <hr className="border-t" />,
  // A table of reference values is often wider than the reading column: it scrolls inside its own box, never the page.
  table: ({ children }: Words) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }: Words) => <th className="border-b px-2 py-1.5 text-left font-semibold">{children}</th>,
  td: ({ children }: Words) => <td className="border-b px-2 py-1.5 align-top">{children}</td>,
  strong: ({ children }: Words) => <strong className="font-semibold">{children}</strong>,
  del: ({ children }: Words) => <del className="text-muted-foreground">{children}</del>,
  img: ({ src, alt }: { src?: string; alt?: string }) =>
    src === undefined ? null : <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" className="border-border h-auto max-w-full rounded-md border" />,
}

/** The text of a guide: the elements of `PROSE` with the room between them. Give it the rendered MDX, nothing else. */
export function Prose({
  children,
}: {
  /** The guide's rendered MDX. */
  children?: ReactNode
}) {
  return <div className="grid min-w-0 gap-4 leading-relaxed">{children}</div>
}
