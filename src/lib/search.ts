/**
 * Makes free text safe to drop into a PostgREST `or=(…ilike…)` filter: characters that would break the
 * filter syntax become `*` (PostgREST's wildcard), so "Butcher's" still matches.
 */
export function cleanSearch(q: string | undefined) {
  return (q ?? "")
    .slice(0, 80)
    .replace(/[%_*,()\\."':]/g, "*")
    .replace(/\s+/g, " ")
    .replace(/\*+/g, "*")
    .trim();
}
