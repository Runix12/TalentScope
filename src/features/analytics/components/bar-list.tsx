export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** 0–1 share that sets the bar length. */
  share: number;
  /** Text after the value, e.g. "38%". */
  note?: string;
  description: string;
}

/**
 * Horizontal single-series bars (one hue), labelled per row, value at the tip.
 * Each row is focusable with a full description; a table view follows.
 */
export function BarList({ title, rows, unit }: { title: string; rows: BarRow[]; unit: string }) {
  return (
    <figure className="space-y-3">
      <ul aria-label={title} className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(7rem,11rem)_1fr] items-center gap-3 text-sm"
          >
            <span className="truncate font-light">{row.label}</span>
            <span
              tabIndex={0}
              aria-label={row.description}
              title={row.description}
              className="flex items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-abn-navy/40"
            >
              <span className="h-4 flex-1">
                <span
                  className="block h-full rounded-r-[4px] bg-abn-teal"
                  style={{
                    width: `${Math.max(0, Math.min(1, row.share)) * 100}%`,
                    minWidth: row.value ? "2px" : 0,
                  }}
                />
              </span>
              <span className="w-20 shrink-0 text-right tabular-nums">
                {row.value}
                {row.note ? (
                  <span className="ml-1 text-xs font-light text-muted-foreground">{row.note}</span>
                ) : null}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-abn-navy underline-offset-4 hover:underline">
          Show as table
        </summary>
        <table className="mt-2 w-full text-left text-sm">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b text-xs font-light text-muted-foreground">
              <th scope="col" className="py-1 font-normal">
                Category
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                {unit}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b last:border-0">
                <td className="py-1 font-light">{row.label}</td>
                <td className="py-1 text-right tabular-nums">
                  {row.value}
                  {row.note ? ` (${row.note})` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
