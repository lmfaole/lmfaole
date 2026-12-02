// The portal's component pages, decided from the design system's catalogue (`@lmfaole/designsystem/catalogue`) and its stories
// (`…/catalogue/stories`): which page a component is on, in which group and order, and which components are shown as patterns instead.
// Pure, so `catalogue.test.ts` holds it to the real catalogue; `integrations/catalogue.ts` runs it at build time, in Node, and the pages
// read only its result. Nothing here is stored: the catalogue and the stories are the source, read again on every build.
import type { CataloguedProp } from '@lmfaole/designsystem/lib/playground'

/** A named type as the catalogue opens it: an object's fields, a union's shapes, a vocabulary's size, or what it stands for. */
export interface CataloguedType {
  readonly name: string
  readonly description?: string
  readonly fields?: readonly Readonly<CataloguedProp>[]
  readonly shapes?: readonly (readonly Readonly<CataloguedProp>[])[]
  readonly values?: number
  readonly type?: string
}

/** A component as the catalogue gives it. */
export interface CataloguedComponent {
  readonly name: string
  readonly description?: string
  readonly props: readonly Readonly<CataloguedProp>[]
  readonly types: readonly CataloguedType[]
  /** What an app imports it from: `@lmfaole/designsystem/components/button`. */
  readonly specifier: string
  /** Its source file in the package: `src/components/button/button.tsx`. */
  readonly file: string
}

/** A story's render as its source writes it (`scripts/stories.mjs`). */
export type StoryRender = { readonly code: string; readonly args?: string } | { readonly from: string }

/** A story as its source writes it. */
export interface StoryRead {
  readonly name: string
  readonly description?: string | undefined
  readonly render?: StoryRender | undefined
}

/** A story file as its source writes it, with its path in the package (`src/components/list/list.stories.tsx`, `stories/patterns/…`). */
export interface StoryFileRead {
  readonly path: string
  readonly title?: string | undefined
  readonly component?: string | undefined
  readonly render?: StoryRender | undefined
  readonly stories: readonly StoryRead[]
}

/** One page of the portal for a component: the component, the ones of its file without a page of their own, and the stories that show it. */
export interface ComponentPage {
  /** Its address under `components/` or `patterns/`: the file's name (`nav-bar`). */
  readonly slug: string
  /** The component the page is about. */
  readonly name: string
  /** Its group in the menu and on the list of components (`Navigation`). */
  readonly group: string
  /** Every component on the page: its own first, then the ones of its file that no story is about (`ButtonGroupText`). */
  readonly components: readonly string[]
  /** The story file, where it has one. */
  readonly story?: string
  /** Why it is shown as a pattern, where it is one: it cannot stand alone in an example. */
  readonly pattern?: string
}

/** A group's id on the list of components, and in the menu's link to it: `Error pages` → `error-pages`. */
export const groupSlug = (group: string): string => group.toLowerCase().replaceAll(/[^a-z0-9]+/gu, '-')

/** The group of the components no story is about, which only their props describe. */
export const WITHOUT_STORY = 'Without a story'

/** A component's file's name, without its folder or ending: `src/components/ui/button-group.tsx` → `button-group`. */
const fileSlug = (file: string): string => file.replace(/^.*\//u, '').replace(/\.tsx?$/u, '')

/** The fixed positions that dock a frame to an edge of the screen, which an example in a box cannot show. */
const DOCKED = /\bfixed (?:inset-[xy]-0|right-0|left-0|bottom-0|top-0)\b/u

/**
 * Why a component is a pattern, where it is one: it cannot stand alone in an example, so the portal shows it with its stories but without
 * a playground, under Patterns. One of four things decides it, each the reason that is shown:
 *
 * - it draws `<main>`: it is a whole page (`PageLayout`);
 * - it docks to an edge of the screen (`NavBar`, `SideNav`, the `PodcastPlayer`); a backdrop that is fixed only as a page's (`AmbientBackdrop`
 *   in `page` mode) or covers it (`inset-0`) is not docked, and stays a component;
 * - it plays through the page's one player (`lib/use-player`): two examples on a page would be one player;
 * - its story is under Patterns in Storybook already (the error pages).
 */
export function patternReason(source: string, title?: string): string | undefined {
  if (/<main[\s>]/u.test(source)) return 'It draws the page’s `<main>`: it is a whole page, not a part of one.'
  if (DOCKED.test(source)) return 'It is fixed to an edge of the screen, which an example in a box cannot show.'
  if (/from "(?:\.\.\/)+lib\/use-player"/u.test(source)) return 'It plays through the page’s one player, so two examples on a page would be the same player.'
  if (title?.startsWith('Patterns/') === true) return 'It is a whole page, shown as a pattern in Storybook too.'
  return undefined
}

/** A story title's group: the part before its last (`Components/Actions/Button` → `Actions`, `Foundations/Icons/Icon` → `Icons`). */
export function groupOf(title: string): string {
  const parts = title.split('/')
  return parts.at(-2) ?? parts[0] ?? title
}

/**
 * The portal's pages for the components: one per story file that is about a component of the catalogue, in the order the files are given
 * (the stories' own, `storySort`), and after them one per file of components no story is about. A component in a file with a story but
 * no story of its own (`ButtonGroupText`) is on that file's first page. `sources` is each component file's text by its `file`, for
 * `patternReason`.
 */
export function pagesOf(components: readonly CataloguedComponent[], files: readonly StoryFileRead[], sources: ReadonlyMap<string, string>): ComponentPage[] {
  const told = storyPages(components, files, sources)
  const placed = new Set(told.flatMap((page) => page.components))
  return [
    ...told,
    ...restPages(
      components.filter((component) => !placed.has(component.name)),
      sources,
    ),
  ]
}

/** The pages of the story files that are about a component of the catalogue, each component on one of them only. */
function storyPages(components: readonly CataloguedComponent[], files: readonly StoryFileRead[], sources: ReadonlyMap<string, string>): ComponentPage[] {
  const byName = new Map(components.map((component) => [component.name, component]))
  const told = new Set(files.flatMap((file) => (file.component !== undefined && byName.has(file.component) ? [file.component] : [])))
  const pages: ComponentPage[] = []
  const placed = new Set<string>()
  for (const file of files) {
    const own = file.component === undefined ? undefined : byName.get(file.component)
    if (own === undefined || file.title === undefined || placed.has(own.name)) continue
    const companions = components
      .filter((other) => other.file === own.file && other.name !== own.name && !told.has(other.name) && !placed.has(other.name))
      .map((other) => other.name)
    const pattern = patternReason(sources.get(own.file) ?? '', file.title)
    pages.push({
      slug: file.path.replace(/^.*\//u, '').replace(/\.stories\.tsx$/u, ''),
      name: own.name,
      group: groupOf(file.title),
      components: [own.name, ...companions],
      story: file.path,
      ...(pattern === undefined ? {} : { pattern }),
    })
    for (const name of [own.name, ...companions]) placed.add(name)
  }
  return pages
}

/** One page per file of the components no story is about, under `WITHOUT_STORY`. */
function restPages(rest: readonly CataloguedComponent[], sources: ReadonlyMap<string, string>): ComponentPage[] {
  return [...new Set(rest.map((component) => component.file))].flatMap((file) => {
    const names = rest.filter((component) => component.file === file).map((component) => component.name)
    const first = names[0]
    if (first === undefined) return []
    const pattern = patternReason(sources.get(file) ?? '')
    return [{ slug: fileSlug(file), name: first, group: WITHOUT_STORY, components: names, ...(pattern === undefined ? {} : { pattern }) }]
  })
}

/** The groups of the component pages that are not patterns, in the order their first page comes. */
export function groupsOf(pages: readonly ComponentPage[]): { label: string; slug: string; pages: ComponentPage[] }[] {
  const groups = new Map<string, ComponentPage[]>()
  for (const page of pages) if (page.pattern === undefined) groups.set(page.group, [...(groups.get(page.group) ?? []), page])
  return [...groups].map(([label, inGroup]) => ({ label, slug: groupSlug(label), pages: inGroup }))
}

/** A page's address under the site's base: `components/<slug>/`, or `patterns/<slug>/` for a pattern, beside the guides on patterns. */
export const componentPath = (page: Pick<ComponentPage, 'slug' | 'pattern'>): string =>
  `${page.pattern === undefined ? 'components' : 'patterns'}/${page.slug}/`

/** The first sentence of a description, for a list of pages: up to its first full stop before a space, or all of it. */
export function firstSentence(text: string | undefined): string | undefined {
  if (text === undefined) return undefined
  const flat = text.replaceAll(/\s+/gu, ' ').trim()
  const end = /[.!?](?=\s|$)/u.exec(flat)
  return end === null ? flat : flat.slice(0, end.index + 1)
}

/**
 * The args of an example, kept to what can be sent to the browser for a `Playground`: text, numbers, on and off, and lists and objects of
 * those. A handler, an element or anything else is left out, so the example in the browser starts as it does on the server with what it
 * can be given, and its controls do the rest.
 */
export function sendable(args: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const plain = (value: unknown): boolean => {
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return true
    if (Array.isArray(value)) return value.every((item) => plain(item))
    if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return Object.values(value).every((item) => plain(item))
    return false
  }
  return Object.fromEntries(Object.entries(args).filter(([, value]) => value !== undefined && plain(value)))
}

/** A story's name as a heading: its export's words (`InAForm` → `In a form`). */
export function storyTitle(name: string): string {
  const words = name
    .replaceAll(/([a-z0-9])([A-Z])/gu, '$1 $2')
    .replaceAll(/([A-Z])([A-Z][a-z]{2,})/gu, '$1 $2')
    .split(' ')
  // The first word keeps its capital; after it, a plain capitalised word is lower-cased and an acronym (`URL`) is kept.
  const later = (word: string): string => (/^[A-Z][a-z]*$/u.test(word) ? word.toLowerCase() : word)
  return words.map((word, at) => (at === 0 ? word : later(word))).join(' ')
}

/** What the menu shows of the pages (`navGroups`): the groups of the components, and each pattern by its name. */
export function catalogueNav(pages: readonly ComponentPage[]): { groups: { label: string; slug: string }[]; patterns: { label: string; slug: string }[] } {
  return {
    groups: groupsOf(pages).map(({ label, slug }) => ({ label, slug })),
    patterns: pages.flatMap((page) => (page.pattern === undefined ? [] : [{ label: page.name, slug: page.slug }])),
  }
}

/**
 * A story's prose with its headings lifted so the shallowest is a first-level one: the stories write them from `###`, for Storybook's
 * docs page, and `Markdown` places the first level under the section the prose is in, so the outline has no gap. Code is left alone.
 */
export function lifted(markdown: string): string {
  const lines = markdown.split('\n')
  let fenced = false
  const levels: number[] = []
  for (const line of lines) {
    if (/^(```|~~~)/u.test(line)) fenced = !fenced
    const hashes = fenced ? undefined : /^(#{1,6}) /u.exec(line)?.[1]
    if (hashes !== undefined) levels.push(hashes.length)
  }
  const by = levels.length === 0 ? 0 : Math.min(...levels) - 1
  if (by <= 0) return markdown
  fenced = false
  return lines
    .map((line) => {
      if (/^(```|~~~)/u.test(line)) fenced = !fenced
      return !fenced && /^#{1,6} /u.test(line) ? line.slice(by) : line
    })
    .join('\n')
}
