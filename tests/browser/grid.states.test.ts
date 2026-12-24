import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountGrid, getRows, waitFor } from './helpers.js';
import type { ColumnDef } from '../../src/types.js';

const COLS = [{ id: 'a', index: 'a', text: 'A' }] as ColumnDef[];
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

describe('grid: error and empty states', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });

  function server(initiallyFailing = false) {
    const ctl = { fail: initiallyFailing, rows: [{ a: '1' }, { a: '2' }] as object[], bodies: [] as string[] };
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      ctl.bodies.push(String(init.body));
      return ctl.fail ? new Response('x', { status: 500 }) : new Response(JSON.stringify({ data: ctl.rows, total: ctl.rows.length }));
    }));
    return ctl;
  }

  it('a failed request hides the overlay, keeps the rows and offers a retry', async () => {
    const ctl = server();
    const onError = vi.fn();
    const { grid, container, cleanup: c } = mountGrid({ columns: COLS, locale: 'it', serverAdapter: { url: '/x', onError } });
    cleanup = c;
    await waitFor(() => getRows(container).length === 2);

    ctl.fail = true;
    grid.sort(grid.columnsById['a'], 'DESC');
    await waitFor(() => !!container.querySelector('.rt-error'));
    const err = container.querySelector<HTMLElement>('.rt-error')!;
    expect(err.getAttribute('role')).toBe('alert');
    expect(err.textContent).toContain('Errore di caricamento');
    expect(container.querySelector<HTMLElement>('.rt-loading')!.style.display).toBe('none');
    expect(grid.el!.hasAttribute('aria-busy')).toBe(false);
    expect(getRows(container)).toHaveLength(2);
    expect(onError).toHaveBeenCalledTimes(1);

    ctl.fail = false;
    const retry = container.querySelector<HTMLButtonElement>('.rt-error-retry')!;
    expect(retry.textContent).toBe('Riprova');
    retry.click();
    await waitFor(() => !container.querySelector('.rt-error'));
    expect(ctl.bodies.at(-1)).toBe(ctl.bodies.at(-2));
  });

  it('a first request that fails shows the error, not "no results"', async () => {
    server(true);
    const { container, cleanup: c } = mountGrid({ columns: COLS, serverAdapter: { url: '/x' } });
    cleanup = c;
    expect(container.querySelector('.rt-empty')).toBeNull();
    await waitFor(() => !!container.querySelector('.rt-error'));
    expect(container.querySelector('.rt-empty')).toBeNull();
  });

  it('shows "no results" only when a load returned nothing', async () => {
    const ctl = server();
    ctl.rows = [];
    const { container, cleanup: c } = mountGrid({ columns: COLS, serverAdapter: { url: '/x' } });
    cleanup = c;
    expect(container.querySelector('.rt-empty')).toBeNull();
    await waitFor(() => !!container.querySelector('.rt-empty'));
    expect(container.querySelector('.rt-empty')!.textContent).toBe('No results');
  });

  it('client: the message follows filters and data', () => {
    const { grid, container, cleanup: c } = mountGrid({ columns: COLS, data: [{ a: 'x' }] });
    cleanup = c;
    expect(container.querySelector('.rt-empty')).toBeNull();
    grid.filter(grid.columnsById['a'], 'zzz');
    expect(container.querySelector('.rt-empty')).not.toBeNull();
    grid.clearFilter();
    expect(container.querySelector('.rt-empty')).toBeNull();
    grid.setData([]);
    expect(container.querySelector('.rt-empty')).not.toBeNull();
  });
});

describe('grid: destroy() cleans up floating elements', () => {
  const FLOATING = '.rt-header-cell-menu, .rt-filter-sign-list, .rt-datepicker-popup';
  const COLUMNS = [
    { id: 'a', index: 'a', text: 'A' },
    { id: 'd', index: 'd', text: 'D', type: 'date' },
    { id: 'm', index: 'm', text: 'M', filterLookup: { multiple: true, options: [{ value: 1, name: 'One' }] } },
  ] as ColumnDef[];

  it.each([
    ['column menu', '.rt-header-cell-menu-btn'],
    ['operator list', '.rt-filter-bar-cell[data-col-id="a"] .rt-filter-field-sign'],
    ['date operator list', '.rt-filter-bar-cell[data-col-id="d"] .rt-filter-field-sign'],
    ['date picker', '.rt-datepicker-input'],
    ['multi lookup', '.rt-filter-multi-btn'],
  ])('%s', async (_name, selector) => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const { container, cleanup } = mountGrid({ columns: COLUMNS, data: [{ a: 'x' }], filterBar: true });
    container.querySelector<HTMLElement>(selector)!.click();
    expect(document.querySelectorAll(FLOATING)).toHaveLength(1);
    await wait(5);
    cleanup();
    expect(document.querySelectorAll(FLOATING)).toHaveLength(0);
    const count = (s: typeof add) => s.mock.calls.filter(c => c[0] === 'mousedown').length;
    expect(count(add)).toBe(1);
    expect(count(remove)).toBeGreaterThanOrEqual(1);
    add.mockRestore(); remove.mockRestore();
  });

  it('a filter typed just before destroy() does nothing', async () => {
    const { grid, container, cleanup } = mountGrid({ columns: COLUMNS, data: [{ a: 'x' }], filterBar: true, filterDebounceMs: 5 });
    const input = container.querySelector<HTMLInputElement>('.rt-filter-field-input')!;
    input.value = 'q';
    input.dispatchEvent(new Event('input'));
    cleanup();
    await wait(20);
    expect(grid.store.filters).toHaveLength(0);
  });
});

describe('grid: filter field focus covers the whole cell', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());
  const COLUMNS = [
    { id: 't', index: 't', text: 'T' },
    { id: 'b', index: 'b', text: 'B', type: 'boolean' },
    { id: 'd', index: 'd', text: 'D', type: 'date' },
    { id: 'm', index: 'm', text: 'M', filterLookup: { multiple: true, options: [] } },
    { id: 'l', index: 'l', text: 'L', filterLookup: { options: [] } },
  ] as ColumnDef[];

  it.each(['raccoon', 'material', 'fluent', 'tabler'] as const)('%s', (theme) => {
    const { container, cleanup: c } = mountGrid({ columns: COLUMNS, data: [], filterBar: true, theme });
    cleanup = c;
    for (const id of ['t', 'b', 'd', 'm', 'l']) {
      const cell = container.querySelector<HTMLElement>(`.rt-filter-bar-cell[data-col-id="${id}"]`)!;
      const field = cell.querySelector<HTMLElement>('input, select, button.rt-filter-multi-btn')!;
      const before = cell.offsetHeight;
      field.focus();
      expect(field.getBoundingClientRect().height, `${id} height`).toBeCloseTo(cell.clientHeight, 0);
      expect(getComputedStyle(cell).outlineStyle, `${id} ring`).toBe('solid');
      expect(getComputedStyle(field).outlineStyle, `${id} inner ring`).toBe('none');
      expect(cell.offsetHeight).toBe(before);
    }
  });
});
