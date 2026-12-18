/**
 * ABN Cleanroom Technology palette (docs/brand.md). These values mirror the CSS
 * custom properties in src/app/globals.css and exist so contrast can be tested.
 * Components must use Tailwind theme tokens, never these hex values directly.
 */
export const ABN_PALETTE = {
  navy: "#004974",
  teal: "#1B93A5",
  cyan: "#00C7E5",
  lightCyan: "#AFF4FF",
  paleTeal: "#AFDCDF",
  steel: "#86BCBF",
  muted: "#6499A2",
  gray: "#BFBFBF",
  surface: "#F5F9FA",
  white: "#FFFFFF",
  black: "#000000",
} as const;

/**
 * Derived tints (palette colour mixed with white or black) used where a raw
 * palette colour fails WCAG AA contrast for body-size text. Documented in
 * docs/design-tokens.md.
 */
export const ABN_DERIVED = {
  /** navy 80% + white: secondary text on light backgrounds (AA on white and surface). */
  navyText: "#336D90",
  /** teal 75% + black: teal text/links on light backgrounds (AA). */
  tealText: "#146E7C",
  /** body text: navy 35% + black. */
  ink: "#001A29",
} as const;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const normalized = hex.replace("#", "");
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.x contrast ratio between two hex colours. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
