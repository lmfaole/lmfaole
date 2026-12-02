import { FieldError } from "../field-error/field-error"
import { Text } from "../text/text"

/**
 * A time of day, as the native `<input type="time">` (the device's own picker, the 24-hour clock in Norwegian), with the label above, a hint and the error as `TextField` has them.
 * `value` is `HH:MM`, and so is what is sent. It steps in quarters of an hour; the browser holds a time off a quarter as invalid, and the server checks it again.
 * Works without JavaScript.
 */
export function TimeField({
  name,
  label,
  value,
  hint,
  error,
}: {
  /** The name it is sent under, and its id, so a `FormErrorSummary` can link to it. */
  name: string
  /** The field's name, always shown above it. */
  label: string
  /** The time it holds when the page is drawn, as `HH:MM`. */
  value?: string
  /** Help with the time, under the label and read with the field. */
  hint?: string
  /** What is wrong and how to fix it, shown above the field and read with it. */
  error?: string
}) {
  const hintId = `${name}-hint`
  const errorId = `${name}-error`
  const described = [hint === undefined ? null : hintId, error === undefined ? null : errorId].filter((id) => id !== null).join(" ")
  return (
    <div className="grid justify-items-start gap-1" data-field="">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {hint === undefined ? null : (
        <Text role="quiet" id={hintId}>
          {hint}
        </Text>
      )}
      {error === undefined ? null : <FieldError id={errorId}>{error}</FieldError>}
      <input
        id={name}
        name={name}
        type="time"
        defaultValue={value}
        step={900}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={described === "" ? undefined : described}
        className={`border-muted-foreground bg-background focus-visible:ring-ring h-9 min-w-32 rounded-md border px-3 text-base tabular-nums focus-visible:ring-2 focus-visible:outline-none ${error === undefined ? "" : "border-destructive"}`}
      />
    </div>
  )
}
