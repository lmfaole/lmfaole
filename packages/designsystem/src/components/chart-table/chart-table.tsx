import { formatChartValue } from "../../lib/chart-format"
import type { ChartRow } from "../../lib/chart-rows"
import { Disclosure } from "../disclosure/disclosure"

/**
 * The exact values a chart only draws, as a table anyone can open («Vis tallene»): the chart itself takes no keyboard focus and a tooltip
 * is for a pointer, so the numbers are there for a screen reader and for a reader who has no pointer (a phone). Always there under every
 * chart; the W3C asks that the long description is for everyone.
 */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  /** What the table holds, for a screen reader: usually the chart's name. */
  caption: string
  /** The column headings, the category's first. */
  columns: readonly string[]
  /** One row per category: its name, then its values in the order of `columns`. */
  rows: readonly ChartRow[]
}) {
  return (
    <Disclosure summary="Vis tallene">
      <table className="w-full border-collapse text-left text-sm tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="text-muted-foreground py-1 pr-4 text-xs font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <th scope="row" className="py-1 pr-4 font-normal">
                {row[0]}
              </th>
              {row.slice(1).map((value, column) => (
                <td key={column} className="py-1 pr-4">
                  {typeof value === "number" ? formatChartValue(value) : value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Disclosure>
  )
}
