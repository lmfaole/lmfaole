import { strict as assert } from "node:assert"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { dedent, sortedByOrder, storyFile, storySortOf } from "./stories.mjs"

const FILE = `import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button } from "../../../src/components/button"

const meta = {
  title: "Components/Actions/Button",
  component: Button,
  args: { children: "Lagre" },
  render: (args) => <Button {...args} />,
} satisfies Meta<typeof Button>
export default meta
type Story = StoryObj<typeof meta>

/** The one look. */
export const Default: Story = {}
/**
 * In a form, sent
 * with Enter.
 */
export const InAForm: Story = {
  render: (args) => (
    <form>
      <Button {...args} />
    </form>
  ),
}
export const Stateful: Story = {
  render: function Render() {
    const [on, setOn] = useState(false)
    return <Button onClick={() => setOn(!on)}>{on ? "På" : "Av"}</Button>
  },
}
/** The same, narrow. */
export const Narrow: Story = { ...InAForm, decorators: [(Story) => <div>{Story()}</div>] }
export const Borrowed: Story = { render: Default.render }
`

test("a story file is its title, its component, and each story with its comment and the code of its render", () => {
  const file = storyFile(FILE)
  assert.equal(file.title, "Components/Actions/Button")
  assert.equal(file.component, "Button")
  assert.deepEqual(file.render, { code: "<Button {...args} />", args: "args" }, "the meta's render, for the stories without one")
  assert.deepEqual(
    file.stories.map((story) => story.name),
    ["Default", "InAForm", "Stateful", "Narrow", "Borrowed"],
  )
  assert.deepEqual(file.stories[0], { name: "Default", description: "The one look." })
  assert.deepEqual(file.stories[1], {
    name: "InAForm",
    description: "In a form, sent with Enter.",
    render: { code: "<form>\n  <Button {...args} />\n</form>", args: "args" },
  })
  assert.equal(
    file.stories[2]?.render?.code,
    'const [on, setOn] = useState(false)\nreturn <Button onClick={() => setOn(!on)}>{on ? "På" : "Av"}</Button>',
    "a body of statements",
  )
  assert.deepEqual(file.stories[3]?.render, file.stories[1]?.render, "a story spread from another has its render")
  assert.deepEqual(file.stories[4]?.render, { from: "Default.render" }, "another's render is named, not written out")
})

test("code reads on its own: the indentation its lines share is taken off", () => {
  assert.equal(dedent("<a>\n      <b />\n    </a>"), "<a>\n  <b />\n</a>")
})

test("the stories are in the order of storySort: its names first at each level, the rest in the alphabet", () => {
  const order = storySortOf(
    `export default { parameters: { options: { storySort: { order: ["Foundations", "Components", ["Layout", ["PageLayout", "Stack"], "Text"]] } } } }`,
  )
  assert.deepEqual(order, ["Foundations", "Components", ["Layout", ["PageLayout", "Stack"], "Text"]])
  assert.deepEqual(
    sortedByOrder(
      [
        "Components/Text/Heading",
        "Components/Layout/Stack",
        "Components/Zebra/Z",
        "Components/Layout/Grid",
        "Components/Layout/PageLayout",
        "Foundations/Icons/Icon",
      ],
      order,
    ),
    [
      "Foundations/Icons/Icon",
      "Components/Layout/PageLayout",
      "Components/Layout/Stack",
      "Components/Layout/Grid",
      "Components/Text/Heading",
      "Components/Zebra/Z",
    ],
  )
})

test("every story file of the system reads: a title, and the render of every story that writes one", () => {
  const root = join(import.meta.dirname, "..", "stories")
  const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith(".stories.tsx") && !file.includes("__screenshots__"))
  const read = files.map((file) => ({ file, ...storyFile(readFileSync(join(root, file), "utf8"), file) }))
  assert.deepEqual(
    read.filter(({ title }) => title === undefined).map(({ file }) => file),
    [],
    "a story file with no title",
  )
  const order = storySortOf(readFileSync(join(root, "..", ".storybook", "preview.tsx"), "utf8"))
  assert.equal(
    sortedByOrder(
      read.map(({ title }) => title ?? ""),
      order,
    )[0],
    "Foundations/Tokens/Colours",
    "the order is the preview's",
  )
})
