/**
 * HTML escaping helpers.
 *
 * Every value the grid inserts into the DOM through innerHTML must go through
 * escapeHtml() unless it comes from a callback documented as returning raw HTML
 * (`column.render`, `column.summaryRenderer`).
 */

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape a value for safe insertion into HTML text or attribute content. */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
}
