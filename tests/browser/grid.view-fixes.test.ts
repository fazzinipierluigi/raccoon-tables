import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountGrid, getRows, getColumnTexts, waitFor } from './helpers.js';
import type { ColumnDef, ServerRequestParams } from '../../src/types.js';

const COLS = [
  { id: 'n', index: 'n', text: 'N', type: 'number' },
  { id: 's', index: 's', text: 'S' },
] as ColumnDef[];
const data = () => Array.from({ length: 100 }, (_, i) => ({ n: i, s: i % 2 ? 'odd' : 'even' }));
const info = (c: HTMLElement) => c.querySelector('.rt-pagination-info')!.textContent;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

describe('grid: client paging follows filters, search and sort', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());
  const mount = (page = 3) => {
    const m = mountGrid({ columns: COLS, data: data(), searchBar: true, pagination: { enabled: true, pageSize: 10, page } });
    cleanup = m.cleanup;
    return m;
  };

  it('filter() goes back to page 1 and updates the pager', () => {
    const { grid, container } = mount();
    grid.filter(grid.columnsById['s'], 'odd', '==');
    expect(getRows(container)).toHaveLength(10);
    expect(getColumnTexts(container, 'n').slice(0, 3)).toEqual(['1', '3', '5']);
    expect(info(container)).toBe('1–10 of 50');
    grid.clearFilter();
    expect(getRows(container)).toHaveLength(10);
    expect(info(container)).toBe('1–10 of 100');
  });

  it('sort() and clearSort() keep the page and slice the sorted rows', async () => {
    const { grid, container } = mount(2);
    grid.sort(grid.columnsById['n'], 'DESC');
    await wait(350);
    expect(getColumnTexts(container, 'n')).toEqual(['89', '88', '87', '86', '85', '84', '83', '82', '81', '80']);
    grid.clearSort();
    expect(getColumnTexts(container, 'n')[0]).toBe('10');
    expect(getRows(container)).toHaveLength(10);
  });

  it('sort and filter combine across pages', async () => {
    const { grid, container } = mount(1);
    grid.sort(grid.columnsById['n'], 'DESC');
    grid.filter(grid.columnsById['s'], 'odd', '==');
    grid._goToPage(2);
    await wait(350);
    expect(getColumnTexts(container, 'n')[0]).toBe('79');
  });

  it('setLayout() combines sort, filter and page', () => {
    const { grid, container } = mount(1);
    grid.setLayout({
      columns: [], sort: [{ columnId: 'n', dir: 'DESC' }], filters: [{ columnId: 's', value: 'odd', sign: '==' }],
      pagination: { page: 2, pageSize: 10 },
    });
    expect(getColumnTexts(container, 'n').slice(0, 2)).toEqual(['79', '77']);
    expect(info(container)).toBe('11–20 of 50');
  });

  it('search respects filters and paging', () => {
    const { grid, container } = mount();
    grid.filter(grid.columnsById['s'], 'odd', '==');
    grid._applyGlobalSearch('1');
    expect(info(container)).toBe('1–10 of 14');
    expect(new Set(getColumnTexts(container, 's'))).toEqual(new Set(['odd']));
  });
});

describe('grid: server requests after a filter or search', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });

  async function mount() {
    const bodies: ServerRequestParams[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ data: data().slice(0, 10), total: 100 }));
    }));
    const m = mountGrid({
      columns: COLS, searchBar: true, searchDebounceMs: 0, serverAdapter: { url: '/x' },
      pagination: { enabled: true, pageSize: 10, page: 1 },
    });
    cleanup = m.cleanup;
    await waitFor(() => bodies.length === 1);
    await wait(30);
    m.grid._goToPage(5);
    await waitFor(() => bodies.length === 2);
    await wait(30);
    return { ...m, bodies };
  }

  it('filter() and clearFilter() ask for page 1', async () => {
    const { grid, bodies } = await mount();
    grid.filter(grid.columnsById['s'], 'odd', '==');
    await waitFor(() => bodies.length === 3);
    expect(bodies[2]).toMatchObject({ page: 1, start: 0 });
    grid._goToPage(4);
    await waitFor(() => bodies.length === 4);
    grid.clearFilter();
    await waitFor(() => bodies.length === 5);
    expect(bodies[4]).toMatchObject({ page: 1, start: 0, filters: [] });
  });

  it('search asks for page 1', async () => {
    const { container, bodies } = await mount();
    const input = container.querySelector<HTMLInputElement>('.rt-search-bar-input')!;
    input.value = 'foo';
    input.dispatchEvent(new Event('input'));
    await waitFor(() => bodies.length === 3);
    expect(bodies[2]).toMatchObject({ page: 1, start: 0, globalSearch: 'foo' });
  });

  it('clearSort(col, multi) reports the sorters left and refreshes the header', async () => {
    const { grid, container } = await mount();
    grid.sort(grid.columnsById['n'], 'ASC');
    grid.sort(grid.columnsById['s'], 'ASC', true);
    const events: unknown[] = [];
    grid.el!.addEventListener('raccoon:sort', e => events.push((e as CustomEvent).detail.sorters));
    grid.clearSort(grid.columnsById['n'], true);
    expect(events).toEqual([[{ columnId: 's', dir: 'ASC' }]]);
    expect(container.querySelector('.rt-header-cell[data-col-id="n"]')!.getAttribute('aria-sort')).toBe('none');
  });
});
