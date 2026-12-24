/**
 * Raccoon Tables - which column goes where in a list-mode card.
 */
import type { ColumnDef } from '../types.js';

/** Values shown before "Show more". */
export const MAX_METAS = 3;

export interface CardSlots {
  title?: ColumnDef;
  subtitles: ColumnDef[];
  badges: ColumnDef[];
  metas: ColumnDef[];
  /** Values behind "Show more". */
  more: ColumnDef[];
  actions: ColumnDef[];
}

/**
 * Distribute the visible columns by `responsive.role`. Columns without a role are values ("meta");
 * the first of them is the title when no column has that role.
 */
export function resolveCardSlots(columns: ColumnDef[]): CardSlots {
  const withRole = (role: string) => columns.filter(c => c.responsive?.role === role);
  const titles = withRole('title');
  const title = titles[0] ?? columns.find(c => !c.responsive?.role);

  const metas = columns
    .filter(c => c !== title && (c.responsive?.role ?? 'meta') === 'meta')
    .map((col, i) => ({ col, i, priority: col.responsive?.priority ?? Infinity }))
    .sort((a, b) => (a.priority === b.priority ? a.i - b.i : a.priority - b.priority))
    .map(m => m.col);

  return {
    title,
    subtitles: [...titles.slice(1), ...withRole('subtitle')],
    badges: withRole('badge'),
    metas: metas.slice(0, MAX_METAS),
    more: metas.slice(MAX_METAS),
    actions: withRole('actions'),
  };
}
