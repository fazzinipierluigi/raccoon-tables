import { describe, it, expect, afterEach } from 'vitest';
import { mountGrid, waitFor, getRows } from './helpers.js';
import type { ColumnDef } from '../../src/types.js';

const COLS: ColumnDef[] = [
  { id: 'name', text: 'Name', index: 'name' } as ColumnDef,
  { id: 'age',  text: 'Age',  index: 'age', type: 'number' } as ColumnDef,
];
const DATA = [{ name: 'Alice', age: 30 }, { name: 'Bob', age: 25 }];

const nextMutation = () => new Promise(r => setTimeout(r, 0));

describe('grid: color scheme', () => {
  let cleanup: () => void;
  afterEach(() => {
    cleanup?.();
    document.documentElement.removeAttribute('data-bs-theme');
  });

  it("dark: 'attribute' follows data-bs-theme on <html> live", async () => {
    document.documentElement.setAttribute('data-bs-theme', 'light');
    const { grid, cleanup: c } = mountGrid({ columns: COLS, data: DATA, dark: 'attribute' });
    cleanup = c;

    expect(grid.el!.classList.contains('rt-light')).toBe(true);
    expect(grid.el!.classList.contains('rt-dark')).toBe(false);

    document.documentElement.setAttribute('data-bs-theme', 'dark');
    await nextMutation();
    expect(grid.el!.classList.contains('rt-dark')).toBe(true);
    expect(grid.el!.classList.contains('rt-light')).toBe(false);
  });

  it('prefers the nearest ancestor carrying the attribute, with a custom name', async () => {
    document.documentElement.setAttribute('data-bs-theme', 'light');
    const host = document.createElement('section');
    host.setAttribute('data-theme', 'dark');
    document.body.appendChild(host);

    const { grid, container, cleanup: c } = mountGrid({ columns: COLS, data: DATA, dark: 'attribute', darkAttribute: 'data-theme' });
    host.appendChild(container);
    grid.setTheme('raccoon', 'attribute');   // re-resolve after moving under the host
    cleanup = () => { c(); host.remove(); };

    expect(grid.el!.classList.contains('rt-dark')).toBe(true);
    host.setAttribute('data-theme', 'light');
    await nextMutation();
    expect(grid.el!.classList.contains('rt-light')).toBe(true);
  });

  it('explicit dark wins: rt-dark tokens apply to the wrapper and propagated popups', async () => {
    const { grid, container, cleanup: c } = mountGrid({ columns: COLS, data: DATA, dark: true });
    cleanup = c;
    await waitFor(() => getRows(container).length === 2);

    const bg = getComputedStyle(grid.el!).getPropertyValue('--rt-color-bg').trim();
    expect(bg).toBe('#1e2228');

    const menuBtn = container.querySelector<HTMLElement>('.rt-header-cell-menu-btn')!;
    menuBtn.click();
    const menu = document.querySelector<HTMLElement>('.rt-header-cell-menu')!;
    expect(menu.classList.contains('rt-dark')).toBe(true);
    expect(getComputedStyle(menu).getPropertyValue('--rt-color-bg').trim()).toBe('#1e2228');
    grid.closeHeaderCellMenu();
  });

  it('tabler theme reads host --tblr-* variables', async () => {
    document.documentElement.style.setProperty('--tblr-bg-surface', 'rgb(1, 2, 3)');
    const { grid, cleanup: c } = mountGrid({ columns: COLS, data: DATA, theme: 'tabler' });
    cleanup = () => { c(); document.documentElement.style.removeProperty('--tblr-bg-surface'); };

    const body = grid.bodyEl!;
    expect(getComputedStyle(body).backgroundColor).toBe('rgb(1, 2, 3)');
  });

  it('tabler with explicit dark: false uses the built-in palette, not host variables', async () => {
    document.documentElement.style.setProperty('--tblr-bg-surface', 'rgb(1, 2, 3)');
    const { grid, cleanup: c } = mountGrid({ columns: COLS, data: DATA, theme: 'tabler', dark: false });
    cleanup = () => { c(); document.documentElement.style.removeProperty('--tblr-bg-surface'); };

    expect(getComputedStyle(grid.bodyEl!).backgroundColor).toBe('rgb(255, 255, 255)');
  });
});

describe('grid: accessibility', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());

  it('exposes grid / row / columnheader / gridcell roles and aria-sort', async () => {
    const { grid, container, cleanup: c } = mountGrid({
      columns: COLS, data: DATA, checkboxColumn: true, ariaLabel: 'People',
    });
    cleanup = c;
    await waitFor(() => getRows(container).length === 2);

    expect(grid.el!.getAttribute('role')).toBe('grid');
    expect(grid.el!.getAttribute('aria-label')).toBe('People');

    const headers = container.querySelectorAll('.rt-header-row [role="columnheader"]');
    expect(headers.length).toBe(3); // checkbox + 2 columns

    const row = getRows(container)[0];
    expect(row.getAttribute('role')).toBe('row');
    expect(row.querySelectorAll('[role="gridcell"]').length).toBe(3);

    const nameHeader = () => container.querySelector<HTMLElement>('.rt-header-cell[data-col-id="name"]')!;
    expect(nameHeader().getAttribute('aria-sort')).toBe('none');
    grid.sort(grid.columnsById['name'], 'ASC');
    expect(nameHeader().getAttribute('aria-sort')).toBe('ascending');
    grid.sort(grid.columnsById['name'], 'DESC');
    expect(nameHeader().getAttribute('aria-sort')).toBe('descending');
  });

  it('labels column menu buttons and checkboxes', async () => {
    const { container, cleanup: c } = mountGrid({ columns: COLS, data: DATA, checkboxColumn: true });
    cleanup = c;
    await waitFor(() => getRows(container).length === 2);

    const btn = container.querySelector<HTMLElement>('.rt-header-cell[data-col-id="age"] .rt-header-cell-menu-btn')!;
    expect(btn.getAttribute('role')).toBe('button');
    expect(btn.getAttribute('aria-label')).toBe('Column menu: Age');
    expect(btn.getAttribute('tabindex')).toBe('0');

    expect(container.querySelector('.rt-header-cell-checkbox input')!.getAttribute('aria-label')).toBe('Select all rows');
    expect(getRows(container)[0].querySelector('input[type="checkbox"]')!.getAttribute('aria-label')).toBe('Select row');
  });

  it('opens the column menu from the keyboard with role="menu"', async () => {
    const { grid, container, cleanup: c } = mountGrid({ columns: COLS, data: DATA });
    cleanup = c;
    await waitFor(() => getRows(container).length === 2);

    const btn = container.querySelector<HTMLElement>('.rt-header-cell-menu-btn')!;
    btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const menu = document.querySelector('.rt-header-cell-menu')!;
    expect(menu.getAttribute('role')).toBe('menu');
    expect(menu.querySelectorAll('[role="menuitem"]').length).toBeGreaterThan(0);
    grid.closeHeaderCellMenu();
  });
});
