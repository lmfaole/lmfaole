"use client"

import { Component, createElement, useId, useState, type ElementType, type FormEvent, type ReactNode } from "react"

import { valuesOf, jsxOf, type Control } from "../lib/playground"
import { CheckboxList } from "./checkbox-list"
import { Text } from "./text"
import { TextField } from "./text-field"
import { NativeSelect, NativeSelectOption } from "./ui/native-select"

/** The block of code, as `Prose` draws one: one box, the inline look of `code` turned off inside it. */
const CODE_BLOCK = "bg-muted overflow-x-auto rounded-lg p-4 font-mono text-sm leading-relaxed"

/** An example that throws on a combination of values says so where it would be, instead of taking the page down with it. */
class Contained extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  override render(): ReactNode {
    return this.state.failed ? <Text role="quiet">Kan ikke vises med disse verdiene.</Text> : this.props.children
  }
}

/** The values the controls start with: the example's own, where it was given one of a control's props. */
function startOf(controls: readonly Control[], args: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(controls.flatMap((control) => (args[control.prop] === undefined ? [] : [[control.prop, args[control.prop]]])))
}

/**
 * A component to try: the example drawn with the values of the controls beside it, and the JSX of those values under it, so what a reader
 * sees is also what they would write. The documentation portal puts one first on a component's page. The controls are the component's
 * simple props (`controlsOf` in `lib/playground`); the rest keep `args`, the example's own values.
 *
 * The controls are a form the browser keeps: the design system's own fields, read on every change (`FormData`), so nothing here holds
 * what a field already holds. The controls stand beside the example from 56rem of room and under it narrower, and each is labelled by its
 * prop's name, which is what the code says too.
 */
export function Playground({ name, component, controls, args = {} }: {
  /** The component's name, as the code writes it (`Button`). */
  name: string
  /** The component itself. */
  component: ElementType
  /** Its simple props as controls, from `controlsOf`. */
  controls: readonly Control[]
  /** The example's values (a story's `args`): where the controls start, and what the props that are not controls keep. */
  args?: Readonly<Record<string, unknown>>
}) {
  const id = useId()
  const [values, setValues] = useState(() => startOf(controls, args))
  const props = { ...args, ...values }
  const flags = controls.filter((control) => control.kind === "boolean")
  const field = (prop: string) => `${id}-${prop}`

  const read = (event: FormEvent<HTMLFormElement>) => {
    const form = new FormData(event.currentTarget)
    const on = new Set(form.getAll(field("flags")).map(String))
    setValues(valuesOf(controls, (prop) => (flags.some((flag) => flag.prop === prop) ? (on.has(prop) ? "on" : null) : (form.get(field(prop))?.toString() ?? null))))
  }

  return (
    <div className="@container" data-playground="">
      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="border-border bg-background flex min-h-40 min-w-0 items-center justify-center rounded-xl border p-6">
          <Contained key={JSON.stringify(values)}>{createElement(component, props)}</Contained>
        </div>
        {controls.length === 0 ? null : (
          <form aria-labelledby={field("title")} className="grid content-start gap-4" onInput={read} onChange={read} onSubmit={(event) => event.preventDefault()}>
            <p id={field("title")} className="text-sm font-semibold">
              Egenskaper
            </p>
            {flags.length === 0 ? null : (
              <CheckboxList
                name={field("flags")}
                legend="Av og på"
                values={flags.filter((flag) => props[flag.prop] === true).map((flag) => flag.prop)}
                options={flags.map((flag) => ({ value: flag.prop, label: flag.prop }))}
              />
            )}
            {controls.map((control) => {
              const start = props[control.prop]
              if (control.kind === "choice")
                return (
                  <div key={control.prop} className="grid justify-items-start gap-1">
                    <label htmlFor={field(control.prop)} className="text-sm font-medium">
                      {control.prop}
                    </label>
                    <NativeSelect id={field(control.prop)} name={field(control.prop)} defaultValue={typeof start === "string" ? start : ""}>
                      {control.optional ? <NativeSelectOption value="">(ingen)</NativeSelectOption> : null}
                      {control.options.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                )
              if (control.kind === "text" || control.kind === "number")
                return <TextField key={control.prop} name={field(control.prop)} label={control.prop} value={start === undefined ? "" : String(start)} verbatim />
              return null
            })}
          </form>
        )}
      </div>
      <figure className="mt-4 grid gap-1">
        <figcaption className="text-sm font-semibold">Kode</figcaption>
        {/* A long line scrolls inside the box, so the box is reached with Tab and scrolled with the arrows. */}
        <pre tabIndex={0} className={CODE_BLOCK}>
          <code>{jsxOf(name, props)}</code>
        </pre>
      </figure>
    </div>
  )
}
