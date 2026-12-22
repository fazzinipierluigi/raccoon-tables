import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountGrid, waitFor } from './helpers.js';
import type { ColumnDef, GridConfig, GridLayout, RowData, ServerRequestParams } from '../../src/types.js';
import type { RaccoonGrid } from '../../src/RaccoonGrid.js';

const COLS: ColumnDef[] = [
  { id: 'name',   text: 'Name',   index: 'name', hideable: false },
  { id: 'action', text: 'Action', index: 'action', groupable: true },
  { id: 'descr',  text: 'Descr',  index: 'descr', groupable: false },
  { id: 'status', text: 'Status', index: 'status' },
];

const ROWS = [
  { id: 1, name: 'a', action: 'create', descr: 'x', status: 'open' },
  { id: 2, name: 'b', action: 'delete', descr: 'y', status: 'closed' },
  { id: 3, name: 'c', action: 'create', descr: 'z', status: 'open' },
];

const settle = () => new Promise(r => setTimeout(r, 80));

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

function menuItems(container: HTMLElement, colId: string): string[] {
  const btn = container.querySelector<HTMLElement>(`.rt-header-cell[data-col-id="${colId}"] .rt-header-cell-menu-btn`)!;
  btn.click();
  const items = Array.from(document.querySelectorAll<HTMLElement>('.rt-header-cell-menu [role="menuitem"]'))
    .map(el => el.textContent ?? '');
  document.querySelectorAll('.rt-header-cell-menu').forEach(m => m.remove());
  return items;
}

const headerIds = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('.rt-header-row .rt-header-cell')).map(h => h.dataset['colId']);

/** Drag a header cell with the mouse and drop it on the row group bar. */
function dragHeaderToGroupBar(grid: RaccoonGrid<RowData>, container: HTMLElement, colId: string): void {
  const cell = container.querySelector<HTMLElement>(`.rt-header-cell[data-col-id="${colId}"]`)!;
  const r = cell.getBoundingClientRect();
  const bar = grid.rowGroupBarEl!.getBoundingClientRect();
  const x0 = r.left + 10, y0 = r.top + r.height / 2;
  const x1 = bar.left + 20, y1 = bar.top + bar.height / 2;
  cell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: x0, clientY: y0 }));
  document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x0 + 20, clientY: y0 }));
  document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x1, clientY: y1 }));
  document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: x1, clientY: y1 }));
}

const MODES: Array<[string, () => Partial<GridConfig<RowData>> & { bodies?: ServerRequestParams[] }]> = [
  ['client', () => ({ data: ROWS })],
  ['server', () => ({ serverAdapter: { url: '/api/rows' }, bodies: stubServer() })],
];

describe.each(MODES)('grid: per-column groupable / hideable (%s mode)', (mode, setup) => {
  let cleanup: () => void;
  let warnSpy: ReturnType<typeof vi.spyOn>;

  async function mount(extra: Partial<GridConfig<RowData>> = {}) {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { bodies, ...cfg } = setup();
    const m = mountGrid<RowData>({
      columns: COLS.map(c => ({ ...c })),
      rowGroupBar: true,
      ...cfg,
      ...extra,
    });
    cleanup = m.cleanup;
    if (bodies) { await waitFor(() => bodies.length >= 1); }
    await settle();
    return { ...m, bodies };
  }

  afterEach(() => {
    cleanup?.();
    warnSpy?.mockRestore();
    vi.unstubAllGlobals();
    document.querySelectorAll('.rt-header-cell-menu').forEach(m => m.remove());
  });

  it('without the new options the menu keeps "Group by" and "Hide column"', async () => {
    const { container } = await mount();
    const items = menuItems(container, 'status');
    expect(items).toContain('Group by this');
    expect(items).toContain('Hide Column');
  });

  it('groupable: false removes "Group by" from that column menu only', async () => {
    const { container } = await mount();
    expect(menuItems(container, 'descr')).not.toContain('Group by this');
    expect(menuItems(container, 'action')).toContain('Group by this');
  });

  it('groupable: false column cannot be dropped on the group bar', async () => {
    const { grid, container, bodies } = await mount();
    const before = bodies?.length ?? 0;
    dragHeaderToGroupBar(grid as RaccoonGrid<RowData>, container, 'descr');
    await settle();
    expect(grid.store.rowGroups).toEqual([]);
    if (bodies) expect(bodies.length).toBe(before);

    dragHeaderToGroupBar(grid as RaccoonGrid<RowData>, container, 'action');
    await settle();
    expect(grid.store.rowGroups).toEqual(['action']);
    // server mode: a group change is request state → one request carrying the group
    if (bodies) {
      expect(bodies.length).toBe(before + 1);
      expect(bodies[bodies.length - 1].rowGroups).toEqual(['action']);
    }
  });

  it('reConfigRowGroups() drops groupable: false columns with a warning', async () => {
    const { grid, bodies } = await mount();
    grid.reConfigRowGroups(['descr', 'action']);
    await settle();
    expect(grid.store.rowGroups).toEqual(['action']);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"descr" has groupable: false'));
    if (bodies) expect(bodies[bodies.length - 1].rowGroups).toEqual(['action']);
  });

  it('config.rowGroups ignores groupable: false columns', async () => {
    const { grid, bodies } = await mount({ rowGroups: ['descr', 'status'] });
    expect(grid.store.rowGroups).toEqual(['status']);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"descr" has groupable: false'));
    if (bodies) expect(bodies[0].rowGroups).toEqual(['status']);
  });

  it('hideable: false removes "Hide column" from that column menu only', async () => {
    const { container } = await mount();
    expect(menuItems(container, 'name')).not.toContain('Hide Column');
    expect(menuItems(container, 'status')).toContain('Hide Column');
  });

  it('hideColumn() has no effect on a hideable: false column', async () => {
    const { grid, container } = await mount();
    grid.hideColumn('name');
    expect(grid.columnsById['name'].hidden).toBeFalsy();
    expect(headerIds(container)).toContain('name');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"name" has hideable: false'));

    grid.hideColumn('status');
    expect(headerIds(container)).not.toContain('status');
  });

  it('setLayout() with a contradicting saved layout ignores hidden / rowGroups for those columns', async () => {
    const { grid, container, bodies } = await mount();
    const layout: GridLayout = {
      columns: [{ id: 'name', hidden: true }, { id: 'action' }, { id: 'descr' }, { id: 'status', hidden: true }],
      rowGroups: ['descr', 'action'],
    };
    const before = bodies?.length ?? 0;
    grid.setLayout(layout);
    await settle();

    expect(headerIds(container)).toEqual(['name', 'action', 'descr']);
    expect(grid.store.rowGroups).toEqual(['action']);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"name" has hideable: false'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"descr" has groupable: false'));
    if (bodies) {
      expect(bodies.length).toBe(before + 1);
      expect(bodies[bodies.length - 1].rowGroups).toEqual(['action']);
    }
  });

  it('config.layout with a contradicting saved layout is corrected too', async () => {
    const { grid, container, bodies } = await mount({
      layout: {
        columns: [{ id: 'name', hidden: true }, { id: 'action' }, { id: 'descr' }, { id: 'status' }],
        rowGroups: ['descr'],
      },
    });
    expect(headerIds(container)).toContain('name');
    expect(grid.store.rowGroups).toEqual([]);
    if (bodies) {
      expect(bodies.length).toBe(1);
      expect(bodies[0].rowGroups).toEqual([]);
    }
  });
});
