import type { Meta, StoryObj } from "@storybook/react-vite"

import { PropsTable } from "../../../src/components/props-table"

const meta = {
  title: "Components/Documentation/PropsTable",
  component: PropsTable,
  tags: ["autodocs"],
  // Button's props as the catalogue gives them (scripts/manifest.mjs); in the portal they come from it, here they are written out.
  args: {
    caption: "Egenskaper for Button",
    rows: [
      { name: "children", required: true, type: "ReactNode", description: "What the button says it does: «Lagre», «Last ned»." },
      { name: "disabled", required: false, type: "boolean", default: "false", description: "It cannot be pressed now; say near it why." },
      { name: "icon", required: false, type: "IconName", description: "An icon before the words, where the buttons beside it have one." },
      { name: "type", required: false, type: '"button" | "submit" | "reset"', default: '"button"', description: "`submit` sends the form it is in." },
    ],
  },
  parameters: {
    docs: {
      description: {
        component: `### Use it when

a page documents a component (the documentation portal): its props, or the fields of a type one of them takes (\`Crumb\`, \`NavItem\`), each with its type, what it is when it is not passed and what it is for, the required ones first.

### Do not use it when

the page is an app's. For data in an app, \`Table\` or \`ChartTable\`.

### Accessibility

**Handled by the component**

- A table with its caption as its name, a column header for each column and the prop's name as each row's header ([1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships)).
- A required one says «Påkrevd» in words, not only by its place ([1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color)).

**You check**

- \`rows\` come from the catalogue, so a prop is never left out or described twice.
- The caption names whose props they are ([2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels)).

### Related

\`Playground\`, \`CodeExample\``,
      },
    },
  },
} satisfies Meta<typeof PropsTable>
export default meta
type Story = StoryObj<typeof meta>

/** Button's props: the required one first, the defaults in their own column. */
export const Default: Story = {}

/** The fields of a type, none with a default, so that column is left out. */
export const AType: Story = {
  args: {
    caption: "Felter i Crumb",
    rows: [
      { name: "href", required: true, type: "string", description: "Where it leads." },
      { name: "label", required: true, type: "string", description: "What it says." },
    ],
  },
}
