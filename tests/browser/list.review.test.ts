import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountAt, rows, stubServer, titles, items, frames, wait, COLS, $, $$ } from './list-helpers.js';
import { waitFor } from './helpers.js';
import type { ColumnDef, GridConfig } from '../../src/types.js';

const chips = (c: HTMLElement) => $$(c, '.rt-list-chip');
const chipTexts = (c: HTMLElement) => chips(c).map(e => e.textContent);

describe('list: robustness', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); window.scrollTo(0, 0); vi.unstubAllGlobals(); });
  const mount = (cfg: Partial<GridConfig> = {}, width = 320) => {
    const m = mountAt(width, { columns: COLS, data: rows(300), ...cfg });
    cleanup = m.cleanup;
    return m;
  };
  /** Index of the first card that reaches below `y`. */
  const firstBelow = (c: HTMLElement, y: number) =>
    Number(items(c).find(i => i.getBoundingClientRect().bottom > y + 1)!.dataset['rowIndex']);

  it.each([[500, 0], [500, 60], [undefined, 0]])('a hidden tab keeps rows and position: height %s, row %i', async (height, row) => {
    const { grid, container } = mount({ height });
    if (row) grid.scroller.scrollTo(row);
    await frames(5);
    const total = grid.bodyEl!.scrollHeight;
    container.style.display = 'none';
    await wait(120);
    container.style.display = '';
    await wait(120);
    expect(firstBelow(container, grid.bodyEl!.getBoundingClientRect().top)).toBe(row);
    expect(grid.bodyEl!.scrollHeight).toBeGreaterThan(total * 0.7); // estimated, but not collapsed
  });

  it('a grid taken out of the page and put back does not throw', async () => {
    const { grid, container } = mount();
    const root = grid.el!;
    root.remove();
    expect(() => grid._syncDisplayMode()).not.toThrow();
    await wait(60);
    container.appendChild(root);
    await wait(60);
    expect(grid.getDisplayMode()).toBe('list');
    expect(titles(container)[0]).toContain('Item 0');
  });

  it('closing a group far down keeps position and focus, with client paging', async () => {
    const { grid, container } = mount({ rowGroups: ['dept'], rowGroupExpanded: true, pagination: { enabled: true, pageSize: 250 } });
    grid.scroller.scrollTo(101); // header of the second group
    await frames(5);
    const toggle = $<HTMLButtonElement>(container, '.rt-list-group[data-group="y"] .rt-list-group-toggle');
    const top = toggle.getBoundingClientRect().top;
    toggle.focus();
    toggle.click();
    await frames(5);
    const after = $(container, '.rt-list-group[data-group="y"] .rt-list-group-toggle');
    expect(document.activeElement).toBe(after);
    expect(Math.abs(after.getBoundingClientRect().top - top)).toBeLessThan(5);
  });

  it('wide custom content and many actions never widen the page', () => {
    const word = 'x'.repeat(300);
    const a = mount({ height: undefined, data: rows(2), responsive: { renderItem: () => `<p>${word}</p><div style="width:800px">wide</div>` } });
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    expect($(a.container, '.rt-list-content p').scrollWidth).toBeLessThanOrEqual(320);
    expect($(a.container, '.rt-list-content').scrollWidth).toBeGreaterThanOrEqual(800); // reachable
    a.cleanup();
    const actions = { id: 'a', text: '', responsive: { role: 'actions' },
      render: () => `<div style="display:flex">${'<button style="width:44px;height:44px;flex:none">b</button>'.repeat(4)}</div>` } as ColumnDef;
    const b = mount({ data: rows(2), checkboxColumn: true, columns: [...COLS, actions] });
    const edge = b.container.getBoundingClientRect().right;
    for (const x of $$(b.container, '.rt-list-action button')) expect(x.getBoundingClientRect().right).toBeLessThanOrEqual(edge);
    expect($(b.container, '.rt-list-title').offsetWidth).toBeGreaterThan(100);
  });

  it('fixed height: filters leave room for the cards', () => {
    for (const height of [500, 400, 300]) {
      const m = mount({ height, data: rows(100), searchBar: true, filterBar: true, rowGroupBar: true, checkboxColumn: true, pagination: { enabled: true, pageSize: 50 } });
      m.grid.setLayout({ ...m.grid.getLayout(), filters: ['Item', 'It', 'I', 'te'].map((value, i) => ({ columnId: 'name', value, sign: (['=', 'a_', '!==', '!empty'] as const)[i] })) });
      expect(chips(m.container)).toHaveLength(4);
      expect(m.grid.bodyEl!.clientHeight).toBeGreaterThanOrEqual(120);
      expect(m.grid.el!.offsetHeight).toBe(height);
      const pager = $(m.container, '.rt-pagination');
      m.grid.el!.scrollTop = 9999; // everything can be reached
      expect(pager.getBoundingClientRect().bottom).toBeLessThanOrEqual(m.grid.el!.getBoundingClientRect().bottom + 1);
      m.cleanup();
    }
  });

  it('a decimal comma works in the filter panel', async () => {
    const { container } = mount({ data: Array.from({ length: 20 }, (_, i) => ({ n: i / 2, name: `r${i}`, dept: 'x' })), filterBar: true, locale: 'it' });
    $(container, '[data-action="filter"]').click();
    const f = $(document, '.rt-sheet [data-col-id="n"]');
    const op = $<HTMLSelectElement>(f, 'select');
    op.value = '>'; op.dispatchEvent(new Event('change'));
    const input = $<HTMLInputElement>(f, 'input');
    input.value = '7,5'; input.dispatchEvent(new Event('input'));
    $(document, '.rt-sheet-apply').click();
    await frames();
    expect(titles(container)).toEqual(['r16', 'r17', 'r18', 'r19']);
  });

  const TWO = [{ columnId: 'dept', value: 'x', sign: '!==' as const }, { columnId: 'dept', value: 'y', sign: '!==' as const }];

  it('a chip removes only its own filter', () => {
    const { grid, container } = mount({ data: rows(9) });
    grid.setLayout({ ...grid.getLayout(), filters: TWO });
    expect(titles(container)).toHaveLength(3);
    chips(container)[0].click();
    expect(grid.store.filters.map(f => f.value)).toEqual(['y']);
    expect(titles(container)).toHaveLength(6);
  });

  it('a chip removes only its own filter: server, one request', async () => {
    const bodies = stubServer(100);
    const { grid, container } = mount({ data: undefined, serverAdapter: { url: '/x', debounceMs: 0 }, layout: { columns: [], filters: TWO } as never });
    await waitFor(() => items(container).length > 0);
    const before = bodies.length;
    chips(container)[1].click();
    await wait(60);
    expect(bodies.length).toBe(before + 1);
    expect(bodies.at(-1)!.filters).toEqual([{ index: 'dept', value: 'x', sign: '!==' }]);
    expect(grid.store.filters).toHaveLength(1);
  });

  it('chips describe every operator and date form', () => {
    const { grid, container } = mount({ data: rows(3), columns: [...COLS,
      { id: 'ok', index: 'ok', text: 'Ok', type: 'boolean' }, { id: 'day', index: 'day', text: 'Day', type: 'date' }] as ColumnDef[] });
    const text = (id: string, value: unknown, sign: string) => {
      grid.clearFilter();
      grid.filter(grid.columnsById[id], value, sign as never);
      return chipTexts(container)[0];
    };
    expect(text('ok', null, '!empty')).toBe('Ok Not Empty');
    expect(text('ok', null, 'empty')).toBe('Ok: Null / Empty');
    expect(text('ok', true, '==')).toBe('Ok Equals true');
    const day = new Date(2026, 0, 5).toLocaleDateString('en');
    grid.config.locale = 'en';
    expect(text('day', '2026-01-05T00:00:00', '==')).toBe(`Day Equals ${day}`);
    expect(text('day', new Date(2026, 0, 5), '==')).toBe(`Day Equals ${day}`);
  });

  it('dragging from a field to the backdrop keeps the panel open', () => {
    const { container } = mount({ filterBar: true });
    $(container, '[data-action="filter"]').click();
    const dialog = $(document, 'dialog.rt-sheet');
    $(dialog, 'input').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog.isConnected).toBe(true);
    dialog.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog.isConnected).toBe(false);
  });

  it('after destroy() late calls are harmless and the grid can be rendered again', () => {
    const { grid, container } = mount();
    grid.destroy();
    expect(() => {
      grid.setData(rows(5));
      grid.filter(grid.columnsById['name'], 'Item');
      grid.hideColumn('n');
      grid.scroller.scrollTo(0);
    }).not.toThrow();
    container.style.width = '900px';
    grid.render(container);
    expect(grid.getDisplayMode()).toBe('grid');
    expect($$(container, '.rt-row')).toHaveLength(5);
    expect($(container, '.rt-header-cell')).not.toBeNull();
  });
});

describe('list: mode changes leave the rest of the page alone', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); window.scrollTo(0, 0); vi.unstubAllGlobals(); });

  it.each([[900, 375, 'auto'], [375, 900, 'auto'], [900, 375, 'none'], [375, 900, 'none']])('text below the grid does not move: %i → %i px, browser anchoring %s', async (from, to, anchoring) => {
    document.documentElement.style.setProperty('overflow-anchor', anchoring); // 'none': like Safari
    const m = mountAt(from, { height: undefined, columns: COLS, data: rows(200) });
    const below = document.createElement('div');
    below.style.height = '4000px';
    document.body.appendChild(below);
    cleanup = () => { m.cleanup(); below.remove(); document.documentElement.style.removeProperty('overflow-anchor'); };
    await frames(5);
    window.scrollBy(0, below.getBoundingClientRect().top + 1500);
    await frames(5);
    const y = below.getBoundingClientRect().top;
    expect(y).toBeLessThan(-1400);
    await m.resize(to);
    await wait(100);
    expect(m.grid.getDisplayMode()).toBe(to < 640 ? 'list' : 'grid');
    expect(Math.abs(below.getBoundingClientRect().top - y)).toBeLessThan(3);
    m.grid.refresh(); // also a redraw while reading below
    await wait(100);
    expect(Math.abs(below.getBoundingClientRect().top - y)).toBeLessThan(3);
  });

  it.each([true, false])('lookup options are fetched once across mode changes (filterBar: %s)', async (filterBar) => {
    let name = 'Seven';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{ value: 7, name }])));
    vi.stubGlobal('fetch', fetchMock);
    const m = mountAt(375, { filterBar, data: rows(3), columns: [...COLS, { id: 'l', index: 'l', text: 'L', filterLookup: { url: '/l' } }] as ColumnDef[] });
    cleanup = m.cleanup;
    m.grid.filter(m.grid.columnsById['l'], '7', '==');
    for (const w of [900, 375, 900, 375]) { await m.resize(w); await wait(20); }
    expect(chipTexts(m.container)).toEqual(['L: Seven']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    name = 'New name';
    m.grid.refresh(); // reads them again
    await wait(40);
    expect(chipTexts(m.container)).toEqual(['L: New name']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('grid: same fixes in the table', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());

  it('a decimal comma works in the filter row', async () => {
    const m = mountAt(900, { columns: COLS, responsive: undefined, filterBar: true, filterDebounceMs: 0, data: [{ n: 7.5, name: 'a' }, { n: 8, name: 'b' }] });
    cleanup = m.cleanup;
    const input = $<HTMLInputElement>(m.container, '.rt-filter-bar-cell[data-col-id="n"] input');
    input.value = '7,5'; input.dispatchEvent(new Event('input'));
    await wait(40);
    expect(m.grid.store.filters.map(f => f.value)).toEqual(['7.5']);
    expect($$(m.container, '.rt-row')).toHaveLength(1);
  });

  it('expanding a group keeps the scroll position with client paging', async () => {
    const m = mountAt(900, { columns: COLS, responsive: undefined, data: rows(300), rowGroups: ['dept'], rowGroupExpanded: ['x'], pagination: { enabled: true, pageSize: 250 } });
    cleanup = m.cleanup;
    m.grid.bodyEl!.scrollTop = 2500;
    await frames();
    const top = m.grid.bodyEl!.scrollTop;
    expect(top).toBeGreaterThan(1000);
    m.grid.expand('y');
    await frames();
    expect(m.grid.bodyEl!.scrollTop).toBe(top);
  });
});
