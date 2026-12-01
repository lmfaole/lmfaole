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
