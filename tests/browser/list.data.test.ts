import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountAt, COLS, rows, stubServer, items, titles, frames, wait, $, $$ } from './list-helpers.js';
import { waitFor } from './helpers.js';
import type { ColumnDef } from '../../src/types.js';

describe('list: paging, groups, selection, states', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });
  const page = (c: HTMLElement) => $(c, '.rt-list-page').textContent;
  const nav = (c: HTMLElement) => $$<HTMLButtonElement>(c, '.rt-pagination button');

  it('client pager', () => {
    const m = mountAt(375, { columns: COLS, data: rows(12), pagination: { enabled: true, pageSize: 5, pageSizeOptions: [5, 10] } });
    cleanup = m.cleanup;
    const events: number[] = [];
    m.grid.el!.addEventListener('raccoon:pageChange', e => events.push((e as CustomEvent).detail.page));
    expect(page(m.container)).toBe('Page 1 of 3');
    expect(nav(m.container).map(b => b.disabled)).toEqual([true, false]);
    nav(m.container)[1].click(); nav(m.container)[1].click();
    expect(page(m.container)).toBe('Page 3 of 3');
    expect(nav(m.container).map(b => b.disabled)).toEqual([false, true]);
    expect(items(m.container)).toHaveLength(2);
    expect(events).toEqual([2, 3]);
    m.grid.el!.addEventListener('raccoon:beforePageChange', e => e.preventDefault(), { once: true });
    nav(m.container)[0].click();
    expect(page(m.container)).toBe('Page 3 of 3');
    const size = $<HTMLSelectElement>(m.container, '.rt-pagination select');
    size.value = '10'; size.dispatchEvent(new Event('change'));
    expect(page(m.container)).toBe('Page 1 of 2');
    expect(items(m.container)).toHaveLength(10);
  });

  it('unknown total', async () => {
    const bodies = stubServer(undefined);
    vi.stubGlobal('fetch', vi.fn(async (_u: string, i: RequestInit) => { bodies.push(JSON.parse(String(i.body))); return new Response(JSON.stringify({ data: rows(5), total: -1 })); }));
    const m = mountAt(375, { columns: COLS, serverAdapter: { url: '/x' }, pagination: { enabled: true, pageSize: 5 } });
    cleanup = m.cleanup;
    await waitFor(() => items(m.container).length === 5);
    expect(page(m.container)).toBe('Page 1');
    expect(nav(m.container)[1].disabled).toBe(false);
    nav(m.container)[1].click();
    await waitFor(() => bodies.length === 2);
    expect(bodies[1].page).toBe(2);
  });

  it('client groups: expand, count, aggregation with the column name', () => {
    const columns = [{ id: 'n', index: 'n', text: 'Amount', summaryRenderer: ({ value }) => `<b>${value}</b>` }, ...COLS.slice(1)] as ColumnDef[];
    const m = mountAt(375, { columns, data: rows(9), rowGroups: ['dept'], aggregations: [{ index: 'n', fn: 'sum' }], checkboxColumn: true });
    cleanup = m.cleanup;
    const group = () => $$(m.container, '.rt-list-group')[0];
    const toggle = () => $<HTMLButtonElement>(group(), '.rt-list-group-toggle');
    expect($(group(), '.rt-list-group-count').textContent).toBe('3');
    expect($(group(), '.rt-list-group-ag').textContent).toBe('Amount9');
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    toggle().click();
    expect(items(m.container)).toHaveLength(3);
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    const cb = $<HTMLInputElement>(group(), 'input[type="checkbox"]');
    cb.click();
    expect($$(m.container, '.rt-list-item.rt-row-selected')).toHaveLength(3);
    toggle().click();
    expect(items(m.container)).toHaveLength(0);
  });

  it('server groups', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      data: rows(6).sort((a, b) => a.dept.localeCompare(b.dept)), total: 6, groups: { x: { amount: 40 } },
    }))));
    const m = mountAt(375, { columns: COLS, serverAdapter: { url: '/x' }, rowGroups: ['dept'], rowGroupExpanded: true });
    cleanup = m.cleanup;
    await waitFor(() => $$(m.container, '.rt-list-group').length === 3);
    expect($(m.container, '.rt-list-group-count').textContent).toBe('40');
    expect(items(m.container)).toHaveLength(6);
    $(m.container, '.rt-list-group-toggle').click();
    expect(items(m.container)).toHaveLength(4);
  });

  it('server: another page starts from the top, refresh() keeps the position', async () => {
    stubServer(200);
    const m = mountAt(375, { columns: COLS, serverAdapter: { url: '/x' }, pagination: { enabled: true, pageSize: 50 } });
    cleanup = m.cleanup;
    await waitFor(() => items(m.container).length > 0);
    const body = m.grid.bodyEl!;
    body.scrollTop = 1500;
    await frames(4);
    const first = () => items(m.container).find(i => i.getBoundingClientRect().bottom > body.getBoundingClientRect().top + 1)!.dataset['rowIndex'];
    const before = first();
    expect(Number(before)).toBeGreaterThan(5);
    m.grid.refresh();
    await wait(60);
    expect(first()).toBe(before);
    nav(m.container)[1].click();
    await wait(60);
    expect(body.scrollTop).toBe(0);
    expect(titles(m.container)[0]).toContain('Item 50');
  });

  it('expanding a group keeps the focus on its button', () => {
    const m = mountAt(375, { columns: COLS, data: rows(9), rowGroups: ['dept'] });
    cleanup = m.cleanup;
    const toggle = $<HTMLButtonElement>(m.container, '.rt-list-group-toggle');
    toggle.focus();
    toggle.click();
    expect(document.activeElement).toBe($(m.container, '.rt-list-group-toggle'));
    toggle.click();
    expect(document.activeElement).toBe(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('setById() redraws a custom card', () => {
    const m = mountAt(375, { columns: COLS, data: rows(3), responsive: { renderItem: i => `<i class="mine">${i.name}</i>` } });
    cleanup = m.cleanup;
    m.grid.setById('1', 'name', 'Changed');
    expect($$(m.container, '.mine').map(e => e.textContent)[1]).toBe('Changed');
    expect(items(m.container)).toHaveLength(3);
  });

  it('row checkboxes and select all, with partial state', () => {
    const m = mountAt(375, { columns: COLS, data: rows(3), checkboxColumn: true });
    cleanup = m.cleanup;
    const all = $<HTMLInputElement>(m.container, '.rt-list-select-all input');
    $<HTMLInputElement>(items(m.container)[0], '.rt-list-check input').click();
    expect(all.indeterminate).toBe(true);
    all.click();
    expect(m.grid.getSelectedRows()).toHaveLength(3);
    expect($$(m.container, '.rt-row-selected')).toHaveLength(3);
    expect(all.indeterminate).toBe(false);
  });

  it('empty and error states', async () => {
    const m = mountAt(375, { columns: COLS, data: [] });
    expect($(m.container, '.rt-empty').offsetHeight).toBeGreaterThan(40);
    m.cleanup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    const e = mountAt(375, { columns: COLS, serverAdapter: { url: '/x' }, height: undefined });
    cleanup = e.cleanup;
    await waitFor(() => !!$(e.container, '.rt-error'));
    expect($(e.container, '.rt-error-retry').offsetHeight).toBeGreaterThanOrEqual(44);
  });

  it('list roles, restored on leave', async () => {
    const m = mountAt(375, { columns: COLS, data: rows(3), checkboxColumn: true, ariaLabel: 'People' });
    cleanup = m.cleanup;
    expect(m.grid.el!.hasAttribute('role')).toBe(false);
    expect(m.grid.bodyEl!.getAttribute('role')).toBe('list');
    expect(m.grid.bodyEl!.getAttribute('aria-label')).toBe('People');
    expect(items(m.container).every(i => i.getAttribute('role') === 'listitem')).toBe(true);
    await m.resize(800);
    expect(m.grid.el!.getAttribute('role')).toBe('grid');
    expect(m.grid.el!.getAttribute('aria-multiselectable')).toBe('true');
    expect(m.grid.el!.getAttribute('aria-label')).toBe('People');
    expect(m.grid.bodyEl!.getAttribute('role')).toBe('rowgroup');
    expect($$(m.container, '[class*="rt-list"]')).toHaveLength(0);
  });
});
