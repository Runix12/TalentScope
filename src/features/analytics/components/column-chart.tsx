import { cn } from "@/lib/utils";

export interface Column {
  key: string;
  /** Short label under the column. */
  label: string;
  value: number;
  /** Full text for the tooltip and the table, e.g. "Week of 21 Dec 2026: 12 profiles". */
  description: string;
}

function niceMax(value: number): number {
  if (value <= 5) return 5;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => value / s <= 5) ?? magnitude * 10;
  return Math.ceil(value / step) * step;
}

/**
 * Single-series column chart in plain HTML: one hue (ABN teal), thin columns with
 * a 4px rounded top on one baseline, recessive gridlines, an optional dashed
 * reference band, a hover/focus tooltip per column and a table view.
 */
export function ColumnChart({
  title,
  columns,
  unit,
  reference,
  highlightLast,
}: {
  title: string;
  columns: Column[];
  unit: string;
  /** e.g. the 10–25 weekly target. */
  reference?: { label: string; min: number; max: number };
  /** Draws the last column lighter (e.g. the unfinished current week). */
  highlightLast?: string;
}) {
  const top = niceMax(Math.max(1, ...columns.map((c) => c.value), reference?.max ?? 0));
  const pct = (v: number) => `${(v / top) * 100}%`;
  const ticks = [0, top / 2, top];

  return (
    <figure className="space-y-3">
      <div className="flex gap-2">
        <div
          className="relative h-44 w-8 shrink-0 text-right text-[11px] font-light text-muted-foreground"
          aria-hidden="true"
        >
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: pct(t) }}>
              {t}
            </span>
          ))}
        </div>
        <div className="relative h-44 flex-1">
          {ticks.map((t) => (
            <div
              key={t}
              aria-hidden="true"
              className="absolute inset-x-0 h-px bg-border"
              style={{ bottom: pct(t) }}
            />
          ))}
          {reference ? (
            <div aria-hidden="true">
              <div
                className="absolute inset-x-0 bg-abn-pale-teal/25"
                style={{
                  bottom: pct(reference.min),
                  height: `${((reference.max - reference.min) / top) * 100}%`,
                }}
              />
              {[reference.min, reference.max].map((v) => (
                <div
                  key={v}
                  className="absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground/70"
                  style={{ bottom: pct(v) }}
                />
              ))}
              <span
                className="absolute right-1 -translate-y-1 text-[11px] font-light text-muted-foreground"
                style={{ bottom: pct(reference.max) }}
              >
                {reference.label}
              </span>
            </div>
          ) : null}
          <ul className="absolute inset-0 flex items-end gap-0.5" aria-label={title}>
            {columns.map((c, i) => {
              const muted = highlightLast !== undefined && i === columns.length - 1;
              return (
                <li
                  key={c.key}
                  className="group relative flex h-full flex-1 items-end justify-center"
                >
                  <span
                    tabIndex={0}
                    aria-label={c.description}
                    className="relative flex h-full w-full max-w-6 cursor-default items-end justify-center outline-none focus-visible:ring-2 focus-visible:ring-abn-navy/40"
                  >
                    <span
                      className={cn(
                        "block w-full rounded-t-[4px]",
                        muted ? "bg-abn-teal/40" : "bg-abn-teal",
                        c.value === 0 && "h-0",
                      )}
                      style={c.value ? { height: pct(c.value) } : undefined}
                    />
                  </span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max max-w-56 -translate-x-1/2 rounded-md border bg-white px-2 py-1 text-xs text-foreground shadow-sm group-focus-within:block group-hover:block"
                  >
                    {c.description}
                    {muted ? ` (${highlightLast})` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div
        className="flex gap-0.5 pl-10 text-[11px] font-light text-muted-foreground"
        aria-hidden="true"
      >
        {columns.map((c, i) => (
          <span key={c.key} className="flex-1 text-center">
            {i % 2 === columns.length % 2 || columns.length <= 6 ? c.label : ""}
          </span>
        ))}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-abn-navy underline-offset-4 hover:underline">
          Show as table
        </summary>
        <table className="mt-2 w-full text-left text-sm">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b text-xs font-light text-muted-foreground">
              <th scope="col" className="py-1 font-normal">
                Period
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                {unit}
              </th>
            </tr>
          </thead>
          <tbody>
            {columns.map((c) => (
              <tr key={c.key} className="border-b last:border-0">
                <td className="py-1 font-light">{c.label}</td>
                <td className="py-1 text-right tabular-nums">{c.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
