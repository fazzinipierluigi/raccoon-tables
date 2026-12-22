import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountGrid, waitFor } from './helpers.js';
import type { ColumnDef, GridLayout, ServerRequestParams } from '../../src/types.js';

const COLS: ColumnDef[] = [
  { id: 'name',     text: 'Name',     index: 'name' } as ColumnDef,
  { id: 'customer', text: 'Customer', index: 'customer',
    filterLookup: { multiple: true, options: [
      { value: 'acme', name: 'ACME' },
      { value: 'globex', name: 'Globex' },
      { value: 'initech', name: 'Initech' },
    ] } } as ColumnDef,
  { id: 'status',   text: 'Status',   index: 'status' } as ColumnDef,
];

const ROWS = [
  { name: 'a', customer: 'acme', status: 'open' },
  { name: 'b', customer: 'globex', status: 'closed' },
];

/** Stub fetch; returns the list of parsed request bodies. */
function stubServer(): ServerRequestParams[] {
  const bodies: ServerRequestParams[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ data: ROWS, total: 120 }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  }));
  return bodies;
}

const settle = () => new Promise(r => setTimeout(r, 80));

const LAYOUT: GridLayout = {
  columns: [{ id: 'status' }, { id: 'name' }, { id: 'customer', hidden: true }],
  sort: [{ columnId: 'name', dir: 'DESC' }],
  filters: [{ columnId: 'customer', value: ['acme', 'globex'], sign: 'in' }],
  rowGroups: ['status'],
  pagination: { page: 3, pageSize: 25 },
};

describe('grid: server mode', () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    vi.unstubAllGlobals();
  });

  it('setLayout() applies sort, filters, groups and page with exactly one request', async () => {
    const bodies = stubServer();
    const { grid, container, cleanup: c } = mountGrid({
      columns: COLS,
      serverAdapter: { url: '/api/rows' },
      pagination: { enabled: true, pageSize: 50 },
      filterBar: true,
    });
    cleanup = c;
    await waitFor(() => bodies.length === 1);
    await settle();

    grid.setLayout(LAYOUT);
    await waitFor(() => bodies.length === 2);
    await settle();

    expect(bodies.length).toBe(2);
    const req = bodies[1];
    expect(req.sort).toEqual([{ index: 'name', dir: 'DESC' }]);
    expect(req.filters).toEqual([{ index: 'customer', value: ['acme', 'globex'], sign: 'in' }]);
    expect(req.rowGroups).toEqual(['status']);
    expect(req.page).toBe(3);
    expect(req.pageSize).toBe(25);
    expect(req.start).toBe(50);

    // Column part of the layout is applied too
    const headerIds = Array.from(container.querySelectorAll<HTMLElement>('.rt-header-row .rt-header-cell'))
      .map(h => h.dataset['colId']);
    expect(headerIds).toEqual(['status', 'name']);

    // State round-trips through getLayout()
    const back = grid.getLayout();
    expect(back.sort).toEqual(LAYOUT.sort);
    expect(back.filters).toEqual(LAYOUT.filters);
    expect(back.rowGroups).toEqual(LAYOUT.rowGroups);
  });

  it('setLayout() cancels a pending debounced request so only one goes out', async () => {
    const bodies = stubServer();
    const { grid, cleanup: c } = mountGrid({
      columns: COLS,
      serverAdapter: { url: '/api/rows' },
    });
    cleanup = c;
    await waitFor(() => bodies.length === 1);
    await settle();

    grid.sort(COLS[0], 'ASC');          // schedules a debounced request
    grid.setLayout({ columns: [{ id: 'name' }, { id: 'customer' }, { id: 'status' }], sort: [{ columnId: 'status', dir: 'ASC' }] });
    await settle();

    expect(bodies.length).toBe(2);
    expect(bodies[1].sort).toEqual([{ index: 'status', dir: 'ASC' }]);
  });

  it('config.layout is applied to the initial request (no second request)', async () => {
    const bodies = stubServer();
    const { cleanup: c } = mountGrid({
      columns: COLS,
      serverAdapter: { url: '/api/rows' },
      pagination: { enabled: true, pageSize: 50 },
      layout: LAYOUT,
    });
    cleanup = c;
    await waitFor(() => bodies.length >= 1);
    await settle();

    expect(bodies.length).toBe(1);
    expect(bodies[0].sort).toEqual([{ index: 'name', dir: 'DESC' }]);
    expect(bodies[0].filters).toEqual([{ index: 'customer', value: ['acme', 'globex'], sign: 'in' }]);
    expect(bodies[0].page).toBe(3);
  });

  it('multi-select lookup filter sends an `in` filter with an array value', async () => {
    const bodies = stubServer();
    const { container, cleanup: c } = mountGrid({
      columns: COLS,
      serverAdapter: { url: '/api/rows' },
      filterBar: true,
    });
    cleanup = c;
    await waitFor(() => bodies.length === 1);
    await settle();

    const multiBtn = () =>
      container.querySelector<HTMLButtonElement>('.rt-filter-bar-cell[data-col-id="customer"] .rt-filter-multi-btn')!;
    const openList = () => {
      multiBtn().click();
      return document.querySelector<HTMLElement>('.rt-filter-multi-list')!;
    };

    let list = openList();
    const boxes = () => Array.from(list.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
    expect(boxes().length).toBe(3);

    boxes()[0].click();   // acme
    await waitFor(() => bodies.length === 2);
    boxes()[2].click();   // initech
    await waitFor(() => bodies.length === 3);
    await settle();

    expect(bodies[2].filters).toEqual([{ index: 'customer', value: ['acme', 'initech'], sign: 'in' }]);

    // Button summarises the selection
    expect(multiBtn().textContent).toBe('2 selected');

    // Toggle closes the open list; reopen it reflecting the current selection
    multiBtn().click();
    expect(document.querySelector('.rt-filter-multi-list')).toBeNull();
    list = openList();
    expect(boxes().filter(b => b.checked).length).toBe(2);

    // Unchecking everything clears the filter
    boxes()[0].click();
    await waitFor(() => bodies.length === 4);
    boxes()[2].click();
    await waitFor(() => bodies.length === 5);
    await settle();
    expect(bodies[4].filters ?? []).toEqual([]);
    expect(multiBtn().textContent).toBe('— All —');
    multiBtn().click();
  });
});
