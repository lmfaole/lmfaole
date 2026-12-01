import type { CataloguedProp } from "../../lib/playground"
import { Badge } from "../badge/badge"
import { Markdown } from "../markdown/markdown"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "../ui/table"

/** Code inside a cell, as `Markdown` draws code in a line of text. */
const CODE = "bg-muted rounded px-1 py-0.5 font-mono text-[0.9em] break-words"

/**
 * A component's props, or the fields of a type one of them takes, as a table: each one's name, its type as the source writes it, what it
 * is when it is not passed, and what it is for. What the documentation portal shows under a component's `Playground`, from the catalogue
 * (`scripts/manifest.mjs`), which lists the required ones first. The column of what it is when not passed is left out where none has one.
 */
export function PropsTable({
  caption,
  rows,
}: {
  /** What the table lists, said above it and to a screen reader as its name («Egenskaper for Button»). */
  caption: string
  /** The props or fields, in the order they are read: the catalogue's, required first. */
  rows: readonly CataloguedProp[]
}) {
  const defaults = rows.some((row) => row.default !== undefined)
  return (
    <Table>
      <TableCaption className="mt-0 mb-2 text-left [caption-side:top]">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Navn</TableHead>
          <TableHead scope="col">Type</TableHead>
          {defaults ? <TableHead scope="col">Standard</TableHead> : null}
          <TableHead scope="col">Beskrivelse</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.name}>
            <TableHead scope="row" className="align-top font-normal">
              <span className="flex flex-wrap items-center gap-2">
                <code className={CODE}>{row.name}</code>
                {row.required ? <Badge tone="muted">Påkrevd</Badge> : null}
              </span>
            </TableHead>
            <TableCell className="align-top whitespace-normal">
              <code className={CODE}>{row.type}</code>
            </TableCell>
            {defaults ? <TableCell className="align-top">{row.default === undefined ? null : <code className={CODE}>{row.default}</code>}</TableCell> : null}
            <TableCell className="align-top whitespace-normal">
              {row.description === undefined ? null : <Markdown source={row.description} size="sm" />}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
