import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"

import { PageHeader } from "../page-header/page-header"
import { PageLayout } from "../page-layout/page-layout"
import { SideNav } from "./side-nav"
import { Text } from "../text/text"

const groups = [
  {
    label: "Start",
    items: [
      { href: "#welcome", label: "Welcome", current: false },
      { href: "#status", label: "Status and contributing", current: false },
    ],
  },
  {
    label: "Foundations",
    items: [
      { href: "#tokens", label: "Tokens", current: false },
      { href: "#icons", label: "Icons", current: true },
      { href: "#typography", label: "Typography", current: false },
      { href: "#colour", label: "Colour and state", current: false },
    ],
  },
  {
    label: "Patterns",
    items: [
      { href: "#pages", label: "Pages and navigation", current: false },
      { href: "#wide", label: "Wide screens", current: false },
    ],
  },
] as const

const meta = {
  title: "Components/Navigation/SideNav",
  component: SideNav,
  tags: ["autodocs"],
  args: { label: "Hovedmeny", title: "Designsystem", home: "#", groups },
  parameters: {
    docs: {
      description: {
        component: `### Use it when

an app has more pages than places: the documentation portal, with its guides in four sections. Every page in a tree of groups, all open, the current one marked; a column at the left from 64rem, a sheet behind «Meny» narrower.

### Do not use it when

the app has three to five top-level places (\`NavBar\`): an app has one menu, never both. Not for the sections of one page (\`PageContents\`), nor for the pages under a page (\`SubPages\`).

### Accessibility

**Handled by the component**

- A \`nav\` named by \`label\`, each group a list named by its label, the pages real links ([1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships)).
- The current page is \`aria-current="page"\`, and a filled row in medium weight, not only another colour ([1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color)).
- On a phone the tree is in a modal \`<dialog>\`: focus moves in and stays, Esc and a tap outside close it, and focus returns to «Meny» ([2.1.2 No Keyboard Trap](https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap), [2.4.3 Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order)).
- Every row is at least 40 px high ([2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)).

**You check**

- The same tree in the same order on every page ([3.2.3 Consistent Navigation](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation)).
- Each page's name in the tree is the title of the page it opens ([3.2.4 Consistent Identification](https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification)).
- It is given to \`PageLayout\` as \`nav\`, so the page leaves room for the column and the skip link jumps past it ([2.4.1 Bypass Blocks](https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks)).

### Content

A group's label is one or two words («Foundations»); a page's name is its title, as short as it is there.

### Related

\`NavBar\`, \`PageContents\`, \`Pager\`, \`Breadcrumbs\`, \`PageLayout\``,
      },
    },
    layout: "fullscreen",
  },
} satisfies Meta<typeof SideNav>
export default meta
type Story = StoryObj<typeof meta>

const page = (args: Parameters<typeof SideNav>[0]) => (
  <PageLayout nav={<SideNav {...args} />}>
    <PageHeader title="Icons" description="Ask for a meaning, never a glyph." />
    <Text>From 64rem the tree is a column at the left; narrower, «Meny» at the top opens it in a sheet.</Text>
  </PageLayout>
)

/** The tree in its column on a desktop, the current page marked. */
export const Default: Story = {
  globals: { viewport: { value: "large", isRotated: false } },
  render: page,
  play: async ({ canvasElement }) => {
    const nav = within(canvasElement).getByRole("navigation", { name: "Hovedmeny" })
    await expect(within(nav).getByRole("link", { name: "Icons", current: "page" })).toBeVisible()
  },
}

/** On a phone: the app's name and «Meny» at the top; «Meny» opens the same tree in a sheet. */
export const OnAPhone: Story = {
  globals: { viewport: { value: "compact", isRotated: false } },
  render: page,
  play: async ({ canvasElement, userEvent }) => {
    const button = within(canvasElement).getByRole("button", { name: "Meny" })
    // Only where the column is not shown: the test's browser may be wider than a phone.
    if (!(button.offsetParent instanceof HTMLElement)) return
    await userEvent.click(button)
    const dialog = within(canvasElement.ownerDocument.body).getByRole("dialog", { name: "Hovedmeny" })
    await expect(within(dialog).getByRole("link", { name: "Icons", current: "page" })).toBeVisible()
    // «Lukk» closes it. (Esc does too in a browser, but a test's key is not trusted, and only a trusted Esc closes a modal dialog.)
    await userEvent.click(within(dialog).getByRole("button", { name: "Lukk" }))
    await waitFor(() => expect(dialog).not.toHaveAttribute("open"))
  },
}
