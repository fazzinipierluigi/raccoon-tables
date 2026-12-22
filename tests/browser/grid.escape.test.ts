import { describe, it, expect, afterEach } from 'vitest';
import { mountGrid, waitFor, getRows } from './helpers.js';
import type { ColumnDef } from '../../src/types.js';

const PAYLOAD = `<img src="x" onerror="window.__rtXss = true">`;

declare global {
  interface Window { __rtXss?: boolean }
}

function cell(container: HTMLElement, index: string): HTMLElement {
  return getRows(container)[0].querySelector<HTMLElement>(`[data-index="${index}"]`)!;
}

describe('grid: HTML escaping', () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    delete window.__rtXss;
  });

  it('escapes plain string values by default', async () => {
    const { container, cleanup: c } = mountGrid({
      columns: [{ id: 'name', index: 'name' } as ColumnDef],
      data: [{ name: PAYLOAD }],
    });
    cleanup = c;
    await waitFor(() => getRows(container).length === 1);

    const el = cell(container, 'name');
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toBe(PAYLOAD);
    await new Promise(r => setTimeout(r, 50));
    expect(window.__rtXss).toBeUndefined();
  });

  it('escapes the result of column.format (plain-text contract)', async () => {
    const { container, cleanup: c } = mountGrid({
      columns: [{ id: 'name', index: 'name', format: ({ value }) => `Name: ${value}` } as ColumnDef],
      data: [{ name: PAYLOAD }],
    });
    cleanup = c;
    await waitFor(() => getRows(container).length === 1);

    const el = cell(container, 'name');
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toBe(`Name: ${PAYLOAD}`);
  });

  it('escapes unparseable values in typed columns (date / currency fallbacks)', async () => {
    const { container, cleanup: c } = mountGrid({
      columns: [
        { id: 'd', index: 'd', type: 'date' } as ColumnDef,
        { id: 'dt', index: 'dt', type: 'datetime' } as ColumnDef,
        { id: 'cur', index: 'cur', type: 'currency' } as ColumnDef,
      ],
      data: [{ d: PAYLOAD, dt: PAYLOAD, cur: PAYLOAD }],
    });
    cleanup = c;
    await waitFor(() => getRows(container).length === 1);

    for (const idx of ['d', 'dt', 'cur']) {
      const el = cell(container, idx);
      expect(el.querySelector('img'), idx).toBeNull();
      expect(el.textContent, idx).toBe(PAYLOAD);
    }
  });

  it('escapes values written through setById()', async () => {
    const { grid, container, cleanup: c } = mountGrid({
      columns: [{ id: 'name', index: 'name' } as ColumnDef],
      data: [{ name: 'safe' }],
    });
    cleanup = c;
    await waitFor(() => getRows(container).length === 1);

    const id = getRows(container)[0].dataset['id']!;
    grid.setById(id, 'name', PAYLOAD);

    const el = cell(container, 'name');
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toBe(PAYLOAD);
  });

  it('inserts column.render output as raw HTML (caller is responsible for escaping)', async () => {
    const { container, cleanup: c } = mountGrid({
      columns: [{ id: 'name', index: 'name', render: ({ value }) => `<b class="tag">${String(value)}</b>` } as ColumnDef],
      data: [{ name: 'bold' }],
    });
    cleanup = c;
    await waitFor(() => getRows(container).length === 1);

    const b = cell(container, 'name').querySelector('b.tag');
    expect(b).not.toBeNull();
    expect(b!.textContent).toBe('bold');
  });
});
