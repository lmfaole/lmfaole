import { FieldError } from "../field-error/field-error"
import { Text } from "../text/text"

export type CheckboxListOption = {
  /** What is sent for it when it is ticked. */
  value: string
  /** Its name, the row's label. */
  label: string
  /** A line under the label on what it is. */
  description?: string
}

/**
 * Some of a list, as native checkboxes in one bordered list under each other: what to show on a front page, which kinds to follow.
 * `values` are the ones ticked when the page is drawn. Each row is its label, so the whole row is the target. Sent as the same `name`
 * once per ticked box (`formData.getAll(name)`); none ticked sends nothing, so the server reads an empty list as «none» only from a form
 * that had the list. Works without JavaScript.
 */
export function CheckboxList({
  name,
  legend,
  values = [],
  options,
  hint,
  error,
}: {
  /** The field sent once per ticked box, and the list's `id`. */
  name: string
  /** What the list is of, over it: «Vis på forsiden». */
  legend: string
  /** The ones ticked when the page is drawn. */
  values?: readonly string[]
  /** The boxes, in the order shown. */
  options: readonly CheckboxListOption[]
  /** A line under the legend that helps choose. */
  hint?: string
  /** The server's word on what is wrong, under the legend (`FieldError`). */
  error?: string
}) {
  const hintId = `${name}-hint`
  const errorId = `${name}-error`
  const described = [hint === undefined ? null : hintId, error === undefined ? null : errorId].filter((id) => id !== null).join(" ")
  return (
    <fieldset id={name} className="grid min-w-0 gap-2" aria-describedby={described === "" ? undefined : described} data-field="">
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {hint === undefined ? null : (
        <Text role="quiet" id={hintId}>
          {hint}
        </Text>
      )}
      {error === undefined ? null : <FieldError id={errorId}>{error}</FieldError>}
      <ul className={`divide-border bg-background divide-y rounded-lg border ${error === undefined ? "border-border" : "border-destructive"}`}>
        {options.map((option) => (
          <li key={option.value}>
            <label className="hover:bg-muted/40 has-focus-visible:ring-ring flex cursor-pointer items-start gap-3 px-3 py-2.5 has-focus-visible:ring-2 has-focus-visible:ring-inset">
              <input
                data-haptic="selection"
                type="checkbox"
                name={name}
                value={option.value}
                defaultChecked={values.includes(option.value)}
                aria-invalid={error === undefined ? undefined : true}
                className="accent-primary mt-1 size-4 shrink-0"
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="font-medium">{option.label}</span>
                {option.description === undefined ? null : <span className="text-muted-foreground text-sm">{option.description}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
