// A story drawn as Storybook draws it, without Storybook: its args (the meta's, then its own), its render (its own, the meta's, or the
// component with the args), its decorators around it (its own innermost, then the meta's), and its code as an app writes it. Run on the
// server only, at build time; the page sends the HTML and none of this.
import { jsxOf, withArgs } from '@lmfaole/designsystem/lib/playground'
import { createElement, type ElementType, type ReactNode } from 'react'
import { renderToString } from 'react-dom/server'

import { isFields } from '@lmfaole/web/json'

import type { StoryFileRead, StoryRead, StoryRender } from './catalogue.ts'

type Args = Record<string, unknown>
interface Context {
  args: Args
  parameters: Record<string, unknown>
  name: string
}
type Render = (args: Args, context: Context) => ReactNode
type Decorator = (story: () => ReactNode, context: Context) => ReactNode

/** What a story is at run time: the part of Storybook's `StoryObj` the portal reads. */
export interface StoryObject {
  args?: Args
  render?: Render
  decorators?: readonly Decorator[]
  parameters?: Record<string, unknown>
}

/** A story module: its meta as `default`, and its stories by their names. */
export interface StoryModule {
  default: StoryObject & { component?: ElementType; title?: string; parameters?: { docs?: { description?: { component?: string } } } }
  [name: string]: unknown
}

/** The story `name` of a module, where it is one (an object whose render, if it has one, is a function). */
export function storyIn(module: StoryModule | undefined, name: string): StoryObject | undefined {
  const story = module?.[name]
  return isStory(story) ? story : undefined
}

const isStory = (value: unknown): value is StoryObject => isFields(value) && (value['render'] === undefined || typeof value['render'] === 'function')

/** A story's args: the meta's, then its own over them. */
export const argsOf = (meta: StoryObject, story: StoryObject): Args => ({ ...meta.args, ...story.args })

/**
 * The HTML of one story, drawn alone, or why it could not be: an example that needs the browser to be drawn at all (`window` while it
 * renders) says so on the page instead of failing the build of every other one. `name` is the story's; `prefix` keeps the ids of two examples on one page apart.
 */
export function drawn(
  meta: StoryModule['default'],
  story: StoryObject,
  { name, prefix }: { name: string; prefix: string },
): { html: string } | { failed: string } {
  const args = argsOf(meta, story)
  const context: Context = { args, parameters: { ...meta.parameters, ...story.parameters }, name }
  const render: Render = story.render ?? meta.render ?? ((given) => (meta.component === undefined ? null : createElement(meta.component, given)))
  let draw = (): ReactNode => render(args, context)
  for (const decorator of [...(story.decorators ?? []), ...(meta.decorators ?? [])]) {
    const inner = draw
    draw = () => decorator(inner, context)
  }
  const Story = () => draw()
  try {
    return { html: renderToString(createElement(Story), { identifierPrefix: prefix }) }
  } catch (error) {
    return { failed: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * A story's code as an app writes it: its render's (or the one it borrows from another story of the file, or the meta's) with its args
 * written in, or the component's JSX with its args where it has no render of its own to show.
 */
export function codeOf(file: StoryFileRead, story: StoryRead, { component, args }: { component: string; args: Readonly<Args> }): string {
  const own = (render: StoryRender | undefined): string | undefined => {
    if (render === undefined) return undefined
    if ('code' in render) return render.args === undefined ? render.code : withArgs(render.code, render.args, args)
    const borrowed = /^(\w+)\.render$/u.exec(render.from)?.[1]
    const from = file.stories.find((other) => other.name === borrowed)
    return from === undefined || from === story ? undefined : own(from.render)
  }
  return own(story.render ?? file.render) ?? jsxOf(component, args)
}
