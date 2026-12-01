import { strict as assert } from "node:assert"
import { test } from "node:test"

import { controlsOf, jsxOf, valuesOf, withArgs, type CataloguedProp } from "./playground.ts"

const prop = (name: string, type: string, required = false): CataloguedProp => ({ name, type, required })

test("a simple prop is a control of its kind, and a prop that takes data, a handler or an element is not one", () => {
  const controls = controlsOf(
    [
      prop("children", "string", true),
      prop("disabled", "boolean"),
      prop("type", '"button" | "submit"'),
      prop("tone", "Tone"),
      prop("max", "number"),
      prop("hint", "string | undefined"),
      prop("items", "readonly Crumb[]", true),
      prop("onClick", "() => void"),
      prop("icon", "ReactNode"),
      prop("size", "keyof typeof SIZES"),
    ],
    [{ name: "Tone", type: '"default" | "muted" | "destructive"' }],
  )
  assert.deepEqual(controls, [
    { kind: "text", prop: "children" },
    { kind: "boolean", prop: "disabled" },
    { kind: "choice", prop: "type", options: ["button", "submit"], optional: true },
    { kind: "choice", prop: "tone", options: ["default", "muted", "destructive"], optional: true },
    { kind: "number", prop: "max" },
    { kind: "text", prop: "hint" },
  ])
  assert.deepEqual(controlsOf([prop("level", '"yellow" | "red"', true)])[0], { kind: "choice", prop: "level", options: ["yellow", "red"], optional: false })
  assert.deepEqual(controlsOf([prop("format", '() => "a" | "b"')]), [], "a union inside a function is the function's")
})

test("the form's values are the props: a checkbox off is false, and an empty field is a prop not passed", () => {
  const controls = controlsOf([prop("disabled", "boolean"), prop("look", '"a" | "b"'), prop("max", "number"), prop("label", "string")])
  const form = new Map([
    ["look", ""],
    ["max", "3"],
    ["label", ""],
  ])
  assert.deepEqual(
    valuesOf(controls, (name) => form.get(name) ?? null),
    { disabled: false, max: 3 },
  )
  assert.deepEqual(
    valuesOf(controls, (name) => ({ disabled: "on", look: "b", max: "x" })[name] ?? null),
    { disabled: true, look: "b" },
  )
})

test("the code is the JSX an app writes: strings quoted, true bare, data in braces, children between the tags", () => {
  assert.equal(jsxOf("Button", { children: "Lagre", disabled: true, type: "submit" }), '<Button disabled type="submit">Lagre</Button>')
  assert.equal(jsxOf("Badge", { tone: undefined, children: "Ny" }), "<Badge>Ny</Badge>")
  assert.equal(jsxOf("Progress", { value: 3, max: 10, label: 'Steg "to"' }), '<Progress value={3} max={10} label={"Steg \\"to\\""} />')
  assert.equal(jsxOf("Pager", { previous: { href: "#a", label: "A" } }), '<Pager previous={{ href: "#a", label: "A" }} />')
  const long = jsxOf("Breadcrumbs", {
    items: [
      { href: "/hjem", label: "Hjem" },
      { href: "/medier", label: "Medier" },
      { href: "/medier/musikk", label: "Musikk" },
    ],
  })
  assert.equal(long, '<Breadcrumbs items={[{ href: "/hjem", label: "Hjem" }, /* … 2 more */]} />', "a long list is its first item and how many more")
  assert.equal(
    jsxOf("TextField", { label: "Brukernavn på GitHub", name: "github", hint: "Det du logger inn med", placeholder: "octocat", optional: true }),
    '<TextField\n  label="Brukernavn på GitHub"\n  name="github"\n  hint="Det du logger inn med"\n  placeholder="octocat"\n  optional\n/>',
    "a prop on each line where they do not fit on one",
  )
  assert.equal(
    jsxOf("Overlay", { title: "Meny", onClose: () => {}, children: { $$typeof: Symbol("react") } }),
    '<Overlay title="Meny" onClose={() => {}}>…</Overlay>',
  )
})

test("a story's render is written with its args in: the element of only args as their JSX, a spread as attributes, a read as its value", () => {
  assert.equal(withArgs("<Button {...args} />", "args", { children: "Lagre", disabled: true }), "<Button disabled>Lagre</Button>")
  assert.equal(
    withArgs('<div className="grid">\n  <List {...args} />\n</div>', "args", {
      label: "Spill du har spilt",
      empty: "Ingen ennå, men de kommer",
      hint: "Det du har spilt i år",
    }),
    '<div className="grid">\n  <List\n    label="Spill du har spilt"\n    empty="Ingen ennå, men de kommer"\n    hint="Det du har spilt i år"\n  />\n</div>',
    "a long one keeps the indentation of its line",
  )
  assert.equal(
    withArgs('<Table {...args} caption="Ny">x</Table>', "args", { dense: true, children: "y" }),
    '<Table dense caption="Ny">x</Table>',
    "children stay as written",
  )
  assert.equal(withArgs('<Table {...args} caption="Ny" />', "args", {}), '<Table caption="Ny" />')
  assert.equal(
    withArgs('<Inline justify={args.justify ?? "start"}>{boxes(2)}</Inline>', "args", { justify: "between" }),
    '<Inline justify="between">{boxes(2)}</Inline>',
  )
  assert.equal(
    withArgs('<Inline justify={args.justify ?? "start"}>x</Inline>', "args", {}),
    '<Inline justify="start">x</Inline>',
    "the fallback where the arg is not given",
  )
  assert.equal(withArgs("<WeatherStage symbol={args.symbol} page />", "args", {}), "<WeatherStage page />")
})
