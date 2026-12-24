import { describe, it, expect, afterEach } from 'vitest';
import { mountGrid } from './helpers.js';
import type { ColumnDef, GridConfig } from '../../src/types.js';

const COLS = [
  { id: 'a', index: 'a', text: 'A' },
  { id: 'n', index: 'n', text: 'N', type: 'number' },
  { id: 'd', index: 'd', text: 'D', type: 'date' },
  { id: 'b', index: 'b', text: 'B', type: 'boolean' },
] as ColumnDef[];

describe('grid: filter operators are translated', () => {
  let cleanup: () => void;
  afterEach(() => cleanup?.());
  const mount = (cfg: Partial<GridConfig>) => {
    const m = mountGrid({ columns: COLS, data: [], filterBar: true, ...cfg });
    cleanup = m.cleanup;
    const sign = (id: string) => m.container.querySelector<HTMLElement>(`.rt-filter-bar-cell[data-col-id="${id}"] .rt-filter-field-sign`)!;
    const menu = (id: string) => {
      sign(id).click();
      const items = [...document.querySelectorAll('.rt-filter-sign-item span')].map(e => e.textContent);
      m.grid._closePopups();
      return items;
    };
    return { ...m, sign, menu };
  };

  it('Italian menus, tooltips, boolean options and date picker labels', () => {
    const { container, sign, menu } = mount({ locale: 'it' });
    expect(sign('a').title).toBe('Contiene');
    expect(menu('a')).toEqual(['Contiene', 'Non contiene', 'Uguale a', 'Diverso da', 'Inizia con', 'Finisce con', 'Espressione regolare', 'Vuoto', 'Non vuoto']);
    expect(menu('n').slice(3, 7)).toEqual(['Maggiore di', 'Minore di', 'Positivo', 'Negativo']);
    expect(menu('d').slice(2, 6)).toEqual(['Dopo il', 'Prima del', 'Dal', 'Fino al']);
    expect(sign('a').querySelector('path')!.getAttribute('d')).not.toBe('');
    const bool = container.querySelector<HTMLSelectElement>('.rt-filter-bar-cell[data-col-id="b"] select')!;
    expect([...bool.options].map(o => o.textContent)).toEqual(['— Tutti —', 'Vero', 'Falso', 'Vuoto']);
    container.querySelector<HTMLElement>('.rt-datepicker-input')!.click();
    expect([...document.querySelectorAll('.rt-dp-nav-btn')].map(b => b.getAttribute('aria-label'))).toEqual(['Mese precedente', 'Mese successivo']);
    expect(container.querySelector('.rt-datepicker-clear')!.getAttribute('aria-label')).toBe('Cancella');
  });

  it('English stays as it was and localeOverride wins', () => {
    const { menu, container } = mount({ localeOverride: { signContains: 'Has' } });
    expect(menu('a')).toEqual(['Has', 'Not Contains', 'Equals', 'Not Equals', 'Starts with', 'Ends with', 'Regex', 'Empty', 'Not Empty']);
    const bool = container.querySelector<HTMLSelectElement>('.rt-filter-bar-cell[data-col-id="b"] select')!;
    expect(bool.options[3].textContent).toBe('Null / Empty');
  });
});
