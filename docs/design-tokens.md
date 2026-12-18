# Design tokens — implementation of the ABN brand

Source: `docs/brand.md`. Implemented in `src/app/globals.css` (CSS custom properties mapped to
Tailwind v4 theme tokens) and mirrored in `src/lib/brand/tokens.ts` for contrast tests
(`tests/unit/brand-contrast.test.ts`).

## Semantic tokens

| Token | Value | Use |
|---|---|---|
| `background` | surface `#F5F9FA` | App content background |
| `foreground` | ink `#001A29` (navy 35 % + black) | Body text |
| `card`, `popover` | white | Surfaces |
| `primary` / `primary-foreground` | navy / white | Primary buttons, headings |
| `secondary` | pale-teal 45 % on white | Soft fills, icon chips |
| `muted-foreground` | navy-text `#336D90` (navy 80 % + white) | Secondary text |
| `accent` | pale-teal 35 % on white | Hover states |
| `border` | steel 40 % on white | Card and table borders |
| `input` | gray `#BFBFBF` | Form control borders |
| `ring` | teal | Focus ring on light backgrounds |
| `sidebar` | navy | Sidebar background |
| `sidebar-primary`, `sidebar-ring` | cyan | Active indicator, focus ring on navy |
| `chart-1..5` | navy, teal, cyan, steel, muted | Charts |
| `destructive`, `success`, `warning` | `#B42318`, `#2E7D4F`, `#9A6700` | Status only, used sparingly (outside palette, per brand.md) |

Direct brand utilities are also available: `bg-abn-navy`, `text-abn-teal-text`,
`border-abn-pale-teal`, `bg-abn-gradient`, ...

## Accessibility deviations from brand.md

- **Secondary text**: brand.md suggests muted `#6499A2` on light backgrounds; it reaches only
  ~3.2:1 on white (fails WCAG AA for body text). The UI uses a navy tint `#336D90` (≥ 4.5:1).
  `#6499A2` remains available as `abn-muted` for large or decorative elements.
- **Teal text**: teal `#1B93A5` on white is ~3.6:1; text uses `#146E7C` (teal + black). Teal
  itself is used for rules, borders, icons and the focus ring (≥ 3:1 for UI components).
- **Focus rings**: brand.md suggests cyan; cyan on white is ~2.0:1, so light areas use teal and
  the navy sidebar uses cyan (≥ 3:1).

## Typography

Montserrat 400/600 (headings, `font-heading`) and Inter 300/400 (body, `font-sans`), loaded
with `next/font/google` (self-hosted at build time, no runtime request to Google).

## Logo

- `public/brand/logo-color.svg` — official logo, used unchanged on white (sidebar tile).
- `public/brand/logo-mark.svg` — the same file with only the `viewBox` cropped to the square
  ABN mark (no redrawing or recolouring); used in the collapsed sidebar.
- `src/app/icon.png`, `apple-icon.png` — rasterised from `logo-mark.svg` for favicons.

No white logo exists yet; on navy the logo is placed on a white tile (brand.md).
