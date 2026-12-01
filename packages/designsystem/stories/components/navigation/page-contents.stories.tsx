import type { Meta, StoryObj } from "@storybook/react-vite"

import { Stack } from "../../../src/components/layout"
import { PageContents } from "../../../src/components/page-contents"
import { PageHeader } from "../../../src/components/page-header"
import { PageLayout } from "../../../src/components/page-layout"
import { Heading, Text } from "../../../src/components/text"

const items = [
  { id: "before", label: "Before you reach for one" },
  { id: "where", label: "Where to use them" },
  { id: "where-not", label: "Where not" },
  { id: "meanings", label: "Meanings, not glyphs" },
  { id: "sizes", label: "Sizes and tones" },
] as const

const text = items.map((item) => (
  <Stack key={item.id}>
    <Heading level={2} id={item.id}>
      {item.label}
    </Heading>
    <Text>An icon is not free. Few icons are understood by everyone, and the same icon means different things to different people.</Text>
    <Text>Put the word beside it: a label that is always visible, never only on hover.</Text>
  </Stack>
))

const meta = {
  title: "Components/Navigation/PageContents",
  component: PageContents,
  tags: ["autodocs"],
  args: { items, children: text },
  parameters: {
    docs: {
      description: {
        component: `### Use it when

a long page of text has sections a reader may want to go straight to (a guide): «På denne siden», its \`h2\`s as links. A pane beside the text from 56rem of room, a list above it narrower. With fewer than three sections it draws the text alone.

### Do not use it when

the links go to other pages (\`SideNav\`, \`SubPages\`), or the page is short. Not every heading: the \`h2\`s only.

### Accessibility

**Handled by the component**

- A \`nav\` named by its visible label «På denne siden», the sections a list of links ([1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships), [2.4.5 Multiple Ways](https://www.w3.org/WAI/WCAG22/Understanding/multiple-ways)).
- In the pane it stays in view and scrolls on its own when it is taller than the screen ([1.4.10 Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow)).

**You check**

- Every item's \`id\` is the id of its heading on the page, and its \`label\` the heading's words ([2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels)).
- The page is \`PageLayout width="pane"\`, so the text keeps its 48rem beside the pane.

### Content

The headings' own words, in their order; nothing added.

### Related

\`SideNav\`, \`Pager\`, \`DetailLayout\``,
      },
    },
    layout: "fullscreen",
  },
} satisfies Meta<typeof PageContents>
export default meta
type Story = StoryObj<typeof meta>

/** A guide on a desktop: the text at its measure, the contents in a pane beside it that stays in view. */
export const Default: Story = {
  globals: { viewport: { value: "large", isRotated: false } },
  render: (args) => (
    <PageLayout width="pane">
      <PageHeader title="Icons" description="Ask for a meaning, never a glyph." />
      <PageContents {...args} />
    </PageLayout>
  ),
}

/** On a phone the contents are a list above the text. */
export const OnAPhone: Story = {
  globals: { viewport: { value: "compact", isRotated: false } },
  render: Default.render,
}
