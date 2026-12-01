import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { Badge } from "../../../src/components/badge"
import { Button } from "../../../src/components/button"
import { Playground } from "../../../src/components/playground"
import { controlsOf } from "../../../src/lib/playground"

// The props as the catalogue gives them (scripts/manifest.mjs); in the portal they come from it, here they are written out.
const BUTTON = controlsOf([
  { name: "children", required: true, type: "string" },
  { name: "disabled", required: false, type: "boolean" },
  { name: "type", required: false, type: '"button" | "submit"' },
  { name: "onClick", required: false, type: "() => void" },
])

const meta = {
  title: "Components/Documentation/Playground",
  component: Playground,
  tags: ["autodocs"],
  args: { name: "Button", component: Button, controls: BUTTON, args: { children: "Lagre" } },
  parameters: {
    docs: {
      description: {
        component: `### Use it when

a page documents a component (the documentation portal): the component drawn, its simple props as controls beside it (on or off, one of a few words, a text, a number), and the JSX of the values under it, so what a reader sees is what they would write.

### Do not use it when

the page is an app's: a reader of an app uses it, they do not try it. Not for a component that frames a page (\`PageLayout\`, \`NavBar\`): the portal shows those as patterns, whole.

### Accessibility

**Handled by the component**

- The controls are a form named «Egenskaper», each field labelled by its prop's name, the on-and-off props one group of checkboxes ([1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships), [3.3.2 Labels or Instructions](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions)).
- The code is a figure named «Kode», reached with Tab where its lines scroll ([2.1.1 Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard)).
- A combination the component cannot draw says so in words where the example is ([3.3.1 Error Identification](https://www.w3.org/WAI/WCAG22/Understanding/error-identification)).

**You check**

- \`controls\` come from \`controlsOf\` with the catalogue's props, so a control never offers a value the type does not allow.

### Related

\`Prose\`, \`Markdown\``,
      },
    },
  },
} satisfies Meta<typeof Playground>
export default meta
type Story = StoryObj<typeof meta>

/** A button to try: its words, whether it is disabled and its type, and the code following the controls. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("checkbox", { name: "disabled" }))
    await expect(canvas.getByRole("button", { name: "Lagre" })).toBeDisabled()
    await expect(canvasElement.querySelector("code")?.textContent).toBe("<Button disabled>Lagre</Button>")
  },
}

/** A choice of a few words is a list to choose from, and an optional one may be left empty. */
export const AChoice: Story = {
  args: {
    name: "Badge",
    component: Badge,
    controls: controlsOf(
      [
        { name: "children", required: true, type: "string" },
        { name: "tone", required: false, type: "Tone" },
      ],
      [{ name: "Tone", type: '"default" | "muted" | "destructive"' }],
    ),
    args: { children: "Ny", tone: "muted" },
  },
}
