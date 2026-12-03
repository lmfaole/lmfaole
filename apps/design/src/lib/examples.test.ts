// A story drawn as Storybook would (examples.ts): the args in their order, the render chosen as Storybook chooses it, the decorators
// around it innermost first, a story that needs the browser said rather than thrown, and its code as an app writes it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement, type ReactNode } from 'react'

import type { StoryFileRead } from './catalogue.ts'
import { argsOf, codeOf, drawn, type StoryObject } from './examples.ts'

const Label = ({ text }: { text?: string }): ReactNode => createElement('span', null, text)

test("a story's args are the meta's, with its own over them", () => {
  assert.deepEqual(argsOf({ args: { a: 1, b: 1 } }, { args: { b: 2 } }), { a: 1, b: 2 })
  assert.deepEqual(argsOf({}, {}), {})
})

test('a story without a render draws the component with its args', () => {
  assert.deepEqual(drawn({ component: Label, args: { text: 'Hei' } }, {}, { name: 'Default', prefix: 'a' }), { html: '<span>Hei</span>' })
})

test("a story's own render comes before the meta's, and is given the args and the story's name", () => {
  const meta = { component: Label, render: () => createElement('b', null, 'meta') }
  const story: StoryObject = { args: { text: 'x' }, render: (args, context) => createElement('i', null, `${String(args['text'])} ${context.name}`) }
  assert.deepEqual(drawn(meta, story, { name: 'Egen', prefix: 'a' }), { html: '<i>x Egen</i>' })
  assert.deepEqual(drawn(meta, {}, { name: 'Default', prefix: 'a' }), { html: '<b>meta</b>' })
})

test("the story's decorators are innermost, the meta's around them", () => {
  const wrap = (tag: string) =>
    function Wrapped(story: () => ReactNode): ReactNode {
      return createElement(tag, null, story())
    }
  const html = drawn({ component: Label, args: { text: 't' }, decorators: [wrap('section')] }, { decorators: [wrap('div')] }, { name: 'D', prefix: 'a' })
  assert.deepEqual(html, { html: '<section><div><span>t</span></div></section>' })
})

test('a meta with no component and no render draws nothing', () => {
  assert.deepEqual(drawn({}, {}, { name: 'Tom', prefix: 'a' }), { html: '' })
})

test('a story that fails while it is drawn says why, instead of failing the build', () => {
  const story: StoryObject = {
    render: () => {
      throw new Error('window is not defined')
    },
  }
  assert.deepEqual(drawn({}, story, { name: 'Nettleser', prefix: 'a' }), { failed: 'window is not defined' })
})

const file = (stories: StoryFileRead['stories'], render?: StoryFileRead['render']): StoryFileRead => ({
  path: 'src/components/x/x.stories.tsx',
  stories,
  render,
})

test("a story's code is its render's, else the file's, else the component's JSX with the args", () => {
  const own = { name: 'Own', render: { code: '<Label text="egen" />' } }
  assert.equal(codeOf(file([own]), own, { component: 'Label', args: {} }), '<Label text="egen" />')
  const plain = { name: 'Plain' }
  assert.equal(codeOf(file([plain], { code: '<Label />' }), plain, { component: 'Label', args: {} }), '<Label />')
  assert.equal(codeOf(file([plain]), plain, { component: 'Label', args: { text: 'Hei' } }), '<Label text="Hei" />')
})

test("a render borrowed from another story of the file is that story's code, and borrowing itself is no code of its own", () => {
  const lender = { name: 'Lender', render: { code: '<Label text="lånt" />' } }
  const borrower = { name: 'Borrower', render: { from: 'Lender.render' } }
  assert.equal(codeOf(file([lender, borrower]), borrower, { component: 'Label', args: {} }), '<Label text="lånt" />')
  const itself = { name: 'Self', render: { from: 'Self.render' } }
  assert.equal(codeOf(file([itself]), itself, { component: 'Label', args: { text: 'x' } }), '<Label text="x" />')
})
