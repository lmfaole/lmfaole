// The guides of the design system, one MDX file each in `content/guides/<section>/<slug>.mdx`, read when the site is built. Their order and
// their sections are `lib/guides.ts`; what a guide says of itself is its frontmatter.
import { ICONS, type IconName } from '@lmfaole/designsystem/lib/icons'
import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const isIconName = (name: string): name is IconName => Object.hasOwn(ICONS, name)
const [firstIcon, ...otherIcons] = Object.keys(ICONS).filter(isIconName)
if (firstIcon === undefined) throw new Error('the design system has no icons')
/** Every meaning an icon has, as zod's enum takes them (one at least). */
const ICON_NAMES: [IconName, ...IconName[]] = [firstIcon, ...otherIcons]

const guides = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    // The one line under the title, and the line under the guide's name on the front page.
    summary: z.string().max(160),
    icon: z.enum(ICON_NAMES),
  }),
})

export const collections = { guides }
