import { describe, it, expect, afterEach } from 'vitest';
import { mountGrid, waitFor, getRows, getCellLeftValues } from './helpers.js';
import type { ColumnDef, GridConfig } from '../../src/types.js';
import type { RaccoonGrid } from '../../src/RaccoonGrid.js';

const COLS = (): ColumnDef[] => [
  { id: 'col-a', text: 'A', index: 'a', width: 150 } as ColumnDef,
  { id: 'col-b', text: 'B', index: 'b', width: 150 } as ColumnDef,
  { id: 'col-c', text: 'C', index: 'c', width: 150 } as ColumnDef,
];
const DATA = [{ a: 'A1', b: 'B1', c: 'C1' }, { a: 'A2', b: 'B2', c: 'C2' }];

const widths = (grid: RaccoonGrid) => grid.visibleColumns.map(c => c.width!);
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);

function handle(container: HTMLElement, colId: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`.rt-header-cell[data-col-id="${colId}"] .rt-header-cell-resize-handle`);
}

/** Drag a column's right border by dx pixels; `inspect` runs mid-drag. */
function drag(container: HTMLElement, colId: string, dx: number, inspect?: () => void): void {
  const h = handle(container, colId)!;
  const x = h.getBoundingClientRect().right;
  h.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: x, button: 0 }));
  document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x + dx / 2 }));
  document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x + dx }));
  inspect?.();
  document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: x + dx }));
}

async function mount(extra: Partial<GridConfig> = {}) {
  const m = mountGrid({ columns: COLS(), data: DATA, ...extra });
  await waitFor(() => getRows(m.container).length === 2);
  return m;
}

describe('column resize: nextColumn mode (default)', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());

  it('fills the grid and moves width between the column and the next one', async () => {
    const { grid, container, cleanup: c } = await mount();
    cleanup = c;
    const before = widths(grid);
    expect(sum(before)).toBe(grid.bodyEl!.clientWidth);

    drag(container, 'col-a', 40);

    const after = widths(grid);
    expect(after[0]).toBe(before[0] + 40);
    expect(after[1]).toBe(before[1] - 40);
    expect(after[2]).toBe(before[2]);
    expect(sum(after)).toBe(sum(before));
  });

  it('does not jump or rescale after release (layout is idempotent)', async () => {
    const { grid, container, cleanup: c } = await mount();
    cleanup = c;

    drag(container, 'col-a', -60);
    const released = widths(grid);

    window.dispatchEvent(new Event('resize'));
    grid.applyFlexColumns();
    grid.applyFlexColumns();
    expect(widths(grid)).toEqual(released);
    expect(getCellLeftValues(container, 'b')[0]).toBe(released[0]);
  });

  it('updates header and cells live while dragging, with a guide line', async () => {
    const { grid, container, cleanup: c } = await mount();
    cleanup = c;
    const start = widths(grid);

    drag(container, 'col-a', 30, () => {
      const head = container.querySelector<HTMLElement>('.rt-header-cell[data-col-id="col-b"]')!;
      expect(head.style.width).toBe(`${start[1] - 30}px`);
      expect(getCellLeftValues(container, 'b')[0]).toBe(start[0] + 30);
      expect(container.querySelector('.rt-resize-separator')).not.toBeNull();
    });
    expect(container.querySelector('.rt-resize-separator')).toBeNull();
  });

  it('clamps both columns at their minimum width', async () => {
    const cols = COLS();
    cols[1].minWidth = 80;
    const { grid, container, cleanup: c } = await mount({ columns: cols });
    cleanup = c;
    const pair = widths(grid)[0] + widths(grid)[1];

    drag(container, 'col-a', 5000);
    expect(widths(grid)[1]).toBe(80);
    expect(widths(grid)[0]).toBe(pair - 80);

    drag(container, 'col-a', -5000);
    expect(widths(grid)[0]).toBe(20);
  });

  it('has no handle on the last column', async () => {
    const { container, cleanup: c } = await mount();
    cleanup = c;
    expect(handle(container, 'col-b')).not.toBeNull();
    expect(handle(container, 'col-c')).toBeNull();
  });

  it('emits raccoon:columnResize for both changed columns', async () => {
    const { grid, container, cleanup: c } = await mount();
    cleanup = c;
    const events: string[] = [];
    grid.el!.addEventListener('raccoon:columnResize', (e) => events.push((e as CustomEvent).detail.columnId));

    drag(container, 'col-a', 25);
    expect(events).toEqual(['col-a', 'col-b']);
  });

  it('freezes a flex neighbour instead of letting it snap back', async () => {
    const cols = COLS();
    cols[1] = { id: 'col-b', text: 'B', index: 'b', flex: 1 } as ColumnDef;
    const { grid, container, cleanup: c } = await mount({ columns: cols });
    cleanup = c;
    const before = widths(grid);

    drag(container, 'col-a', 50);
    expect(widths(grid)).toEqual([before[0] + 50, before[1] - 50, before[2]]);
  });

  it('a click after a resize released elsewhere is not swallowed', async () => {
    const { grid, container, cleanup: c } = await mount();
    cleanup = c;

    drag(container, 'col-a', 20);                 // no synthetic click follows
    await new Promise(r => setTimeout(r, 10));
    container.querySelector<HTMLElement>('.rt-header-cell[data-col-id="col-c"] .rt-header-cell-title')!.click();
    expect(grid.store.sorters.map(s => s.column.id)).toEqual(['col-c']);
  });
});

describe('column resize: widget mode', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());

  it('changes only the dragged column; the table width follows', async () => {
    const { grid, container, cleanup: c } = await mount({ columnResizingMode: 'widget' });
    cleanup = c;
    expect(widths(grid)).toEqual([150, 150, 150]);   // not stretched

    drag(container, 'col-a', 70);
    expect(widths(grid)).toEqual([220, 150, 150]);
    expect(getRows(container)[0].style.width).toBe('520px');

    window.dispatchEvent(new Event('resize'));
    expect(widths(grid)).toEqual([220, 150, 150]);
  });

  it('keeps a handle on the last column', async () => {
    const { container, cleanup: c } = await mount({ columnResizingMode: 'widget' });
    cleanup = c;
    expect(handle(container, 'col-c')).not.toBeNull();
  });
});
