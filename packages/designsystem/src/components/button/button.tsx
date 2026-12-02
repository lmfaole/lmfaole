import type { IconName } from "../../lib/icons"
import { ActionButton } from "../internal/action"

/**
 * A button for a secondary action that does something on this page: reset, re-run the intro, cancel a download, use my position. It is
 * always the outline look and has one size: an app says what it does, never how it looks. The submit of a form is a `PendingButton` (the
 * only filled button), and an action that goes somewhere is a `LinkButton`.
 *
 * `onClick` is for a client component (an island); in a form, give `type="submit"` with `name` and `value`. `ariaLabel` names it in
 * full where its words lean on the row they stand in («Slett» → «Slett nedlastingen av …»).
 */
export function Button({
  type = "button",
  name,
  value,
  disabled = false,
  ariaLabel,
  onClick,
  icon,
  children,
}: {
  /** `submit` in a form, sending `name` and `value`; a plain button by default. */
  type?: "button" | "submit"
  /** The field it sends in a form, with `value`, so the server knows which button was pressed. */
  name?: string
  /** What it sends as `name` in a form. */
  value?: string
  /** It is shown but cannot be pressed. */
  disabled?: boolean
  /** Its full name, where the visible words lean on the row around it. */
  ariaLabel?: string
  /** What it does when pressed, in a client component (an island). */
  onClick?: () => void
  /** A symbol before the words, where it says the action faster. */
  icon?: IconName
  /** The words on the button: a verb, as in «Nullstill». */
  children: string
}) {
  return (
    <ActionButton type={type} name={name} value={value} disabled={disabled} ariaLabel={ariaLabel} onSelect={onClick} icon={icon} look="outline">
      {children}
    </ActionButton>
  )
}
