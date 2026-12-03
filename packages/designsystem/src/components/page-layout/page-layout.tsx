import type { ReactNode } from "react"

import { PAGE_COLUMN, PANE_COLUMN, READING_COLUMN, SECTION_RHYTHM } from "../../lib/page-width"

/** The column of each width: `wide` is the whole page area. */
const COLUMNS = { reading: READING_COLUMN, pane: PANE_COLUMN, wide: "" } as const

/** The id of the page area, which the skip link points at. */
export const MAIN_ID = "main-content"

/**
 * With a `NavBar`: room at the foot for the bar on a phone, and room at the left for the rail from tablet width up: the rail's
 * 14rem plus the column's gutter. `2xl:pl-66` is needed because `PAGE_COLUMN`'s `2xl:px-10` would otherwise win over `md:pl-60`.
 */
const WITH_NAV =
  "pt-10 pb-[calc(--spacing(24)+var(--safe-bottom)+var(--player-room,0rem))] md:pb-[calc(--spacing(10)+var(--player-room,0rem))] md:pl-60 2xl:pl-66"

/**
 * With a `SideNav` in place of the bar: no room at the foot (its bar is at the top, in the flow), none at the left below 64rem (the tree is
 * in a sheet), and its 16rem column plus the gutter from 64rem up. Keyed on the page having the tree, not on a prop: in Astro the `nav`
 * slot reaches this component as HTML in a wrapper of its own, so neither its type nor a sibling selector can tell the two menus apart.
 */
const WITH_SIDE_NAV =
  "[:root:has([data-side-nav])_&]:pb-[calc(--spacing(10)+var(--player-room,0rem))] md:[:root:has([data-side-nav])_&]:pl-6 lg:[:root:has([data-side-nav])_&]:pl-[calc(16rem+--spacing(6))] 2xl:[:root:has([data-side-nav])_&]:pl-[calc(16rem+--spacing(10))]"

/** Without a `NavBar`: the room above and under the page (`PAGE_PADDING_Y`), and the docked player's height under it while one shows. */
const WITHOUT_NAV = "pt-10 pb-[calc(--spacing(10)+var(--player-room,0rem))]"

/**
 * The frame of a page: the skip link, and the page in `<main>`, in the one column every page stands in. Its sections stand
 * 2rem apart (`SECTION_RHYTHM`): put them straight in it, never in a `Stack` of their own. It has no
 * state, so a server renders it and sends no script for it.
 */
export function PageLayout({
  width = "reading",
  nav,
  player,
  children,
}: {
  /** The app's menu, its `NavBar` or its `SideNav`: the page leaves room for it (the bar's at the foot on a phone and at the left from tablet width up, the tree's at the left from 64rem up). */
  nav?: ReactNode
  /** A player of the app's own that stays docked, where the layout that draws `PageLayout` is the one that stays between pages: docked above the bar on a phone and beside the rail from tablet width. The page leaves room under it for the player wherever the player is drawn (`--player-room`). */
  player?: ReactNode
  /** `reading` (the default): one column at a readable width, centred. `pane`: the reading column and a pane beside it on a wide screen (a detail page with a cover and facts). `wide`: the whole page area, for pages that are mostly pictures or charts. */
  width?: "reading" | "pane" | "wide"
  /** The page's header and sections, top to bottom. */
  children: ReactNode
}) {
  return (
    <>
      <a
        href={`#${MAIN_ID}`}
        className="bg-background focus:ring-ring sr-only z-[60] rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-2"
      >
        Hopp til innholdet
      </a>
      {nav}
      {/* A named container, so a page can bleed out of the column to the width of the page area (`margin-inline: calc(50% - 50cqw)`) without 100vw overshooting. */}
      <main id={MAIN_ID} className="[container:page/inline-size] outline-none">
        <div className={`${PAGE_COLUMN} ${nav === undefined ? WITHOUT_NAV : `${WITH_NAV} ${WITH_SIDE_NAV}`}`}>
          <div className={`${COLUMNS[width]} ${SECTION_RHYTHM}`}>{children}</div>
        </div>
      </main>
      {player}
    </>
  )
}
