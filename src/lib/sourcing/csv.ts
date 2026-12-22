/**
 * Small RFC 4180 CSV reader for recruiter exports. Handles quoted fields,
 * escaped quotes, CRLF line endings, a UTF-8 byte-order mark, and the
 * semicolon delimiter that Excel uses in Belgian locales.
 */

export interface CsvTable {
  headers: string[];
  rows: string[][];
  delimiter: "," | ";" | "\t";
}

function detectDelimiter(firstLine: string): CsvTable["delimiter"] {
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const candidates: CsvTable["delimiter"][] = [";", ",", "\t"];
  return candidates.reduce((best, ch) => (count(ch) > count(best) ? ch : best), ",");
}

export function parseCsv(input: string): CsvTable {
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const delimiter = detectDelimiter(firstLine);

  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === delimiter) {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || record.length) {
    record.push(field);
    records.push(record);
  }

  const nonEmpty = records.filter((r) => r.some((v) => v.trim() !== ""));
  const [headerRow = [], ...rows] = nonEmpty;
  return { headers: headerRow.map((h) => h.trim()), rows, delimiter };
}
