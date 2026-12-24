import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountAt, COLS, rows, stubServer, items, titles, frames, wait, $, $$ } from './list-helpers.js';
import { getRows, waitFor } from './helpers.js';
import type { ColumnDef } from '../../src/types.js';

describe('list: mode selection', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); window.scrollTo(0, 0); });

  it('without `responsive` nothing changes at 320 px', async () => {
    const m = mountAt(320, { columns: COLS, data: rows(5), responsive: undefined });
    cleanup = m.cleanup;
    await frames();
    expect(m.grid.getDisplayMode()).toBe('grid');
    expect(m.grid.el!.className).toBe('rt-wrap');
    expect($$(m.container, '[class*="rt-list"]')).toHaveLength(0);
    expect(m.grid.el!.getAttribute('role')).toBe('grid');
  });

  it('switches on the container width, with hysteresis and one event per change', async () => {
    const m = mountAt(800, { columns: COLS, data: rows(5) });
    cleanup = m.cleanup;
    const modes: string[] = [];
    m.grid.el!.addEventListener('raccoon:displayModeChange', e => modes.push((e as CustomEvent).detail.mode));
    expect(m.grid.getDisplayMode()).toBe('grid');
    await m.resize(640); expect(m.grid.getDisplayMode()).toBe('grid');
    await m.resize(639); expect(m.grid.getDisplayMode()).toBe('list');
    await m.resize(650); expect(m.grid.getDisplayMode()).toBe('list');
    await m.resize(663); expect(m.grid.getDisplayMode()).toBe('list');
    await m.resize(664); expect(m.grid.getDisplayMode()).toBe('grid');
    expect(modes).toEqual(['list', 'grid']);
  });

  it('starts in list on a narrow container, even with a fixed config.width', async () => {
    const m = mountAt(375, { columns: COLS, data: rows(5), width: 900 });
    cleanup = m.cleanup;
    expect(m.grid.getDisplayMode()).toBe('list');
    expect(items(m.container)).toHaveLength(5);
    expect(m.grid.el!.offsetWidth).toBe(375);
    await m.resize(1000);
    expect(m.grid.getDisplayMode()).toBe('grid');
    expect(m.grid.el!.style.width).toBe('900px');
  });

  it('a hidden container keeps the mode', async () => {
    const m = mountAt(800, { columns: COLS, data: rows(5) });
    cleanup = m.cleanup;
    m.container.style.display = 'none';
    await frames(5);
    expect(m.grid.getDisplayMode()).toBe('grid');
  });

  it('custom breakpoint and setDisplayMode()', async () => {
    const m = mountAt(500, { columns: COLS, data: rows(5), responsive: { breakpoint: 400 } });
    cleanup = m.cleanup;
    expect(m.grid.getDisplayMode()).toBe('grid');
    m.grid.setDisplayMode('list'); expect(m.grid.getDisplayMode()).toBe('list');
    m.grid.setDisplayMode('auto'); expect(m.grid.getDisplayMode()).toBe('grid');
    await m.resize(390); expect(m.grid.getDisplayMode()).toBe('list');
    m.grid.setDisplayMode('grid'); expect(m.grid.getDisplayMode()).toBe('grid');
  });

  it('setDisplayMode() works without `responsive`, auto included', async () => {
    const m = mountAt(500, { columns: COLS, data: rows(5), responsive: undefined });
    cleanup = m.cleanup;
    m.grid.setDisplayMode('auto'); expect(m.grid.getDisplayMode()).toBe('list');
    await m.resize(900); expect(m.grid.getDisplayMode()).toBe('grid');
  });
});

describe('list: switching keeps the state', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); window.scrollTo(0, 0); });

  it('server: filters, sort, page, selection, search; no extra request', async () => {
    const bodies = stubServer(100);
    const m = mountAt(800, {
      columns: COLS, serverAdapter: { url: '/x' }, checkboxColumn: true, filterBar: true, searchBar: true, searchDebounceMs: 0,
      pagination: { enabled: true, pageSize: 10 },
    });
    cleanup = m.cleanup;
    await waitFor(() => getRows(m.container).length === 10);
    const search = $<HTMLInputElement>(m.container, '.rt-search-bar-input');
    search.value = 'item'; search.dispatchEvent(new Event('input'));
    await wait(30);
    m.grid.filter(m.grid.columnsById['name'], 'Item', 'a_', true);
    m.grid.sort(m.grid.columnsById['n'], 'DESC');
    await wait(40);
    m.grid._goToPage(3);
    await wait(40);
    m.grid.selectRow(m.grid.store.data[1], true);
    const before = bodies.length;
    const layout = m.grid.getLayout();

    await m.resize(375);
    expect(m.grid.getDisplayMode()).toBe('list');
    expect(m.grid.getLayout()).toEqual(layout);
    expect(items(m.container)[1].classList.contains('rt-row-selected')).toBe(true);
    expect($<HTMLInputElement>(m.container, '.rt-search-bar-input').value).toBe('item');
    expect($(m.container, '.rt-list-page').textContent).toBe('Page 3 of 10');

    await m.resize(800);
    expect(m.grid.getLayout()).toEqual(layout);
    expect(getRows(m.container)[1].classList.contains('rt-row-selected')).toBe(true);
    expect($(m.container, '.rt-header-cell[data-col-id="n"]').getAttribute('aria-sort')).toBe('descending');
    expect($<HTMLInputElement>(m.container, '.rt-filter-bar-cell[data-col-id="name"] input').value).toBe('Item');
    expect($<HTMLInputElement>(m.container, '.rt-search-bar-input').value).toBe('item');
    expect(m.grid.el!.firstElementChild!.classList.contains('rt-search-bar')).toBe(true);
    await wait(50);
    expect(bodies.length).toBe(before);
  });

  it('client groups keep their expand state', async () => {
    const m = mountAt(800, { columns: COLS, data: rows(30), rowGroups: ['dept'], rowGroupExpanded: ['y'] });
    cleanup = m.cleanup;
    await m.resize(375);
    expect($$(m.container, '.rt-list-group')).toHaveLength(3);
    expect(items(m.container).length).toBeGreaterThan(0);
    await m.resize(800);
    expect($$(m.container, '.rt-row-group[aria-expanded="true"]')).toHaveLength(1);
  });

  it.each([['fixed height', 500], ['page scroll', undefined]])('first visible row, %s', async (_n, height) => {
    const m = mountAt(800, { columns: COLS, data: rows(1000), height });
    cleanup = m.cleanup;
    const scroller = height ? m.grid.bodyEl! : document.scrollingElement!;
    const viewTop = () => (height ? m.grid.bodyEl!.getBoundingClientRect().top : 0);
    const firstVisible = (sel: string, offset = 0) => $$(m.container, sel)
      .filter(r => r.getBoundingClientRect().bottom > viewTop() + offset + 1)
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0].dataset['rowIndex'];
    const header = height ? 0 : m.grid.headerEl!.offsetHeight;
    scroller.scrollTop = 32 * 400 + (height ? 0 : m.grid.bodyEl!.getBoundingClientRect().top + scroller.scrollTop - header);
    await frames(4);
    expect(firstVisible('.rt-row', header)).toBe('400');
    await m.resize(375);
    const bar = height ? 0 : $(m.container, '.rt-list-bar').offsetHeight;
    expect(firstVisible('.rt-list-item', bar)).toBe('400');
    await m.resize(330);
    expect(firstVisible('.rt-list-item', bar)).toBe('400');
    await m.resize(800);
    expect(firstVisible('.rt-row', header)).toBe('400');
  });

  it('getLayout() / setLayout() in list; widths are the grid ones', async () => {
    const m = mountAt(800, { columns: COLS, data: rows(30), pagination: { enabled: true, pageSize: 5 } });
    cleanup = m.cleanup;
    const widths = m.grid.getLayout().columns.map(c => c.width);
    await m.resize(375);
    expect(m.grid.getLayout().columns.map(c => c.width)).toEqual(widths);
    m.grid.setLayout({
      columns: [{ id: 'name', width: 300 }, { id: 'n', width: 120 }, { id: 'dept', hidden: true, width: 90 }],
      sort: [{ columnId: 'n', dir: 'DESC' }], filters: [{ columnId: 'dept', value: 'x', sign: '==' }],
      pagination: { page: 2, pageSize: 4 },
    });
    expect(titles(m.container)[0]).toContain('Item 15');
    expect($(m.container, '.rt-list-page').textContent).toBe('Page 2 of 3');
    expect(m.grid.bodyEl!.textContent).not.toContain('Dept');
    expect(m.grid.getLayout().columns.map(c => c.width)).toEqual([300, 120, 90]);
    expect('mode' in m.grid.getLayout()).toBe(false);
  });

  it('destroy() in list leaves no listener, observer or panel', async () => {
    const live = new Set<ResizeObserver>();
    const Native = window.ResizeObserver;
    vi.stubGlobal('ResizeObserver', class extends Native {
      observe(...a: Parameters<ResizeObserver['observe']>) { live.add(this); super.observe(...a); }
      disconnect() { live.delete(this); super.disconnect(); }
    });
    const listeners = new Map<string, number>();
    const spies = [window, document].flatMap(t => [
      vi.spyOn(t, 'addEventListener').mockImplementation(function (this: EventTarget, ...a: any[]) {
        const k = String(a[0]); listeners.set(k, (listeners.get(k) ?? 0) + 1);
        return (EventTarget.prototype.addEventListener as any).apply(this, a);
      }),
      vi.spyOn(t, 'removeEventListener').mockImplementation(function (this: EventTarget, ...a: any[]) {
        const k = String(a[0]); listeners.set(k, (listeners.get(k) ?? 0) - 1);
        return (EventTarget.prototype.removeEventListener as any).apply(this, a);
      }),
    ]);
    const m = mountAt(375, { columns: COLS, data: rows(50), filterBar: true, height: undefined });
    await frames();
    $(m.container, '.rt-list-bar-btn[data-action="filter"]').click();
    expect(document.querySelector('dialog[open]')).not.toBeNull();
    await wait(5);
    m.cleanup();
    await frames();
    spies.forEach(s => s.mockRestore());
    expect(live.size).toBe(0);
    for (const k of ['scroll', 'resize', 'mousedown', 'keydown']) expect(listeners.get(k) ?? 0, k).toBeLessThanOrEqual(0);
    expect(document.querySelectorAll('.rt-sheet, .rt-datepicker-popup')).toHaveLength(0);
  });
});
