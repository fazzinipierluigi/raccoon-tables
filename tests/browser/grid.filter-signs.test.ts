import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountGrid, waitFor } from './helpers.js';
import type { ColumnDef, FilterSign, GridConfig, RowData, ServerRequestParams } from '../../src/types.js';

const ROWS = [
  { id: 1, name: 'Alice', city: 'Rome',  amount: 10, born: '2020-01-01' },
  { id: 2, name: 'Bob',   city: 'Milan', amount: -5, born: '2021-06-15' },
];

const NO_REGEX: FilterSign[] = ['=', '!=', '==', '!==', 'a_', '_a', '>', '<', '>=', '<=', '+', '-', 'empty', '!empty'];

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

function cols(extra: Record<string, Partial<ColumnDef>> = {}): ColumnDef[] {
  return [
    { id: 'name',   text: 'Name',   index: 'name',   ...extra.name },
    { id: 'city',   text: 'City',   index: 'city',   ...extra.city },
    { id: 'amount', text: 'Amount', index: 'amount', type: 'number', ...extra.amount },
    { id: 'born',   text: 'Born',   index: 'born',   type: 'date', ...extra.born },
  ];
}

/** Open the sign menu of a column's filter field and return the operator labels. */
function signMenu(container: HTMLElement, colId: string): string[] {
  const btn = container.querySelector<HTMLElement>(`.rt-filter-bar-cell[data-col-id="${colId}"] .rt-filter-field-sign`)!;
  btn.click();
  const items = Array.from(document.querySelectorAll<HTMLElement>('.rt-filter-sign-list .rt-filter-sign-item'))
    .map(el => el.textContent ?? '');
  document.querySelectorAll('.rt-filter-sign-list').forEach(l => l.remove());
  return items;
}

const signTitle = (container: HTMLElement, colId: string) =>
  container.querySelector<HTMLElement>(`.rt-filter-bar-cell[data-col-id="${colId}"] .rt-filter-field-sign`)!.title;

const MODES: Array<[string, () => { cfg: Partial<GridConfig<RowData>>; bodies?: ServerRequestParams[] }]> = [
  ['client', () => ({ cfg: { data: ROWS } })],
  ['server', () => { const bodies = stubServer(); return { cfg: { serverAdapter: { url: '/api/rows' } }, bodies }; }],
];

describe.each(MODES)('grid: filter operators per column (%s mode)', (_mode, setup) => {
  let cleanup: () => void;
  let warnSpy: ReturnType<typeof vi.spyOn>;

  async function mount(config: Partial<GridConfig<RowData>>) {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { cfg, bodies } = setup();
    const m = mountGrid<RowData>({ columns: cols(), filterBar: true, ...cfg, ...config });
    cleanup = m.cleanup;
    if (bodies) await waitFor(() => bodies.length >= 1);
    await settle();
    return { ...m, bodies };
  }

  afterEach(() => {
    cleanup?.();
    warnSpy?.mockRestore();
    vi.unstubAllGlobals();
    document.querySelectorAll('.rt-filter-sign-list').forEach(l => l.remove());
  });

  it('without options a text column offers all 9 operators, Regex included', async () => {
    const { container } = await mount({});
    const items = signMenu(container, 'name');
    expect(items).toHaveLength(9);
    expect(items).toContain('Regex');
  });

  it('column filterSigns shows only those operators, in the given order', async () => {
    const { container } = await mount({ columns: cols({ name: { filterSigns: ['a_', '==', '='] } }) });
    expect(signMenu(container, 'name')).toEqual(['Starts with', 'Equals', 'Contains']);
    expect(signMenu(container, 'city')).toHaveLength(9);
  });

  it('defaultFilterSigns applies to every column of every type; column filterSigns overrides it', async () => {
    const { container } = await mount({
      defaultFilterSigns: NO_REGEX,
      columns: cols({ city: { filterSigns: ['=='] } }),
    });
    expect(signMenu(container, 'name')).not.toContain('Regex');
    expect(signMenu(container, 'name')).toHaveLength(8);
    expect(signMenu(container, 'city')).toEqual(['Equals']);
    expect(signMenu(container, 'amount')).toEqual(
      ['Contains', 'Equals', 'Not Equals', 'Greater Than', 'Less Than', 'Positive', 'Negative', 'Empty', 'Not Empty']);
    expect(signMenu(container, 'born')).toEqual(
      ['Equals', 'Not Equals', 'After', 'Before', 'After or Equal', 'Before or Equal', 'Empty', 'Not Empty']);
  });

  it('the filter field starts on the first allowed operator when the default one is excluded', async () => {
    const { container } = await mount({ columns: cols({ name: { filterSigns: ['a_', '=='] }, born: { filterSigns: ['>', '<'] } }) });
    expect(signTitle(container, 'name')).toBe('Starts with');
    expect(signTitle(container, 'born')).toBe('After');
  });

  it('grid.filter() with an excluded operator does nothing and warns', async () => {
    const { grid, bodies } = await mount({ defaultFilterSigns: NO_REGEX });
    const before = bodies?.length ?? 0;

    grid.filter(grid.columnsById['name'], 'A.*', 'regex');
    await settle();
    expect(grid.store.filters).toEqual([]);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('operator "regex" is not allowed on column "name"'));
    if (bodies) expect(bodies.length).toBe(before);

    grid.filter(grid.columnsById['name'], 'Ali', 'a_');
    await settle();
    expect(grid.store.filters.map(f => f.sign)).toEqual(['a_']);
    if (bodies) expect(bodies[bodies.length - 1].filters).toEqual([{ index: 'name', value: 'Ali', sign: 'a_' }]);
  });

  it('setLayout() drops saved filters that use an excluded operator', async () => {
    const { grid, bodies } = await mount({ defaultFilterSigns: NO_REGEX });
    grid.setLayout({
      columns: [{ id: 'name' }, { id: 'city' }, { id: 'amount' }, { id: 'born' }],
      filters: [
        { columnId: 'name', value: 'A.*', sign: 'regex' },
        { columnId: 'city', value: 'Ro', sign: 'a_' },
      ],
    });
    await settle();
    expect(grid.store.filters.map(f => [f.column.id, f.sign])).toEqual([['city', 'a_']]);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('operator "regex" is not allowed on column "name"'));
    if (bodies) expect(bodies[bodies.length - 1].filters).toEqual([{ index: 'city', value: 'Ro', sign: 'a_' }]);
  });
});
