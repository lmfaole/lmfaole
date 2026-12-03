import type { ReactNode } from "react"

import { ENTITY_LINK } from "../../lib/link-style"
import { HEAD_TITLE, titleStep } from "../../lib/long-titles"
import { EXTERNAL_REL, ExternalMark } from "../internal/external-mark"

/**
 * Text in the four roles the design system has, so an app never sets a size, a weight or a colour itself: it says what the words ARE.
 * `Heading` is the look of a heading and `level` the element, so the outline of a page and its looks are chosen apart.
 *
 * - `body` (the default): a paragraph.
 * - `quiet`: a secondary line or a description, smaller and quieter.
 * - `note`: small text under content: a credit, «Sist endret», a source. Usually drawn for you (`PageSection source`).
 * - `figure`: a number in a sentence or a row, its figures lined up under each other. It is a `span`; the others are paragraphs.
 */
const ROLES = {
  body: "text-base",
  quiet: "text-sm text-muted-foreground",
  note: "text-xs text-muted-foreground",
  figure: "text-sm font-medium tabular-nums",
} as const

export type TextRole = keyof typeof ROLES

/**
 * Four looks, each a step apart in size and weight, never in case: no heading is set in capitals (they are read letter by letter, are
 * harder to read and shout). `part` is the title of a part of a page (`PageSection` draws it), `section` an item or a group in one,
 * `label` a small quiet heading above a group.
 */
const HEADINGS = {
  page: `font-heading font-semibold tracking-tight ${HEAD_TITLE}`,
  part: "min-w-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]",
  section: "min-w-0 text-lg font-semibold [overflow-wrap:anywhere]",
  label: "min-w-0 text-sm font-semibold text-muted-foreground [overflow-wrap:anywhere]",
} as const

/** A long word breaks where it must, so the text never widens the page. */
export function Text({
  role = "body",
  id,
  children,
}: {
  /** What the words are, which gives their size, weight and colour: a paragraph by default. */
  role?: TextRole
  /** The words. */
  children?: ReactNode
  /** Its id, for a field's `aria-describedby` to point at. */
  id?: string
}) {
  const Tag = role === "figure" ? "span" : "p"
  return (
    <Tag id={id} className={`min-w-0 ${ROLES[role]} [overflow-wrap:anywhere]`}>
      {children}
    </Tag>
  )
}

/**
 * A page's title a step smaller when it is long (`titleStep`): never cut, so a long one is smaller rather than taller. The sizes grow with
 * the screen themselves (the type scale in `theme.css`).
 */
const PAGE_SIZES = ["text-3xl", "text-2xl", "text-xl"] as const

/** A heading's look where none is given: the page's title, a section's, and a label under it. */
const LEVEL_LOOKS = { 1: "page", 2: "section", 3: "label" } as const

export function Heading({
  level,
  look = LEVEL_LOOKS[level],
  id,
  children,
}: {
  /** Its place in the page's outline, the element (`<h1>`-`<h3>`). */
  level: 1 | 2 | 3
  /** How it looks, chosen apart from `level`: the page's title for 1, a section's for 2 and a small label for 3 by default. */
  look?: keyof typeof HEADINGS
  /** Its id, for an `aria-labelledby` or a link to it. */
  id?: string
  /** The heading's words. */
  children: ReactNode
}) {
  const Tag = `h${level}` as const
  return (
    <Tag id={id} className={look === "page" ? `${HEADINGS.page} ${PAGE_SIZES[typeof children === "string" ? titleStep(children) : 0]}` : HEADINGS[look]}>
      {children}
    </Tag>
  )
}

/**
 * The heading inside a card's title (`CardTitle` is a plain `<div>` from shadcn): the outline gets the card, and the look stays the
 * title's own, so nothing is drawn twice.
 */
export function CardHeading({
  level,
  children,
}: {
  /** Its place in the page's outline, the element (`<h2>`-`<h4>`); the look stays the card title's. */
  level: 2 | 3 | 4
  /** The card's title. */
  children: ReactNode
}) {
  const Tag = `h${level}` as const
  return <Tag className="min-w-0 [overflow-wrap:anywhere] [font:inherit]">{children}</Tag>
}

/**
 * A link in or beside running text, with the look every name that has a page shares (`ENTITY_LINK`), the same in every app. `external`
 * is a link out to another site: marked as one (the external symbol, and «(eksternt nettsted)» for a screen reader) and opened without
 * handing the new page a `window.opener`. It replaces `ExternalLink`. A link that covers a whole row is the list's own (`List`),
 * never a `TextLink`; an action that goes somewhere is a `LinkButton`.
 */
export function TextLink({
  href,
  external = false,
  children,
}: {
  /** Where the link goes. */
  href: string
  /** A link out to another site. */
  external?: boolean
  /** The link's words. */
  children: ReactNode
}) {
  return (
    <a href={href} className={ENTITY_LINK} {...(external ? { rel: EXTERNAL_REL } : {})}>
      {children}
      {external ? <ExternalMark /> : null}
    </a>
  )
}
