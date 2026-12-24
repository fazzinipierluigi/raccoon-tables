import { describe, it, expect } from 'vitest';
import { Store } from '../../src/core/Store.js';
import type { ColumnDef } from '../../src/types.js';

const col = (id: string, type: ColumnDef['type'] = 'string'): ColumnDef => ({ id, index: id, type, text: id } as ColumnDef);
const name = col('name'), dept = col('dept'), n = col('n', 'number');

const DATA = [
  { name: 'delta', dept: 'x', n: 4 },
  { name: 'alpha', dept: 'x', n: 3 },
  { name: 'beta',  dept: 'y', n: 2 },
  { name: 'gamma', dept: 'y', n: 1 },
];
const store = (extra = {}) => new Store({ data: structuredClone(DATA) as any, ...extra });
const names = (s: Store) => (s.displayedData ?? s.data).filter(r => !r.$isGroupRow).map(r => r['name']);
const groups = (s: Store) => s.displayedData!.filter(r => r.$isGroupRow).map(r => [r.$rowGroupValue, r.amount]);

describe('store: filters, search, sort and groups are recomputed together', () => {
  it('changing a filter value after a sort starts from all the data', () => {
    const s = store();
    s.filter(dept, 'x', '==', true);
    s.sort(name, 'ASC');
    s.filter(dept, 'y', '==', true);
    expect(names(s)).toEqual(['beta', 'gamma']);
  });

  it('changing a filter after filtering another column starts from all the data', () => {
    const s = store();
    s.filter(name, 'alpha', '=', true);
    s.filter(dept, 'x', '==', true);
    s.filter(name, 'delta', '=', true);
    expect(names(s)).toEqual(['delta']);
  });

  it('keeps the sort when a filter is added', () => {
    const s = store();
    s.sort(name, 'DESC');
    s.filter(n, 1, '>', true);
    expect(names(s)).toEqual(['delta', 'beta', 'alpha']);
  });

  it('search and filters intersect, whatever comes first', () => {
    const a = store();
    a.filter(dept, 'y', '==', true);
    a.setSearch('eta', [name]);
    expect(names(a)).toEqual(['beta']);

    const b = store();
    b.setSearch('a', [name]);
    b.filter(dept, 'x', '==', true);
    expect(names(b)).toEqual(['delta', 'alpha']);
    b.setSearch(undefined, [name]);
    expect(names(b)).toEqual(['delta', 'alpha']);
    b.clearFilter();
    expect(names(b)).toHaveLength(4);
  });

  it('search survives sort and clearSort', () => {
    const s = store();
    s.setSearch('l', [name]);
    s.sort(name, 'ASC');
    expect(names(s)).toEqual(['alpha', 'delta']);
    s.clearSort();
    expect(names(s)).toEqual(['delta', 'alpha']);
  });

  it('search applies to groups, with counts of the matching rows', () => {
    const s = store({ rowGroups: ['dept'], rowGroupExpanded: true });
    s.setSearch('alpha', [name]);
    expect(groups(s)).toEqual([['x', 1]]);
    expect(names(s)).toEqual(['alpha']);
    s.setSearch('', [name]);
    expect(groups(s)).toEqual([['x', 2], ['y', 2]]);
  });

  it('expandAll / collapseAll keep the filter', () => {
    const s = store({ rowGroups: ['dept'] });
    s.filterForRowGrouping(name, 'alpha', '=', true);
    s.expandAll();
    expect(names(s)).toEqual(['alpha']);
    s.collapseAll();
    expect(groups(s)).toEqual([['x', 1]]);
    expect(names(s)).toEqual([]);
  });

  it('expanded groups stay sorted when a filter is applied', () => {
    const s = store({ rowGroups: ['dept'], rowGroupExpanded: true });
    s.sort(name, 'ASC');
    s.filterForRowGrouping(n, 0, '>', true);
    expect(names(s)).toEqual(['alpha', 'delta', 'beta', 'gamma']);
  });

  it('setData keeps active filters on grouped data', () => {
    const s = store({ rowGroups: ['dept'], rowGroupExpanded: true });
    s.filterForRowGrouping(name, 'alpha', '=', true);
    s.setData(structuredClone(DATA) as any);
    expect(groups(s)).toEqual([['x', 1]]);
  });

  it('groups follow the data when a filter is cleared', () => {
    const s = store({ rowGroups: ['dept'], rowGroupExpanded: true });
    s.data.splice(0, 1); // what grid.remove() does
    s.setIds();
    s.filter(name, 'a', '=', true);
    s.clearFilter();
    expect(names(s)).toEqual(['beta', 'gamma', 'alpha']); // biggest group first
    expect(groups(s)).toEqual([['y', 2], ['x', 1]]);
    s.setData([]);
    s.filter(name, 'a', '=', true);
    s.clearFilter();
    expect(s.displayedData ?? []).toEqual([]);
  });

  it('clearing a filter keeps the selection state of the groups', () => {
    const s = store({ rowGroups: ['dept'], rowGroupExpanded: true });
    s.groupDetails['x'].selectedStatus = 'full';
    s.filter(name, 'a', '=', true);
    s.clearFilter();
    expect(s.groupDetails['x'].selectedStatus).toBe('full');
  });
});
