import { vi } from 'vitest';
import { RaccoonGrid } from '../../src/RaccoonGrid.js';
import type { ColumnDef, GridConfig, RowData, ServerRequestParams } from '../../src/types.js';

export const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
export const frames = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r)); };

export function mountAt<T extends RowData>(width: number, config: GridConfig<T>) {
  const container = document.createElement('div');
  container.style.width = `${width}px`;
  document.body.appendChild(container);
  const grid = new RaccoonGrid({ height: 500, responsive: {}, ...config });
  grid.render(container);
  return {
    grid, container,
    resize: async (w: number) => { container.style.width = `${w}px`; await frames(5); },
    cleanup: () => { grid.destroy(); container.remove(); },
  };
}

export const $ = <E extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) => root.querySelector<E>(sel)!;
export const $$ = <E extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) => [...root.querySelectorAll<E>(sel)];
export const items = (c: HTMLElement) => $$(c, '.rt-list-item');
export const titles = (c: HTMLElement) => $$(c, '.rt-list-title').map(e => e.textContent);

export const COLS = [
  { id: 'n', index: 'n', text: 'N', type: 'number' },
  { id: 'name', index: 'name', text: 'Name', responsive: { role: 'title' } },
  { id: 'dept', index: 'dept', text: 'Dept' },
] as ColumnDef[];

export const rows = (count: number) => Array.from({ length: count }, (_, i) => ({
  n: i, name: `Item ${i}${i % 3 === 0 ? ' with a long description that needs more than one line on a phone'.repeat(1 + (i % 4)) : ''}`,
  dept: ['x', 'y', 'z'][i % 3],
}));

/** Stub fetch with paged rows; `bodies` collects the request bodies. */
export function stubServer(total: number | undefined = 100) {
  const bodies: ServerRequestParams[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
    const p = JSON.parse(String(init.body)) as ServerRequestParams;
    bodies.push(p);
    return new Response(JSON.stringify({ data: rows(200).slice(p.start, p.start + p.limit), total: total ?? -1 }));
  }));
  return bodies;
}
