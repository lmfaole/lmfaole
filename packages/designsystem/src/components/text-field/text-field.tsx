import { describedBy } from "../../lib/described-by"
import { FieldError } from "../field-error/field-error"
import { Text } from "../text/text"

/** The label above the field, with «(valgfritt)» after it where the field is optional. */
function FieldLabel({ name, label, optional }: { name: string; label: string; optional: boolean }) {
  return (
    <label htmlFor={name} className="text-sm font-medium">
      {label}
      {optional ? <span className="text-muted-foreground font-normal"> (valgfritt)</span> : null}
    </label>
  )
}

/**
 * One native text input with everything the reader needs beside it: the label above (always visible, never a placeholder), a hint
 * for the format, and the error, tied to the input with `aria-describedby`. The error is shown in words with a symbol and begins with
 * a hidden «Feil:» for a screen reader. Validate on submit, not while typing, and give the same words here and in the
 * `FormErrorSummary`. Mark only the minority: `optional` writes «(valgfritt)» when most fields are required. `verbatim` (on by default) is for what is typed exactly (a username,
 * a code): no capital letter at the start and no spelling check; turn it off for words. `value` is what the field holds when the page is drawn. A `placeholder` is only an example of the format, never the label. Read-only is shown as text
 * in a `FactList`; avoid `disabled` and say why instead. `name` is the id of the field, so a summary can link to it.
 */
export function TextField({
  label,
  name,
  hint,
  error,
  optional = false,
  value,
  autoComplete,
  placeholder,
  verbatim = true,
}: {
  /** The field's name, always shown above it. */
  label: string
  /** The name it is sent under, and its id, so a `FormErrorSummary` can link to it. */
  name: string
  /** Help with the format, under the label and read with the field. */
  hint?: string | undefined
  /** What is wrong and how to fix it, shown above the field and read with it. */
  error?: string | undefined
  /** Writes «(valgfritt)» after the label, where most fields are required. */
  optional?: boolean
  /** What the field holds when the page is drawn. */
  value?: string | undefined
  /** What the browser may fill in (`username`, `email`), as the `autocomplete` attribute. */
  autoComplete?: string | undefined
  /** An example of the format, shown in the empty field; never the label. */
  placeholder?: string | undefined
  /** For what is typed exactly (a username, a code): no capital at the start and no spelling check; off for words. */
  verbatim?: boolean
}) {
  const hintId = `${name}-hint`
  const errorId = `${name}-error`
  const described = describedBy([hint === undefined ? null : hintId, error === undefined ? null : errorId])
  return (
    <div className="grid gap-1" data-field="">
      <FieldLabel name={name} label={label} optional={optional} />
      {hint === undefined ? null : (
        <Text role="quiet" id={hintId}>
          {hint}
        </Text>
      )}
      {error === undefined ? null : <FieldError id={errorId}>{error}</FieldError>}
      <input
        id={name}
        name={name}
        type="text"
        defaultValue={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        {...(verbatim ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } : {})}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={described}
        className={`border-muted-foreground bg-background focus-visible:ring-ring h-9 w-full rounded-md border px-3 text-base focus-visible:ring-2 focus-visible:outline-none ${error === undefined ? "" : "border-destructive"}`}
      />
    </div>
  )
}
