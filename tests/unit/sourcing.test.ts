import { describe, expect, it } from "vitest";

import { parseCsv } from "@/lib/sourcing/csv";
import { csvImportAdapter, referenceFor } from "@/lib/sourcing/csv-import";
import { buildDedupeIndex, classifyProfile, addToIndex } from "@/lib/sourcing/dedupe";
import type { NormalizedProfile } from "@/lib/sourcing/adapter";

describe("CSV reader", () => {
  it("reads Belgian Excel exports: BOM, semicolons, quotes and CRLF", () => {
    const table = parseCsv(
      '\uFEFFNaam;Bedrijf;Notes\r\n"De Smet, An";"ACME ""Clean"" NV";"line1\nline2"\r\n\r\n',
    );
    expect(table.delimiter).toBe(";");
    expect(table.headers).toEqual(["Naam", "Bedrijf", "Notes"]);
    expect(table.rows).toEqual([["De Smet, An", 'ACME "Clean" NV', "line1\nline2"]]);
  });

  it("detects commas", () => {
    expect(parseCsv("a,b\n1,2").rows).toEqual([["1", "2"]]);
  });
});

describe("CSV import adapter", () => {
  const csv = [
    "Voornaam,Achternaam,E-mail,Functie,Bedrijf,Regio,Talen,Skills,Profile URL,Geboortedatum",
    "Jan,Peeters,JAN@Example.test,Validation engineer,Pharma NV,Vlaanderen,Nederlands;Frans,GMP;HVAC,http://insecure.test,1980-01-01",
    ",,,,,,,,,",
    "Marie,Dubois,not-an-email,,,Wallonie,français,,https://example.test/marie,",
    ",,x@example.test,Engineer,,,,,,",
  ].join("\n");

  it("maps NL/FR headers, normalises values and ignores unknown columns", () => {
    const result = csvImportAdapter.read(csv);
    expect(result.errors).toEqual([]);
    expect(result.columns).not.toContain("birthDate");
    const [jan, marie, noName] = result.rows;
    expect(jan).toMatchObject({
      ok: true,
      row: 2,
      profile: {
        fullName: "Jan Peeters",
        email: "jan@example.test",
        headline: "Validation engineer",
        currentTitle: "Validation engineer",
        currentCompany: "Pharma NV",
        region: "flanders",
        languages: ["nl", "fr"],
        skills: ["GMP", "HVAC"],
        profileUrl: null,
        sourceReference: "email:jan@example.test",
      },
    });
    expect(jan!.ok && jan!.warnings).toEqual(["Profile link ignored (needs https://)."]);
    expect(JSON.stringify(jan)).not.toContain("1980");
    expect(marie).toMatchObject({
      ok: true,
      profile: { email: null, region: "wallonia", languages: ["fr"] },
    });
    expect(noName).toMatchObject({ ok: false, error: "No name." });
  });

  it("rejects files without a name column or with too many rows", () => {
    expect(csvImportAdapter.read("Email\nx@example.test").errors[0]).toMatch(/name column/);
    const big = ["Name", ...Array.from({ length: 501 }, (_, i) => `Person ${i}`)].join("\n");
    expect(csvImportAdapter.read(big).errors[0]).toMatch(/maximum per import is 500/);
  });

  it("does not import rows that mention protected characteristics", () => {
    const result = csvImportAdapter.read("Name,Headline\nAn,Young engineer, recently married");
    expect(result.rows[0]).toMatchObject({ ok: false });
  });

  it("builds stable source references", () => {
    const base = {
      externalId: null,
      email: null,
      fullName: "Ané  Janssens",
      currentCompany: "X",
      profileUrl: null,
    };
    expect(referenceFor(base)).toBe(referenceFor({ ...base, fullName: "ane janssens" }));
    expect(referenceFor({ ...base, externalId: "42" })).toBe("id:42");
  });
});

describe("deduplication", () => {
  const profile = (over: Partial<NormalizedProfile>): NormalizedProfile => ({
    fullName: "Jan Peeters",
    email: null,
    phone: null,
    headline: null,
    currentTitle: null,
    currentCompany: null,
    location: null,
    region: null,
    languages: [],
    profileUrl: null,
    skills: [],
    sourceReference: "id:1",
    ...over,
  });
  const index = () =>
    buildDedupeIndex(
      [
        {
          id: "c1",
          fullName: "Jan Peeters",
          currentCompany: "Pharma NV",
          email: "jan@example.test",
        },
      ],
      [{ provider: "ats_export", sourceReference: "id:7", candidateId: "c1" }],
    );

  it("treats a known source reference or e-mail as the same person", () => {
    expect(classifyProfile(profile({ sourceReference: "id:7" }), "ats_export", index())).toEqual({
      kind: "duplicate",
      candidateId: "c1",
      by: "source",
    });
    expect(
      classifyProfile(profile({ email: "JAN@example.test" }), "event_attendees", index()),
    ).toMatchObject({
      kind: "duplicate",
      by: "email",
    });
  });

  it("sends a same-name match to review instead of merging, accent-insensitively", () => {
    expect(
      classifyProfile(
        profile({ fullName: "Ján Peeters", currentCompany: "pharma nv" }),
        "x",
        index(),
      ),
    ).toMatchObject({
      kind: "needs_review",
      sameCompany: true,
    });
    expect(classifyProfile(profile({ currentCompany: "Other" }), "x", index())).toMatchObject({
      kind: "needs_review",
      sameCompany: false,
    });
    expect(classifyProfile(profile({ fullName: "Els Claes" }), "x", index())).toEqual({
      kind: "new",
    });
  });

  it("catches repeats inside the same file", () => {
    const idx = index();
    const p = profile({ fullName: "Els Claes", sourceReference: "hash:abc" });
    addToIndex(
      idx,
      { id: "c2", fullName: p.fullName, currentCompany: null, email: null },
      { provider: "x", sourceReference: "hash:abc" },
    );
    expect(classifyProfile(p, "x", idx)).toMatchObject({ kind: "duplicate", candidateId: "c2" });
  });
});
