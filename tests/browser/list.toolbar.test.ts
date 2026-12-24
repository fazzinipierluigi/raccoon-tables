import { describe, it, expect, afterEach, vi } from 'vitest';
import { userEvent } from '@vitest/browser/context';
import { mountAt, rows, stubServer, titles, items, frames, wait, $, $$ } from './list-helpers.js';
import { waitFor } from './helpers.js';
import type { ColumnDef, GridConfig } from '../../src/types.js';

const COLS = [
  { id: 'name', index: 'name', text: 'Name', filterSigns: ['a_', '='] },
  { id: 'n', index: 'n', text: 'N', type: 'number' },
  { id: 'dept', index: 'dept', text: 'Dept', filterLookup: { options: [{ value: 'x', name: 'Xylo' }, { value: 'y', name: 'Yoyo' }] } },
  { id: 'multi', index: 'multi', text: 'Multi', filterLookup: { multiple: true, options: [{ value: 1, name: 'One' }, { value: 2, name: 'Two' }] } },
  { id: 'day', index: 'day', text: 'Day', type: 'date', responsive: { role: 'hidden' } },
  { id: 'ok', index: 'ok', text: 'Ok', type: 'boolean' },
  { id: 'no', index: 'no', text: 'No', filterable: false, sortable: false, groupable: false },
  { id: 'gone', index: 'gone', text: 'Gone', hidden: true },
  { id: 'menu', text: '', render: () => '<button>m</button>', responsive: { role: 'actions' } },
] as ColumnDef[];

const btn = (c: ParentNode, a: string) => $<HTMLButtonElement>(c, `.rt-list-bar-btn[data-action="${a}"]`);
const field = (id: string) => $(document, `.rt-sheet [data-col-id="${id}"]`);
const sheet = () => document.querySelector<HTMLDialogElement>('dialog.rt-sheet[open]');
const set = (el: HTMLInputElement | HTMLSelectElement, v: string) => {
  el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
};
const setFilter = (id: string, value: string, sign?: string) => {
  if (sign) set($(field(id), '.rt-sheet-operator'), sign);
  set($(field(id), '.rt-sheet-value'), value);
};
const apply = () => $(document, '.rt-sheet-apply').click();

describe('list: toolbar and panels', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });

  const mount = (cfg: Partial<GridConfig> = {}, width = 375) => {
    const m = mountAt(width, { columns: COLS, data: rows(30), filterBar: true, ...cfg });
    cleanup = m.cleanup;
    return m;
  };
  async function mountServer(cfg: Partial<GridConfig> = {}) {
    const bodies = stubServer(100);
    const m = mount({ data: undefined, serverAdapter: { url: '/x' }, pagination: { enabled: true, pageSize: 10 }, ...cfg });
    await waitFor(() => items(m.container).length === 10);
    const events: unknown[] = [];
    m.grid.el!.addEventListener('raccoon:filter', e => events.push((e as CustomEvent).detail.filters));
    return { ...m, bodies, events };
  }

  it('shows only the buttons that can be used', () => {
    const a = mount();
    expect($$(a.container, '.rt-list-bar-btn').map(b => b.dataset['action'])).toEqual(['filter', 'sort']);
    a.cleanup();
    const b = mount({ filterBar: false, rowGroupBar: true, searchBar: true });
    expect($$(b.container, '.rt-list-bar-btn').map(x => x.dataset['action'])).toEqual(['sort', 'group']);
    expect($(b.container, '.rt-list-bar .rt-search-bar-input')).not.toBeNull();
    b.cleanup();
    const c = mount({ filterBar: false, columns: [{ id: 'q', index: 'q', text: 'Q', sortable: false }] as ColumnDef[] });
    expect($(c.container, '.rt-list-bar').offsetHeight).toBe(0);
  });

  it('filters offered: visible and filterable columns, hidden role included', () => {
    const m = mount();
    btn(m.container, 'filter').click();
    expect($$(document, '.rt-sheet-field').map(f => f.dataset['colId'])).toEqual(['name', 'n', 'dept', 'multi', 'day', 'ok']);
    expect([...$<HTMLSelectElement>(field('name'), '.rt-sheet-operator').options].map(o => o.textContent)).toEqual(['Starts with', 'Contains']);
    expect($<HTMLInputElement>(field('n'), '.rt-sheet-value').inputMode).toBe('decimal');
    expect($$(document, '.rt-sheet input[type="date"], .rt-sheet input[type="datetime-local"], .rt-sheet input[type="number"]')).toHaveLength(0);
  });

  it('server: Apply sends one request and one event for all the fields, page 1', async () => {
    const { container, grid, bodies, events } = await mountServer();
    grid._goToPage(4);
    await waitFor(() => bodies.length === 2);
    await wait(30);
    btn(container, 'filter').click();
    setFilter('name', 'Item');
    setFilter('n', '5', '>');
    set($(field('dept'), 'select'), 'y');
    $$<HTMLInputElement>(field('multi'), 'input[type="checkbox"]').forEach(c => c.click());
    set($(field('ok'), 'select'), 'T');
    apply();
    await wait(80);
    expect(sheet()).toBeNull();
    expect(bodies).toHaveLength(3);
    expect(bodies[2]).toMatchObject({ page: 1, start: 0, filters: [
      { index: 'name', value: 'Item', sign: '=' }, { index: 'n', value: '5', sign: '>' }, { index: 'dept', value: 'y', sign: '==' },
      { index: 'multi', value: [1, 2], sign: 'in' }, { index: 'ok', value: null, sign: 'T' },
    ] });
    expect(events).toHaveLength(1);
    expect($(container, '.rt-list-bar-count').textContent).toBe('5');
    expect($$(container, '.rt-list-chip').map(c => c.textContent)).toEqual([
      'Name Contains Item', 'N Greater Than 5', 'Dept: Yoyo', 'Multi: One, Two', 'Ok: True',
    ]);

    btn(container, 'filter').click();
    apply();
    await wait(40);
    expect(bodies).toHaveLength(3); // nothing changed

    btn(container, 'filter').click();
    setFilter('n', '99');
    $(document, '.rt-sheet-close').click();
    await wait(40);
    expect(bodies).toHaveLength(3); // discarded
    btn(container, 'filter').click();
    expect($<HTMLInputElement>(field('n'), '.rt-sheet-value').value).toBe('5');

    $(document, '.rt-sheet-reset').click();
    await wait(60);
    expect(bodies).toHaveLength(4);
    expect(bodies[3].filters).toEqual([]);
    expect(events).toHaveLength(2);
    expect($$(container, '.rt-list-chip')).toHaveLength(0);
  });

  it('cancelling beforeFilter drops only that column', async () => {
    const { container, grid, bodies } = await mountServer();
    grid.el!.addEventListener('raccoon:beforeFilter', e => { if ((e as CustomEvent).detail.columnId === 'n') e.preventDefault(); });
    btn(container, 'filter').click();
    setFilter('name', 'I'); setFilter('n', '5');
    apply();
    await wait(60);
    expect(bodies.at(-1)!.filters).toEqual([{ index: 'name', value: 'I', sign: '=' }]);
  });

  it('a column that is not touched keeps both its filters', async () => {
    const { container, bodies } = await mountServer({ layout: { columns: [], filters: [
      { columnId: 'n', value: '5', sign: '>' }, { columnId: 'n', value: '50', sign: '<' }] } });
    expect($$(container, '.rt-list-chip')).toHaveLength(2);
    btn(container, 'filter').click();
    setFilter('name', 'I');
    apply();
    await wait(60);
    expect(bodies.at(-1)!.filters).toHaveLength(3);
    $$(container, '.rt-list-chip')[1].click();
    await wait(60);
    expect(bodies.at(-1)!.filters!.map(f => f.sign)).toEqual(['>', '=']);
  });

  it('valueless operators hide the value; clearing a value removes the filter', () => {
    const m = mount({ columns: COLS.map(c => (c.id === 'name' ? { ...c, filterSigns: undefined } : c)) });
    btn(m.container, 'filter').click();
    set($(field('name'), '.rt-sheet-operator'), 'empty');
    expect($(field('name'), '.rt-sheet-value').offsetParent).toBeNull();
    apply();
    expect(m.grid.store.filters).toMatchObject([{ value: null, sign: 'empty' }]);
    expect(items(m.container)).toHaveLength(0);
    btn(m.container, 'filter').click();
    set($(field('name'), '.rt-sheet-operator'), '=');
    apply();
    expect(m.grid.store.filters).toHaveLength(0);
  });

  it('date fields use the library calendar, inside the dialog, 320 px wide, Esc in two steps', async () => {
    const m = mount({}, 320);
    m.container.style.position = 'absolute'; m.container.style.left = '0';
    const trigger = btn(m.container, 'filter');
    trigger.click();
    $(field('day'), '.rt-datepicker-input').focus(); // as a real tap does
    $(field('day'), '.rt-datepicker-input').click();
    const popup = $(document, '.rt-datepicker-popup');
    expect(popup.parentElement).toBe(sheet());
    expect(popup.offsetWidth).toBeLessThanOrEqual(320);
    const day = $(popup, '.rt-dp-day').getBoundingClientRect();
    expect(Math.min(day.width, day.height)).toBeGreaterThanOrEqual(43.9);
    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('.rt-datepicker-popup')).toBeNull();
    expect(sheet()).not.toBeNull();
    $(field('day'), '.rt-datepicker-input').click();
    $$(document, '.rt-dp-day:not(.rt-dp-day--other-month)')[9].click();
    apply();
    expect(m.grid.store.filters[0]).toMatchObject({ sign: '==' });
    expect(String(m.grid.store.filters[0].value)).toMatch(/^\d{4}-\d\d-10$/);
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    await userEvent.keyboard('{Escape}');
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('lookup from a url is loaded once and names the chip', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{ value: 7, name: 'Seven' }])));
    vi.stubGlobal('fetch', fetchMock);
    const m = mount({ columns: [{ id: 'name', index: 'name', text: 'Name' }, { id: 'k', index: 'n', text: 'K', filterLookup: { url: '/opts' } }] as ColumnDef[] });
    btn(m.container, 'filter').click();
    await waitFor(() => $<HTMLSelectElement>(field('k'), 'select').options.length === 2);
    set($(field('k'), 'select'), '7');
    apply();
    await waitFor(() => $(m.container, '.rt-list-chip')?.textContent === 'K: Seven');
    btn(m.container, 'filter').click();
    await wait(20);
    expect($<HTMLSelectElement>(field('k'), 'select').value).toBe('7');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sort panel', () => {
    const m = mount();
    const events: unknown[] = [];
    m.grid.el!.addEventListener('raccoon:sort', e => events.push((e as CustomEvent).detail.sorters));
    btn(m.container, 'sort').click();
    expect($$(document, '.rt-sheet input[name^="rt-sort-col"]').map(i => (i as HTMLInputElement).value)).toEqual(['', 'name', 'n', 'dept', 'multi', 'day', 'ok']);
    $(document, '.rt-sheet input[value="n"]').click();
    $(document, '.rt-sheet input[value="DESC"]').click();
    apply();
    expect(titles(m.container)[0]).toContain('Item 29');
    btn(m.container, 'sort').click();
    expect($<HTMLInputElement>(document, '.rt-sheet input[value="n"]').checked).toBe(true);
    apply();
    expect(events).toHaveLength(1);
    btn(m.container, 'sort').click();
    $(document, '.rt-sheet input[name^="rt-sort-col"][value=""]').click();
    apply();
    expect(events).toEqual([[{ columnId: 'n', dir: 'DESC' }], []]);
  });

  it('group panel, in selection order', () => {
    const m = mount({ rowGroupBar: true });
    btn(m.container, 'group').click();
    const boxes = () => $$<HTMLInputElement>(document, '.rt-sheet input[type="checkbox"]');
    expect(boxes().map(b => b.value)).toEqual(['name', 'n', 'dept', 'multi', 'day', 'ok']);
    boxes()[2].click(); boxes()[0].click();
    apply();
    expect(m.grid.store.rowGroups).toEqual(['dept', 'name']);
    expect($$(m.container, '.rt-list-group')).toHaveLength(3);
    btn(m.container, 'group').click();
    boxes().filter(b => b.checked).forEach(b => b.click());
    apply();
    expect(m.grid.store.rowGroups).toEqual([]);
  });

  it('touch sizes, 16 px fields, translated texts, no overflow at 320 px', async () => {
    const m = mount({ locale: 'it' }, 320);
    btn(m.container, 'filter').click();
    await frames();
    const d = sheet()!;
    expect($(d, '.rt-sheet-title').textContent).toBe('Filtri');
    expect($(d, '.rt-sheet-apply').textContent).toBe('Applica');
    expect($(d, '.rt-sheet-reset').textContent).toBe('Azzera');
    expect($<HTMLSelectElement>(field('name'), '.rt-sheet-operator').options[0].textContent).toBe('Inizia con');
    d.style.width = '320px';
    const panel = $(d, '.rt-sheet-panel');
    panel.style.width = '320px';
    expect(panel.scrollWidth).toBeLessThanOrEqual(320);
    const body = $(d, '.rt-sheet-body');
    expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth);
    for (const el of $$(d, 'button, select, input:not([type="checkbox"]), label.rt-sheet-option')) {
      if (!el.offsetParent || el.closest('.rt-datepicker-wrap button')) continue;
      expect(el.getBoundingClientRect().height, el.className).toBeGreaterThanOrEqual(44);
      if (el.matches('input, select')) expect(parseFloat(getComputedStyle(el).fontSize), el.className).toBeGreaterThanOrEqual(16);
    }
    expect(parseFloat(getComputedStyle($(d, '.rt-datepicker-input')).fontSize)).toBeGreaterThanOrEqual(16);
  });

  it.each(['en', 'it', 'es', 'fr', 'de'])('button labels are never cut at 320 px: %s', async (locale) => {
    const m = mount({ locale, rowGroupBar: true, rowGroups: ['dept'] }, 320);
    m.grid.filter(m.grid.columnsById['name'], 'Item');
    m.grid.sort(m.grid.columnsById['n']);
    await frames();
    for (const l of $$(m.container, '.rt-list-bar-label')) expect(l.scrollWidth, l.textContent!).toBeLessThanOrEqual(l.clientWidth);
    expect($(m.container, '.rt-list-bar').scrollWidth).toBeLessThanOrEqual(320);
  });

  it('changing mode closes the panel', async () => {
    const m = mount();
    btn(m.container, 'filter').click();
    await m.resize(900);
    expect(document.querySelector('.rt-sheet')).toBeNull();
    expect(m.grid.getDisplayMode()).toBe('grid');
  });
});
