import { describe, it, expect, afterEach, vi } from 'vitest';
import { mountGrid, waitFor } from './helpers.js';
import type { ColumnDef, GridConfig, RowData, ServerRequestParams, ServerResponse } from '../../src/types.js';

const COLS: ColumnDef[] = [
  { id: 'name',   text: 'Name',   index: 'name' },
  { id: 'action', text: 'Action', index: 'action' },
];

// Server returns rows ordered by group, with DB ids that overlap the grid's generated ids
const PAGE = [
  { id: 1, name: 'Alice', action: 'update' },
  { id: 2, name: 'Bob',   action: 'update' },
  { id: 3, name: 'Carol', action: 'create' },
];

const settle = () => new Promise(r => setTimeout(r, 80));

function stubServer(respond: (req: ServerRequestParams) => ServerResponse): ServerRequestParams[] {
  const bodies: ServerRequestParams[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    const req = JSON.parse(String(init.body)) as ServerRequestParams;
    bodies.push(req);
    return new Response(JSON.stringify(respond(req)), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  }));
  return bodies;
}

const grouped = (req: ServerRequestParams): ServerResponse => req.rowGroups?.length
  ? { data: PAGE, total: 40, groups: { update: { amount: 25 }, create: { amount: 15 } } }
  : { data: PAGE, total: 40 };

function groupRows(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>('.rt-row-group'))
    .sort((a, b) => Number(a.dataset['rowIndex']) - Number(b.dataset['rowIndex']))
    .map(r => ({
      label: r.querySelector('.rt-row-group-label')!.textContent,
      amount: r.querySelector('.rt-row-group-amount')!.textContent,
      expanded: r.getAttribute('aria-expanded'),
    }));
}

const dataRowNames = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-row-index]'))
    .filter(r => !r.classList.contains('rt-row-group'))
    .sort((a, b) => Number(a.dataset['rowIndex']) - Number(b.dataset['rowIndex']))
    .map(r => r.querySelector('[data-col-id="name"]')?.textContent ?? r.textContent);

async function mount(respond: (req: ServerRequestParams) => ServerResponse, extra: Partial<GridConfig<RowData>> = {}) {
  const bodies = stubServer(respond);
  const m = mountGrid<RowData>({
    columns: COLS.map(c => ({ ...c })),
    serverAdapter: { url: '/api/rows' },
    rowGroupBar: true,
    ...extra,
  });
  await waitFor(() => bodies.length >= 1);
  await settle();
  return { ...m, bodies };
}

describe('grid: server mode row groups', () => {
  let cleanup: () => void;
  afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });

  it('draws group header rows with label and server count (3 rows, 2 groups)', async () => {
    const { grid, container, bodies, cleanup: c } = await mount(grouped);
    cleanup = c;

    grid.reConfigRowGroups(['action']);
    await waitFor(() => bodies.length === 2);
    await settle();

    expect(bodies[1].rowGroups).toEqual(['action']);
    // server order kept (update first), counts from `groups`, collapsed by default
    expect(groupRows(container)).toEqual([
      { label: 'update', amount: '25', expanded: 'false' },
      { label: 'create', amount: '15', expanded: 'false' },
    ]);
    expect(dataRowNames(container)).toEqual([]);
  });

  it('expanding and collapsing a group shows and hides its rows', async () => {
    const { grid, container, bodies, cleanup: c } = await mount(grouped, { rowGroups: ['action'], rowGroupExpanded: true });
    cleanup = c;
    expect(bodies[0].rowGroups).toEqual(['action']);

    expect(groupRows(container).map(g => g.expanded)).toEqual(['true', 'true']);
    expect(dataRowNames(container)).toEqual(['Alice', 'Bob', 'Carol']);

    // collapse "update" with the expander, like a user
    container.querySelector<HTMLElement>('.rt-row-group[data-group="update"] .rt-row-group-expander')!.click();
    await settle();
    expect(dataRowNames(container)).toEqual(['Carol']);

    grid.expand('update');
    await settle();
    expect(dataRowNames(container)).toEqual(['Alice', 'Bob', 'Carol']);

    grid.collapse('create');
    await settle();
    expect(dataRowNames(container)).toEqual(['Alice', 'Bob']);
  });

  it('a collapsed group stays collapsed on the next server response', async () => {
    const { grid, container, bodies, cleanup: c } = await mount(grouped, { rowGroups: ['action'], rowGroupExpanded: true });
    cleanup = c;

    grid.collapse('update');
    grid.refresh();
    await waitFor(() => bodies.length === 2);
    await settle();

    expect(groupRows(container).map(g => g.expanded)).toEqual(['false', 'true']);
    expect(dataRowNames(container)).toEqual(['Carol']);
  });

  it('without `groups` in the response the count is the rows of the page', async () => {
    const { container, cleanup: c } = await mount(() => ({ data: PAGE, total: 40 }), { rowGroups: ['action'] });
    cleanup = c;
    expect(groupRows(container).map(g => [g.label, g.amount])).toEqual([['update', '2'], ['create', '1']]);
  });

  it('removing the groups goes back to flat rows', async () => {
    const { grid, container, bodies, cleanup: c } = await mount(grouped, { rowGroups: ['action'], rowGroupExpanded: true });
    cleanup = c;

    grid.reConfigRowGroups([]);
    await waitFor(() => bodies.length === 2);
    await settle();

    expect(groupRows(container)).toEqual([]);
    expect(dataRowNames(container)).toEqual(['Alice', 'Bob', 'Carol']);
  });
});
