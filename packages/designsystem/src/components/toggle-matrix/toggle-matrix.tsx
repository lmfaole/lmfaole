import { FieldError } from "../field-error/field-error"
import { Text } from "../text/text"
import "../../lib/css-variables"

export type ToggleMatrixAxis = {
  /** What is sent for it: a row's id is a box's value, a column's is in the box's name. */
  id: string
  /** Its name, as shown and read. */
  label: string
}

/**
 * Which of a list are on in each of a few groups, as native checkboxes: the sections shown in each part of the day. `rows` are the things (the sections), `columns` the groups
 * (the parts of the day). Each column is a group of its own, named by the column, with a checkbox for each row named by the row, sent as `name="<name>.<columnId>"` with
 * the row's id as its value, once per ticked box (`formData.getAll("show.morgen")`): a column with none ticked sends nothing, so the server reads it as «none» only from a form
 * that had the matrix. `values` are the rows ticked in each column when the page is drawn.
 *
 * From the width of a small tablet it is a table: the rows down the side, the columns across the top, a box in each cell. On a phone each column stands under the other as a
 * list, like `CheckboxList`. The same boxes in both (one set, laid out by CSS grid and subgrid), drawn on the server, so it works without JavaScript.
 */
export function ToggleMatrix({
  name,
  legend,
  rows,
  columns,
  values = {},
  hint,
  error,
}: {
  /** The start of every box's name (`<name>.<columnId>`), and the fieldset's id, so a `FormErrorSummary` can link to it. */
  name: string
  /** What the whole matrix is for, the fieldset's legend. */
  legend: string
  /** The things to turn on, down the side (the sections). */
  rows: readonly ToggleMatrixAxis[]
  /** The groups each thing is on in, across the top (the parts of the day). */
  columns: readonly ToggleMatrixAxis[]
  /** The ids of the rows ticked in each column when the page is drawn, by column id. */
  values?: Readonly<Record<string, readonly string[]>>
  /** Help with the choice, under the legend and read with the boxes. */
  hint?: string
  /** What is wrong and how to fix it, under the legend and read with the boxes. */
  error?: string
}) {
  const hintId = `${name}-hint`
  const errorId = `${name}-error`
  const described = [hint === undefined ? null : hintId, error === undefined ? null : errorId].filter((id) => id !== null).join(" ")
  const span = rows.length + 1
  return (
    <fieldset id={name} className="grid min-w-0 gap-2" aria-describedby={described === "" ? undefined : described} data-field="">
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {hint === undefined ? null : (
        <Text role="quiet" id={hintId}>
          {hint}
        </Text>
      )}
      {error === undefined ? null : <FieldError id={errorId}>{error}</FieldError>}
      <div
        className={`grid gap-3 sm:grid-cols-(--toggle-matrix-columns) sm:gap-0 sm:overflow-hidden sm:rounded-lg sm:border ${error === undefined ? "sm:border-border" : "sm:border-destructive"}`}
        style={{ "--toggle-matrix-columns": `minmax(0, 1fr) repeat(${columns.length}, minmax(4.5rem, max-content))`, "--toggle-matrix-rows": span }}
      >
        {/* The names of the rows down the side of the table: for the eye only, since each box carries its row's name. */}
        <div aria-hidden="true" className="hidden sm:row-span-(--toggle-matrix-rows) sm:grid sm:grid-rows-subgrid">
          <span className="bg-muted/40 border-border border-b" />
          {rows.map((row) => (
            <span key={row.id} className="border-border flex items-center border-b px-3 py-2.5 font-medium last:border-b-0">
              {row.label}
            </span>
          ))}
        </div>
        {columns.map((column) => {
          const titleId = `${name}-${column.id}-title`
          const ticked = values[column.id] ?? []
          return (
            <div key={column.id} role="group" aria-labelledby={titleId} className="grid gap-1 sm:row-span-(--toggle-matrix-rows) sm:grid-rows-subgrid sm:gap-0">
              <span
                id={titleId}
                className="text-sm font-medium sm:bg-muted/40 sm:border-border sm:flex sm:items-center sm:justify-center sm:border-b sm:px-2 sm:py-2 sm:text-center"
              >
                {column.label}
              </span>
              <ul
                className={`divide-border bg-background divide-y rounded-lg border sm:contents ${error === undefined ? "border-border" : "border-destructive"}`}
              >
                {rows.map((row) => (
                  <li key={row.id} className="sm:border-border sm:grid sm:border-b sm:last:border-b-0">
                    <label className="hover:bg-muted/40 has-focus-visible:ring-ring flex cursor-pointer items-center gap-3 px-3 py-2.5 has-focus-visible:ring-2 has-focus-visible:ring-inset sm:justify-center">
                      <input
                        data-haptic="selection"
                        type="checkbox"
                        name={`${name}.${column.id}`}
                        value={row.id}
                        defaultChecked={ticked.includes(row.id)}
                        aria-invalid={error === undefined ? undefined : true}
                        className="accent-primary size-4 shrink-0"
                      />
                      <span className="font-medium sm:sr-only">{row.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
