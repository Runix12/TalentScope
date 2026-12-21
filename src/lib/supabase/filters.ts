/**
 * Builds a PostgREST `or` filter that matches `term` with ilike on several
 * columns. Values are double-quoted and escaped, so commas, parentheses and
 * quotes in user input cannot change the filter; % and _ match literally.
 */
export function orIlike(columns: readonly string[], term: string): string {
  const like = term.replace(/[\\%_]/g, (c) => `\\${c}`);
  const quoted = `"%${like.replace(/["\\]/g, (c) => `\\${c}`)}%"`;
  return columns.map((column) => `${column}.ilike.${quoted}`).join(",");
}
