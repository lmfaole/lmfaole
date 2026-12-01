import { useId, type ReactNode } from "react"

import { CommandButton } from "../internal/command-button"
import { Overlay } from "../overlay/overlay"

/** A picture that opens larger in a dialog on a tap; `children` is the picture as it sits on the page. */
export function ImageLightbox({
  src,
  name,
  children,
}: {
  /** The larger picture the dialog shows. */
  src: string
  /** What the picture is of: its alt text, the dialog's name and the button's «Vis … større». */
  name: string
  /** The picture as it sits on the page, the button that opens the dialog. */
  children: ReactNode
}) {
  const id = `image-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  return (
    <>
      <CommandButton command="show-modal" commandFor={id} look="zoom" label={`Vis ${name} større`}>
        {children}
      </CommandButton>
      <Overlay id={id} variant="dialog" title={name} hideTitle>
        <img src={src} alt={name} loading="lazy" decoding="async" className="h-auto max-h-[70vh] w-full rounded-md object-contain" />
      </Overlay>
    </>
  )
}
