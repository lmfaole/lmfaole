import type { Meta, StoryObj } from "@storybook/react-vite"

import { Button } from "../../../src/components/button"
import { CodeExample } from "../../../src/components/code-example"
import { Inline } from "../../../src/components/layout"

const meta = {
  title: "Components/Documentation/CodeExample",
  component: CodeExample,
  tags: ["autodocs"],
  args: { code: "<Button>Lagre</Button>", children: <Button>Lagre</Button> },
  parameters: {
    docs: {
      description: {
        component: `### Use it when

a page documents a component (the documentation portal) and shows one fixed example of it: the example drawn, and the code that draws it under it, as an app writes it. The portal shows one for each of a component's stories, after its \`Playground\`.

### Do not use it when

the reader should try the props (\`Playground\`), or the page is an app's: an app shows no code.

### Accessibility

**Handled by the component**

- The code is a figure named «Kode», reached with Tab where its lines scroll ([1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships), [2.1.1 Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard)).

**You check**

- \`code\` draws what \`children\` is: written from the same story (\`withArgs\`, \`jsxOf\`), not by hand.
- A heading before it says which example it is ([2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels)).

### Related

\`Playground\`, \`PropsTable\``,
      },
    },
  },
} satisfies Meta<typeof CodeExample>
export default meta
type Story = StoryObj<typeof meta>

/** One button and its code. */
export const Default: Story = {}

/** Code over several lines keeps its layout, and a long line scrolls inside its box. */
export const SeveralLines: Story = {
  args: {
    code: `<Inline>\n  <Button type="submit" name="handling" value="kjor" icon="refresh">Kjør på nytt</Button>\n  <Button type="button">Avbryt</Button>\n</Inline>`,
    children: (
      <Inline>
        <Button type="submit" name="handling" value="kjor" icon="refresh">
          Kjør på nytt
        </Button>
        <Button type="button">Avbryt</Button>
      </Inline>
    ),
  },
}
