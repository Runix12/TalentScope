import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { ABN_DERIVED, ABN_PALETTE, contrastRatio } from "@/lib/brand/tokens";

const AA_TEXT = 4.5;
const AA_UI = 3;

describe("brand token contrast (WCAG 2.x)", () => {
  it.each([
    ["body text on surface", ABN_DERIVED.ink, ABN_PALETTE.surface, AA_TEXT],
    ["secondary text on white", ABN_DERIVED.navyText, ABN_PALETTE.white, AA_TEXT],
    ["secondary text on surface", ABN_DERIVED.navyText, ABN_PALETTE.surface, AA_TEXT],
    ["teal text on white", ABN_DERIVED.tealText, ABN_PALETTE.white, AA_TEXT],
    ["headings (navy) on white", ABN_PALETTE.navy, ABN_PALETTE.white, AA_TEXT],
    ["white on navy (sidebar, primary button)", ABN_PALETTE.white, ABN_PALETTE.navy, AA_TEXT],
    ["pale-teal secondary text on navy sidebar", ABN_PALETTE.paleTeal, ABN_PALETTE.navy, AA_TEXT],
    ["focus ring (teal) on white", ABN_PALETTE.teal, ABN_PALETTE.white, AA_UI],
    ["sidebar focus ring (cyan) on navy", ABN_PALETTE.cyan, ABN_PALETTE.navy, AA_UI],
  ])("%s", (_label, fg, bg, min) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  it("keeps the CSS custom properties in sync with the token module", () => {
    const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8").toLowerCase();
    for (const hex of [...Object.values(ABN_PALETTE), ...Object.values(ABN_DERIVED)]) {
      if (hex === "#FFFFFF" || hex === "#000000") continue;
      expect(css).toContain(hex.toLowerCase());
    }
  });
});
