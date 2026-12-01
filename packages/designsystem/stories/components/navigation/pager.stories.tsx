import type { Meta, StoryObj } from "@storybook/react-vite"

import { PageColumn } from "../../../src/components/layout"
import { Pager } from "../../../src/components/pager"

const meta = {
  title: "Components/Navigation/Pager",
  component: Pager,
  tags: ["autodocs"],
  args: { previous: { href: "#tokens", label: "Tokens" }, next: { href: "#typography", label: "Typography" } },
  parameters: {
    docs: {
      description: {
        component: `### Use it when

a page is one of a sequence that is read in order (the guides of a section): the page before and the page after, each named, at the page's foot.

### Do not use it when

the pages are not read in order (a list of things: each is reached from the list), or to page through a long list (that is the list's own, a «Vis alle» to the whole of it).

### Accessibility

**Handled by the component**

- A \`nav\` named «Forrige og neste side», the two links a list, each named by «Forrige» or «Neste» and the page's title ([2.4.4 Link Purpose (In Context)](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context)).
- The direction is said in words, not only by the arrow and the side it is on ([1.3.3 Sensory Characteristics](https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics)).

**You check**

- \`label\` is the title of the page it goes to ([3.2.4 Consistent Identification](https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification)).

### Content

The pages' titles, as they are in the menu.

### Related

\`SideNav\`, \`PageContents\`, \`Breadcrumbs\``,
      },
    },
  },
} satisfies Meta<typeof Pager>
export default meta
type Story = StoryObj<typeof meta>

/** The page before and the page after: start and end on a wide screen, under each other on a phone. */
export const Default: Story = {
  render: (args) => (
    <PageColumn>
      <Pager {...args} />
    </PageColumn>
  ),
}

/** The first page of a section has only the way on. */
export const First: Story = {
  args: { previous: undefined },
  render: Default.render,
}
