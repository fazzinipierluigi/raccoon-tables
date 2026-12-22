import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountGrid, waitFor } from './helpers.js';
import type { ColumnDef, GridConfig, GridLayout, RowData, ServerRequestParams } from '../../src/types.js';

// nextColumn (default), no flex, fixed widths summing to less than the 800px container
const COLS: ColumnDef[] = [
  { id: 'name',   text: 'Name',   index: 'name',   width: 120 },
  { id: 'city',   text: 'City',   index: 'city',   width: 100 },
  { id: 'amount', text: 'Amount', index: 'amount', width: 80, type: 'number' },
];
const ROWS = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: `N${i}`, city: `C${i % 3}`, amount: i }));

const LAYOUT: GridLayout = {
  columns: [{ id: 'city', width: 150 }, { id: 'name', width: 100 }, { id: 'amount', width: 50 }],
};

const settle = () => new Promise(r => setTimeout(r, 120));

function stubServer(): ServerRequestParams[] {
  const bodies: ServerRequestParams[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ data: ROWS, total: ROWS.length }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  }));
  return bodies;
}

const sumWidths = (grid: { visibleColumns: ColumnDef[] }) =>
  grid.visibleColumns.reduce((s, c) => s + (c.width ?? 0), 0);

/** For every column: [header width, filter cell width, first body cell width]. */
function widths(container: HTMLElement, colIds: string[]) {
  return colIds.map(id => {
    const w = (sel: string) => Math.round(container.querySelector<HTMLElement>(sel)!.getBoundingClientRect().width);
    return [
      w(`.rt-header-row .rt-header-cell[data-col-id="${id}"]`),
      w(`.rt-filter-bar-cell[data-col-id="${id}"]`),
      w(`.rt-body .rt-cell[data-col-id="${id}"]`),
    ];
  });
}

const MODES: Array<[string, () => { cfg: Partial<GridConfig<RowData>>; bodies?: ServerRequestParams[] }]> = [
  ['client', () => ({ cfg: { data: ROWS } })],
  ['server', () => { const bodies = stubServer(); return { cfg: { serverAdapter: { url: '/api/rows' } }, bodies }; }],
];

describe.each(MODES)('grid: columns fit the container (%s mode)', (_mode, setup) => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });

  async function mount(extra: Partial<GridConfig<RowData>> = {}) {
    const { cfg, bodies } = setup();
    const m = mountGrid<RowData>({ columns: COLS.map(c => ({ ...c })), filterBar: true, ...cfg, ...extra });
    cleanup = m.cleanup;
    if (bodies) await waitFor(() => bodies.length >= 1);
    await settle();
    return m;
  }

  it('config.layout with widths: the columns fill the body width', async () => {
    const { grid } = await mount({ layout: LAYOUT });
    expect(grid.visibleColumns.map(c => c.id)).toEqual(['city', 'name', 'amount']);
    expect(sumWidths(grid)).toBe(grid.bodyEl!.clientWidth);
    // proportions of the saved widths are kept (150 : 100 : 50)
    const [city, name] = grid.visibleColumns;
    expect(city.width! / name.width!).toBeCloseTo(1.5, 1);
  });

  it('setLayout(): the columns fill the body width', async () => {
    const { grid } = await mount();
    grid.setLayout(LAYOUT);
    await settle();
    expect(sumWidths(grid)).toBe(grid.bodyEl!.clientWidth);
  });

  it('after shrinking the container every header and filter cell is as wide as its column cells', async () => {
    const { grid, container } = await mount();
    const before = grid.visibleColumns.map(c => c.width);

    container.style.width = '500px';
    await waitFor(() => grid.visibleColumns.some((c, i) => c.width !== before[i]));
    await settle();

    expect(sumWidths(grid)).toBe(grid.bodyEl!.clientWidth);
    for (const [header, filter, cell] of widths(container, ['name', 'city', 'amount'])) {
      expect(header).toBe(cell);
      expect(filter).toBe(cell);
    }
  });

  it('a focused text filter keeps focus and text while the grid resizes', async () => {
    const { grid, container } = await mount();
    const inp = container.querySelector<HTMLInputElement>('.rt-filter-bar-cell[data-col-id="city"] input')!;
    inp.focus();
    inp.value = 'C1';
    const before = grid.visibleColumns.map(c => c.width);

    container.style.width = '600px';
    await waitFor(() => grid.visibleColumns.some((c, i) => c.width !== before[i]));
    await settle();

    const after = container.querySelector<HTMLInputElement>('.rt-filter-bar-cell[data-col-id="city"] input')!;
    expect(after).toBe(inp);
    expect(document.activeElement).toBe(inp);
    expect(inp.value).toBe('C1');
  });
});
