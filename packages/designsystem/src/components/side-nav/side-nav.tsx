import { useId } from "react"

import { CommandButton } from "../internal/command-button"
import { Overlay } from "../overlay/overlay"
import type { LinkTo } from "../../lib/vocabulary"

/** A page in the tree. */
export interface SideNavItem extends LinkTo {
  /** The page you are on. */
  current: boolean
}

/** A group of pages under a quiet label («Foundations»). Every group is open: there is nothing to fold. */
export interface SideNavGroup {
  /** The group's quiet label, which names its list too. */
  label: string
  /** Its pages, one a line, in order. */
  items: readonly SideNavItem[]
}

/** The groups and their pages, one page a line. Drawn twice (the column and the sheet), so its ids are its own. */
function Tree({ groups }: { groups: readonly SideNavGroup[] }) {
  const id = useId()
  return (
    <div className="grid gap-6">
      {groups.map((group, index) => (
        <div key={group.label} className="grid gap-1">
          <p id={`${id}-${index}`} className="text-muted-foreground px-3 text-xs font-medium">
            {group.label}
          </p>
          <ul aria-labelledby={`${id}-${index}`} className="grid gap-0.5">
            {group.items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="hover:bg-muted/50 aria-[current=page]:bg-brand-subtle flex min-h-10 items-center rounded-lg px-3 py-2 text-sm aria-[current=page]:font-medium"
                  {...(item.current ? { "aria-current": "page" as const } : {})}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

/**
 * The menu of an app with MORE PAGES THAN PLACES (the documentation portal: four sections of guides): every page in a tree of groups, all
 * open, the current one marked (`aria-current="page"`, and a filled row with medium weight, not only a colour). An app has ONE menu: the
 * `NavBar` for its three to five places, or this; never both (Carbon's and Primer's side navigation, GOV.UK's sub-navigation).
 *
 * From 64rem up it is a column at the left, 16rem wide, scrolling on its own. Narrower, it is a bar at the top with the app's name and «Meny»,
 * which opens the same tree in a sheet (`Overlay`, with the browser's invoker commands: no state and no script needed to open it). Give it to
 * `PageLayout` as `nav`: the page leaves room for the column (`data-side-nav`). It is chrome, not content, so it does not break the reading
 * column (README, rule 7).
 */
export function SideNav({
  label = "Hovedmeny",
  title,
  home,
  groups,
}: {
  /** Names the menu: «Hovedmeny», the default. */
  label?: string
  /** The app's name, at the top of the column and in the bar; a link to `home`. */
  title: string
  /** The app's front page. */
  home: string
  /** The app's pages in their groups, in the order they stand. */
  groups: readonly SideNavGroup[]
}) {
  const sheet = useId()
  return (
    <nav aria-label={label} data-side-nav="">
      <div className="bg-background/95 sticky top-0 z-40 flex items-center justify-between gap-4 border-b px-4 pt-[calc(var(--safe-top,0rem)+0.5rem)] pb-2 backdrop-blur sm:px-6 lg:hidden">
        <a href={home} className="font-heading text-sm font-medium">
          {title}
        </a>
        <CommandButton command="show-modal" commandFor={sheet} look="menu" label="Meny">
          Meny
        </CommandButton>
      </div>
      <Overlay id={sheet} variant="sheet" title={label}>
        <Tree groups={groups} />
      </Overlay>
      <div className="bg-background/95 fixed inset-y-0 left-0 z-40 hidden w-64 overflow-y-auto overscroll-contain border-r px-3 pt-8 pb-6 lg:block">
        <p className="px-3 pb-5">
          <a href={home} className="font-heading text-sm font-medium">
            {title}
          </a>
        </p>
        <Tree groups={groups} />
      </div>
    </nav>
  )
}
