import { describe, it, expect } from 'vitest';
import { resolveCardSlots } from '../../src/utils/cardSlots.js';
import type { ColumnDef, ColumnResponsive } from '../../src/types.js';

const col = (id: string, responsive?: ColumnResponsive) => ({ id, responsive } as ColumnDef);
const ids = (cols: ColumnDef[]) => cols.map(c => c.id);

describe('resolveCardSlots', () => {
  it('without roles: first column is the title, 3 metas, the rest behind "show more"', () => {
    const s = resolveCardSlots(['a', 'b', 'c', 'd', 'e', 'f'].map(id => col(id)));
    expect(s.title?.id).toBe('a');
    expect(ids(s.metas)).toEqual(['b', 'c', 'd']);
    expect(ids(s.more)).toEqual(['e', 'f']);
  });

  it('explicit roles, priority order, columns without role become metas', () => {
    const s = resolveCardSlots([
      col('status', { role: 'badge' }), col('name', { role: 'title' }), col('city', { role: 'subtitle' }),
      col('p2', { role: 'meta', priority: 2 }), col('none'), col('p1', { role: 'meta', priority: 1 }),
      col('last'), col('notes', { role: 'hidden' }), col('menu', { role: 'actions' }),
    ]);
    expect(s.title?.id).toBe('name');
    expect(ids(s.badges)).toEqual(['status']);
    expect(ids(s.subtitles)).toEqual(['city']);
    expect(ids(s.metas)).toEqual(['p1', 'p2', 'none']);
    expect(ids(s.more)).toEqual(['last']);
    expect(ids(s.actions)).toEqual(['menu']);
  });

  it('without an explicit title the first column without role is used', () => {
    const s = resolveCardSlots([col('st', { role: 'badge' }), col('x'), col('y')]);
    expect(s.title?.id).toBe('x');
    expect(ids(s.metas)).toEqual(['y']);
  });

  it('extra titles become subtitles; no columns is fine', () => {
    const s = resolveCardSlots([col('a', { role: 'title' }), col('b', { role: 'title' })]);
    expect(s.title?.id).toBe('a');
    expect(ids(s.subtitles)).toEqual(['b']);
    expect(resolveCardSlots([]).title).toBeUndefined();
  });
});
