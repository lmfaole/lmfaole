// The sections of the portal and the guides in each, in the order they are read: as a person meets the system, and in a section the most
// used first, not the alphabet. Pure, so `guides.test.ts` holds it to the files in `content/guides/`: a guide is written and placed here in
// the same commit, or the test fails.
import type { IconName } from '@lmfaole/designsystem/lib/icons'

export interface Section {
  slug: string
  label: string
  icon: IconName
  /** The guides' file names in `content/guides/<slug>/`, without `.mdx`, in order. */
  guides: readonly string[]
}

export const SECTIONS: readonly Section[] = [
  { slug: 'start', label: 'Start', icon: 'home', guides: ['welcome', 'status-and-contributing'] },
  {
    slug: 'foundations',
    label: 'Foundations',
    icon: 'target',
    guides: ['tokens', 'icons', 'typography', 'colour-and-state', 'grouping-and-spacing', 'motion', 'light-and-shadow', 'brand', 'haptics'],
  },
  {
    slug: 'patterns',
    label: 'Patterns',
    icon: 'document',
    guides: ['pages-and-navigation', 'reading-and-hierarchy', 'wide-screens', 'lists-and-tables', 'states-and-messages', 'forms', 'data-visualisation', 'accessible-charts'],
  },
  {
    slug: 'engineering',
    label: 'Engineering',
    icon: 'code',
    guides: ['server-rendering', 'charts-on-the-server', 'fresh-data-and-offline', 'installed-apps', 'performance-and-sustainability', 'accessibility-testing'],
  },
]

/** A guide's address under the site's base: `<section>/<slug>/`. */
export const guidePath = (section: string, slug: string): string => `${section}/${slug}/`

/** A guide's key in the collection and in `titles` below: `<section>/<slug>`. */
export const guideKey = (section: string, slug: string): string => `${section}/${slug}`

/**
 * The portal's menu (`SideNav`): every section a group, every guide in it a page by its title, the guide `current` (a key, or none on
 * the front page) marked. `titles` is each guide's title by its key; a guide without one is a mistake in the collection, not a gap.
 */
export function navGroups(titles: ReadonlyMap<string, string>, base: string, current?: string) {
  return SECTIONS.map((section) => ({
    label: section.label,
    items: section.guides.map((slug) => {
      const key = guideKey(section.slug, slug)
      const label = titles.get(key)
      if (label === undefined) throw new Error(`no title for the guide ${key}`)
      return { href: `${base}${guidePath(section.slug, slug)}`, label, current: key === current }
    }),
  }))
}

/** The guide before and the guide after in its section, the way a section is read: the first has no `previous`, the last no `next`. */
export function neighbours(section: string, slug: string): { previous?: string; next?: string } {
  const guides = SECTIONS.find((each) => each.slug === section)?.guides ?? []
  const at = guides.indexOf(slug)
  if (at === -1) return {}
  const previous = guides[at - 1]
  const next = guides[at + 1]
  return { ...(previous === undefined ? {} : { previous }), ...(next === undefined ? {} : { next }) }
}
