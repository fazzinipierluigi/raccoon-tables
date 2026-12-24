import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountAt, COLS, rows, items, titles, frames, $, $$ } from './list-helpers.js';
import type { ColumnDef } from '../../src/types.js';

const XSS = '<img src=x onerror="window.__x=1">';

describe('list: cards', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());

  it('default slots: title, 3 labelled values, the rest behind "Show more"', () => {
    const columns = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id, index: id, text: id.toUpperCase() })) as ColumnDef[];
    const m = mountAt(375, { columns, data: [{ a: '1', b: '2', c: '3', d: '4', e: '5', f: '6' }] });
    cleanup = m.cleanup;
    const card = items(m.container)[0];
    expect($(card, '.rt-list-title').textContent).toBe('1');
    expect($$(card, '.rt-list-meta').map(e => e.textContent)).toEqual(['B2', 'C3', 'D4']);
    const more = $<HTMLButtonElement>(card, '.rt-list-more');
    expect(more.textContent).toBe('Show more');
    more.click();
    expect($$(card, '.rt-list-meta').map(e => e.textContent)).toEqual(['B2', 'C3', 'D4', 'E5', 'F6']);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    more.click();
    expect($$(card, '.rt-list-meta')).toHaveLength(3);
  });

  it('untrusted data gets exactly the same HTML as in the grid', async () => {
    const columns = [
      { id: 't', index: 't', text: XSS },
      { id: 'f', index: 'f', text: 'F', format: ({ value }) => `${value}!` },
      { id: 'r', index: 'r', text: 'R', render: ({ value }) => `<b>${String(value).length}</b>` },
    ] as ColumnDef[];
    const m = mountAt(800, { columns, data: [{ t: XSS, f: XSS, r: XSS }] });
    cleanup = m.cleanup;
    const html = () => ['t', 'f', 'r'].map(id => $(m.grid.bodyEl!, `[data-col-id="${id}"]`).innerHTML);
    const inGrid = html();
    await m.resize(375);
    expect(html()).toEqual(inGrid);
    expect(m.grid.el!.querySelector('img')).toBeNull();
  });

  it('renderItem returns a string or an element', () => {
    const m = mountAt(375, { columns: COLS, data: rows(2), responsive: { renderItem: (item) => `<i class="mine">${item.n}</i>` } });
    expect($$(m.container, '.rt-list-item .mine').map(e => e.textContent)).toEqual(['0', '1']);
    m.cleanup();
    const el = mountAt(375, { columns: COLS, data: rows(1), responsive: { renderItem: () => document.createElement('hr') } });
    cleanup = el.cleanup;
    expect($$(el.container, '.rt-list-item hr')).toHaveLength(1);
  });

  it('onItemClick: only outside interactive content, Enter included', () => {
    const onItemClick = vi.fn(), onRowClick = vi.fn(), pressed = vi.fn();
    const html = '<button type="button" class="b"><span>go</span></button><a href="#x">l</a><label>c<input type="checkbox"></label><select></select><span role="button" class="r">x</span>';
    const columns = [...COLS, { id: 'menu', text: '', render: () => html, responsive: { role: 'actions' } }] as ColumnDef[];
    const m = mountAt(375, { columns, data: rows(3), checkboxColumn: true, onRowClick, responsive: { onItemClick } });
    cleanup = m.cleanup;
    const card = items(m.container)[1];
    $(card, '.b').addEventListener('click', pressed);
    for (const sel of ['.b span', 'a', 'label', 'select', '.r', '.rt-list-check input']) $(card, sel).click();
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(onItemClick).not.toHaveBeenCalled();
    $(card, '.rt-list-title').click();
    expect(onItemClick).toHaveBeenCalledTimes(1);
    expect(onItemClick.mock.calls[0][0]).toMatchObject({ rowIndex: 1, grid: m.grid });
    expect(onItemClick.mock.calls[0][0].item.n).toBe(1);
    card.focus();
    expect(document.activeElement).toBe(card);
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onItemClick).toHaveBeenCalledTimes(2);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('falls back to onRowClick; onRowDblClick works', () => {
    const onRowClick = vi.fn(), onRowDblClick = vi.fn();
    const m = mountAt(375, { columns: COLS, data: rows(1), onRowClick, onRowDblClick });
    cleanup = m.cleanup;
    $(m.container, '.rt-list-title').click();
    $(m.container, '.rt-list-title').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowDblClick).toHaveBeenCalledTimes(1);
  });

  it('follows data and column changes', () => {
    const m = mountAt(375, { columns: COLS, data: rows(3) });
    cleanup = m.cleanup;
    m.grid.setById('1', 'name', 'Renamed');
    expect(titles(m.container)[1]).toBe('Renamed');
    m.grid.hideColumn('dept');
    expect(m.container.textContent).not.toContain('Dept');
    m.grid.showColumn('dept');
    expect(m.container.textContent).toContain('Dept');
    m.grid.setData([{ n: 9, name: 'New', dept: 'q' }] as any);
    expect(titles(m.container)).toEqual(['New']);
    m.grid.setColumns([{ id: 'dept', index: 'dept', text: 'Dept' }] as ColumnDef[]);
    expect(titles(m.container)).toEqual(['q']);
  });

  it.each([320, 375, 768])('no horizontal scroll at %i px, long text readable', async (width) => {
    const columns = [
      { id: 'a', index: 'a', text: 'A' }, { id: 'b', index: 'b', text: 'Label'.repeat(20) },
      { id: 'w', text: 'W', render: () => '<div style="width:800px">wide</div>' },
      { id: 's', index: 's', text: 'S', responsive: { role: 'badge' } },
    ] as ColumnDef[];
    const m = mountAt(width, {
      columns, data: [{ a: 'x'.repeat(300), b: 'y'.repeat(300), s: 'z'.repeat(80) }], checkboxColumn: true, filterBar: true, searchBar: true,
      rowGroupBar: true, pagination: { enabled: true, pageSize: 5, pageSizeOptions: [5, 10] }, responsive: { mode: 'list' }, locale: 'de',
    });
    cleanup = m.cleanup;
    await frames();
    expect(m.grid.el!.scrollWidth).toBeLessThanOrEqual(width);
    expect(m.grid.bodyEl!.scrollWidth).toBe(m.grid.bodyEl!.clientWidth);
    const title = $(m.container, '.rt-list-title');
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
    for (const b of $$(m.container, '.rt-list-bar button, .rt-pagination button, .rt-pagination select, .rt-list-check, .rt-list-select-all')) {
      const r = b.getBoundingClientRect();
      expect(r.right, b.className).toBeLessThanOrEqual(m.container.getBoundingClientRect().right);
      expect(r.width, b.className).toBeGreaterThanOrEqual(44);
      expect(r.height, b.className).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('list: windowed scrolling', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); window.scrollTo(0, 0); });

  it.each([['fixed height', 500], ['page scroll', undefined]])('10,000 rows, %s: no gaps, no overlaps, few nodes', async (_n, height) => {
    const m = mountAt(375, { columns: COLS, data: rows(10_000), height });
    cleanup = m.cleanup;
    const sc = height ? m.grid.bodyEl! : document.scrollingElement!;
    const viewH = height ? m.grid.bodyEl!.clientHeight : window.innerHeight;
    const viewTop = () => (height ? m.grid.bodyEl!.getBoundingClientRect().top : 0);
    const check = (label: string) => {
      const els = items(m.container);
      expect(els.length, label).toBeLessThan(80);
      const rects = els.map(e => e.getBoundingClientRect());
      for (let i = 1; i < rects.length; i++) {
        expect(Math.abs(rects[i].top - rects[i - 1].bottom), `${label} #${i}`).toBeLessThanOrEqual(1);
        expect(Number(els[i].dataset['rowIndex'])).toBe(Number(els[i - 1].dataset['rowIndex']) + 1);
      }
      const atEnd = els.at(-1)!.dataset['rowIndex'] === '9999';
      const atStart = els[0].dataset['rowIndex'] === '0';
      if (!atStart) expect(rects[0].top, label).toBeLessThanOrEqual(viewTop());
      if (!atEnd) expect(rects.at(-1)!.bottom, label).toBeGreaterThanOrEqual(viewTop() + viewH);
    };
    check('start');
    for (const f of [0.3, 0.6, 1, 0.99, 0.2, 0]) {
      sc.scrollTop = (sc.scrollHeight - sc.clientHeight) * f;
      await frames(4);
      check(`jump ${f}`);
    }
    for (let i = 0; i < 40; i++) { sc.scrollTop += 900; await frames(1); }
    await frames(3);
    check('fast scroll');
    sc.scrollTop = sc.scrollHeight;
    await frames(4);
    sc.scrollTop = sc.scrollHeight;
    await frames(4);
    expect(items(m.container).at(-1)!.dataset['rowIndex']).toBe('9999');
  });

  it('scrolling up over rows never measured does not jump', async () => {
    const m = mountAt(375, { columns: COLS, data: rows(2000) });
    cleanup = m.cleanup;
    const body = m.grid.bodyEl!;
    body.scrollTop = 60_000;
    await frames(4);
    for (let i = 0; i < 30; i++) {
      const ref = items(m.container).find(e => e.getBoundingClientRect().top >= body.getBoundingClientRect().top)!;
      const before = ref.getBoundingClientRect().top;
      body.scrollTop -= 60;
      await frames(3);
      if (ref.isConnected) expect(Math.abs(ref.getBoundingClientRect().top - before - 60)).toBeLessThanOrEqual(1.5);
    }
  });

  it('"Show more" survives scrolling away and back', async () => {
    const columns = ['name', 'a', 'b', 'c', 'd'].map(id => ({ id, index: id, text: id })) as ColumnDef[];
    const m = mountAt(375, { columns, data: rows(500) });
    cleanup = m.cleanup;
    $(items(m.container)[0], '.rt-list-more').click();
    const body = m.grid.bodyEl!;
    body.scrollTop = 20_000; await frames(4);
    expect($(m.container, '[data-row-index="0"]')).toBeNull();
    body.scrollTop = 0; await frames(4);
    expect($(m.container, '[data-row-index="0"] .rt-list-more').getAttribute('aria-expanded')).toBe('true');
  });
});
