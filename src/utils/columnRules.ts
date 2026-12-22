/**
 * Raccoon Tables - per-column rules for grouping and hiding.
 *
 * `groupable` / `hideable` default to true, so grids that do not set them behave as before.
 * Programmatic APIs and saved layouts that contradict a column's rule are ignored for that
 * column with a console warning.
 */

import type { ColumnDef } from '../types.js';

type ColumnLike = Pick<ColumnDef, 'groupable' | 'hideable'>;
type RuleColumn = { id: string; index?: string; groupable?: boolean };

export const isGroupable = (col: ColumnLike | undefined): boolean => col?.groupable !== false;
export const isHideable = (col: ColumnLike | undefined): boolean => col?.hideable !== false;

export const warn = (message: string): void => {
  console.warn(`[raccoon-tables] ${message}`);
};

/**
 * Drops row-group indexes whose column has `groupable: false`.
 * Indexes that match no column are kept (unchanged 2.0 behaviour).
 */
export function filterGroupable(
  rowGroups: readonly string[],
  columns: readonly RuleColumn[],
  source: string,
): string[] {
  return rowGroups.filter(index => {
    const col = columns.find(c => c.index === index);
    if (col && !isGroupable(col)) {
      warn(`${source}: column "${col.id}" has groupable: false — row group "${index}" ignored.`);
      return false;
    }
    return true;
  });
}
