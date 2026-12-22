/**
 * Raccoon Tables - Header mixin
 *
 * Renders the column header(s), handles:
 *   - Single and multi-level column groups
 *   - Sort indicators (single and multi-column)
 *   - Column resize (mousedown on resize handle → mousemove → mouseup)
 *   - Column menu (sort, filter, hide/show, group by)
 *   - Filter bar row below the header
 */

import type { RaccoonGrid } from '../RaccoonGrid.js';
import type { ColumnDef, ColumnGroup } from '../types.js';
import { isGroupable, isHideable } from '../utils/columnRules.js';
import { cls } from '../utils/cls.js';
import { div, span } from '../utils/dom.js';
import { svg } from '../utils/svg.js';
import { MULTI_LOOKUP_SYNC } from './Filter.js';
import { minColumnWidth, resizingMode } from './Column.js';

type Grid = RaccoonGrid<Record<string, unknown>>;


export const HeaderMixin = {
  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  renderHeader(this: Grid): void {
    if (!this.headerEl) return;
    this.headerEl.innerHTML = '';
    this.headerEl.setAttribute('role', 'rowgroup');

    if (this.config.columnGroups?.length) {
      this.renderGroupHeader();
    }

    const row = div(cls.headerRow);
    row.setAttribute('role', 'row');

    if (this.config.checkboxColumn) {
      const checkCell = this.createHeaderCheckboxCell();
      row.appendChild(checkCell);
    }

    for (const col of this.visibleColumns) {
      const cell = this.createHeaderCell(col);
      row.appendChild(cell);
    }

    this.headerRowEl = row;
    this.headerEl.appendChild(row);

    if (this.config.filterBar) {
      const filterRow = this.renderFilterBar();
      this.filterBarRowEl = filterRow;
      this.headerEl.appendChild(filterRow);
    } else {
      this.filterBarRowEl = null;
    }

    // Re-apply scroll offset to the new header DOM — renderHeader wipes translateX.
    this._syncHeaderScroll();
    this._updateStickyColumns();
  },

  _syncHeaderScroll(this: Grid): void {
    if (!this.bodyEl) return;
    const x = this.bodyEl.scrollLeft;
    if (this.headerRowEl) this.headerRowEl.style.transform = `translateX(${-x}px)`;
    if (this.filterBarRowEl) this.filterBarRowEl.style.transform = `translateX(${-x}px)`;
  },

  renderGroupHeader(this: Grid): void {
    if (!this.headerEl || !this.config.columnGroups) return;

    const defaultW = this.config.defaultColumnWidth ?? 100;
    const row = div(cls.headerGroupRow);
    row.setAttribute('role', 'row');

    this.config.columnGroups.forEach((group, gi) => {
      const groupEl = div(cls.headerGroupCell);
      groupEl.dataset['groupIndex'] = String(gi);
      groupEl.setAttribute('role', 'columnheader');
      const totalWidth = group.columns.reduce((sum: number, colId: string) => {
        const col = this.columnsById[colId];
        return sum + (col?.width ?? defaultW);
      }, 0);
      groupEl.style.width = `${totalWidth}px`;
      groupEl.textContent = group.text ?? '';

      if (group.cls) groupEl.classList.add(...group.cls.split(' ').filter(Boolean));

      row.appendChild(groupEl);
    });

    this.headerEl.appendChild(row);
  },

  createHeaderCell(this: Grid, col: ColumnDef): HTMLElement {
    const cell = div(cls.headerCell);
    cell.dataset['colId'] = col.id;
    cell.setAttribute('role', 'columnheader');
    const colWidth = col.width ?? this.config.defaultColumnWidth ?? 100;
    cell.style.width = `${colWidth}px`;

    if (col.cls) cell.classList.add(...col.cls.split(' ').filter(Boolean));

    // Pinned column indicator classes
    if (col.pinned) {
      const colIdx = this.visibleColumns.indexOf(col);
      if (col.pinned === 'left') {
        cell.classList.add(cls.headerCellPinnedLeft);
        if (this.visibleColumns[colIdx + 1]?.pinned !== 'left') {
          cell.classList.add(cls.headerCellPinnedLeftBoundary);
        }
      } else {
        cell.classList.add(cls.headerCellPinnedRight);
        if (this.visibleColumns[colIdx - 1]?.pinned !== 'right') {
          cell.classList.add(cls.headerCellPinnedRightBoundary);
        }
      }
    }

    // Title
    const titleEl = span(cls.headerCellTitle);
    titleEl.textContent = col.text ?? col.index ?? '';
    cell.appendChild(titleEl);

    // Pin icon for pinned columns
    if (col.pinned) {
      const pinIconEl = span(cls.headerCellPinIcon);
      pinIconEl.innerHTML = svg.pin;
      cell.appendChild(pinIconEl);
    }

    // Sort indicator
    const sortEl = div(cls.headerCellSort);
    const sorter = this.store.sorters.find(s => s.column.id === col.id);
    if (sorter) {
      cell.setAttribute('aria-sort', sorter.dir === 'ASC' ? 'ascending' : 'descending');
    } else if (col.sortable !== false) {
      cell.setAttribute('aria-sort', 'none');
    }
    if (sorter) {
      sortEl.innerHTML = sorter.dir === 'ASC' ? svg.sortAsc : svg.sortDesc;
      sortEl.classList.add(cls.headerCellSortActive);
      if (this.store.sorters.length > 1) {
        const idx = this.store.sorters.findIndex(s => s.column.id === col.id);
        sortEl.setAttribute('data-sort-order', String(idx + 1));
      }
    }
    cell.appendChild(sortEl);

    // Filter active indicator
    if (this.store.filters.some(f => f.column.id === col.id)) {
      const filterIndicator = span(cls.headerCellFilterActive);
      filterIndicator.innerHTML = svg.filter;
      cell.appendChild(filterIndicator);
    }

    // Menu button
    if (col.menuItems !== false) {
      const menuBtn = div(cls.headerCellMenuBtn);
      menuBtn.innerHTML = svg.menu;
      menuBtn.setAttribute('role', 'button');
      menuBtn.setAttribute('tabindex', '0');
      menuBtn.setAttribute('aria-haspopup', 'menu');
      menuBtn.setAttribute('aria-label', `${this._locale.columnMenu}: ${col.text ?? col.index ?? ''}`);
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showHeaderCellMenuList(e, col, cell);
      });
      menuBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          this.showHeaderCellMenuList(e as unknown as MouseEvent, col, cell);
        }
      });
      cell.appendChild(menuBtn);

      cell.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.showHeaderCellMenuList(e as MouseEvent, col, cell);
      });
    }

    // Sort on click
    if (col.sortable !== false) {
      cell.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest(`.${cls.headerCellMenuBtn}`)) return;
        this.onHeaderCellClick(e, col);
      });
      cell.style.cursor = 'pointer';
    }

    // Resize handle. In 'nextColumn' mode a border moves width between this column and
    // the next one, so the last column — or one followed by a fixed-size column — has none.
    const nextCol = this.visibleColumns[this.visibleColumns.indexOf(col) + 1];
    const canResize = col.resizable !== false && this.config.columnResize !== false
      && (resizingMode(this) === 'widget' || (!!nextCol && nextCol.resizable !== false));
    if (canResize) {
      const resizeHandle = div(cls.headerCellResizeHandle);
      resizeHandle.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.onResizeMouseDown(e, col, cell);
      });
      cell.appendChild(resizeHandle);
    }

    return cell;
  },

  createHeaderCheckboxCell(this: Grid): HTMLElement {
    const cell = div(cls.headerCell);
    cell.classList.add(cls.headerCellCheckbox);
    cell.setAttribute('role', 'columnheader');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('aria-label', this._locale.selectAllRows);
    input.addEventListener('change', () => {
      this.selectAll(input.checked);
    });
    this.selectAllCheckbox = input;
    cell.appendChild(input);
    return cell;
  },

  // -------------------------------------------------------------------------
  // Filter bar
  // -------------------------------------------------------------------------

  renderFilterBar(this: Grid): HTMLElement {
    const row = div(cls.filterBarRow);
    row.setAttribute('role', 'row');

    if (this.config.checkboxColumn) {
      const emptyCell = div(cls.filterBarCell);
      emptyCell.setAttribute('role', 'gridcell');
      emptyCell.classList.add(cls.headerCellCheckbox);
      row.appendChild(emptyCell);
    }

    for (const col of this.visibleColumns) {
      const cell = this.createFilterBarCell(col);
      row.appendChild(cell);
    }

    return row;
  },

  createFilterBarCell(this: Grid, col: ColumnDef): HTMLElement {
    const cell = div(cls.filterBarCell);
    cell.dataset['colId'] = col.id;
    cell.setAttribute('role', 'gridcell');
    const colWidth = col.width ?? this.config.defaultColumnWidth ?? 100;
    cell.style.width = `${colWidth}px`;

    if (col.pinned) {
      const colIdx = this.visibleColumns.indexOf(col);
      if (col.pinned === 'left') {
        cell.classList.add(cls.filterBarCellPinnedLeft);
        if (this.visibleColumns[colIdx + 1]?.pinned !== 'left') {
          cell.classList.add(cls.filterBarCellPinnedLeftBoundary);
        }
      } else {
        cell.classList.add(cls.filterBarCellPinnedRight);
        if (this.visibleColumns[colIdx - 1]?.pinned !== 'right') {
          cell.classList.add(cls.filterBarCellPinnedRightBoundary);
        }
      }
    }

    if (col.filterable === false) return cell;

    const filterField = this.createFilterField(col, cell);
    // Label the field's controls with the column name for assistive tech
    const label = col.text ?? col.index ?? '';
    filterField.querySelectorAll('input, select').forEach(c => {
      if (!c.hasAttribute('aria-label')) c.setAttribute('aria-label', label);
    });
    cell.appendChild(filterField);

    return cell;
  },

  updateFilterBarCells(this: Grid): void {
    if (!this.headerEl) return;
    const cells = this.headerEl.querySelectorAll<HTMLElement>(`.${cls.filterBarCell}`);
    for (const cell of cells) {
      const colId = cell.dataset['colId']!;
      const col = this.columnsById[colId];
      if (!col) continue;
      const activeFilter = this.store.filters.find(f => f.column.id === colId);

      const multi = cell.querySelector<HTMLElement>(`.${cls.filterMulti}`);
      if (multi) {
        MULTI_LOOKUP_SYNC.get(multi)?.();
        continue;
      }

      const sel = cell.querySelector<HTMLSelectElement>('select');
      if (sel) {
        sel.value = activeFilter ? String(activeFilter.sign === 'T' || activeFilter.sign === 'F' || activeFilter.sign === 'empty'
          ? activeFilter.sign
          : activeFilter.value ?? '') : '';
        continue;
      }

      const inp = cell.querySelector<HTMLInputElement>('input');
      if (inp && activeFilter) {
        inp.value = String(activeFilter.value ?? '');
      } else if (inp) {
        inp.value = '';
      }
    }
  },

  // -------------------------------------------------------------------------
  // Sort handler
  // -------------------------------------------------------------------------

  onHeaderCellClick(this: Grid, e: MouseEvent, col: ColumnDef): void {
    const multi = e.ctrlKey || e.metaKey;
    const sorter = this.store.sorters.find(s => s.column.id === col.id);

    if (sorter) {
      if (sorter.dir === 'ASC') {
        this.sort(col, 'DESC', multi);
      } else {
        this.clearSort(col, multi);
      }
    } else {
      this.sort(col, 'ASC', multi);
    }
  },

  // -------------------------------------------------------------------------
  // Column resize
  // -------------------------------------------------------------------------

  onResizeMouseDown(this: Grid, e: MouseEvent, col: ColumnDef, headerCell: HTMLElement): void {
    e.preventDefault();
    if (e.button !== 0) return;
    const defaultW = this.config.defaultColumnWidth ?? 100;
    const mode = resizingMode(this);
    const next = mode === 'nextColumn'
      ? this.visibleColumns[this.visibleColumns.indexOf(col) + 1]
      : undefined;
    if (mode === 'nextColumn' && !next) return;

    // Current rendered widths become the declared ones: nothing jumps on release.
    this._materializeColumnWidths();
    for (const c of [col, next]) {
      if (c?.flex) {
        c.flex = undefined;
        c.$baseWidth = c.width ?? defaultW;
      }
    }

    this._resizeStartX = e.clientX;
    this._resizeStartWidth = col.width ?? defaultW;
    this._resizeCol = col;
    this._resizeHeaderCell = headerCell;
    this._resizeNextCol = next;
    this._resizeStartNextWidth = next ? (next.width ?? defaultW) : 0;

    // Guide line across header + body, like DevExtreme's column separator
    if (this.el && this.headerEl && this.bodyEl) {
      const sep = div(cls.resizeSeparator);
      sep.style.top = `${this.headerEl.offsetTop}px`;
      sep.style.height = `${this.bodyEl.offsetTop + this.bodyEl.offsetHeight - this.headerEl.offsetTop}px`;
      this.el.appendChild(sep);
      this._resizeSeparator = sep;
      this._positionResizeSeparator();
    }

    const onMove = (ev: MouseEvent) => this.onResizeMouseMove(ev);
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      // Absorb the synthetic click the browser fires after mouseup so it doesn't trigger a sort
      const absorbClick = (ev: Event) => {
        ev.stopPropagation();
        document.removeEventListener('click', absorbClick, true);
      };
      document.addEventListener('click', absorbClick, true);
      setTimeout(() => document.removeEventListener('click', absorbClick, true), 0);
      this.onResizeMouseUp();
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);

    document.body.classList.add(cls.resizing);
  },

  onResizeMouseMove(this: Grid, e: MouseEvent): void {
    const col = this._resizeCol;
    if (!col || !this.bodyEl) return;
    const diff = e.clientX - this._resizeStartX;
    const next = this._resizeNextCol;

    let newWidth: number;
    if (next) {
      // nextColumn: the pair's total is constant; clamp so neither goes below its minimum
      const pair = this._resizeStartWidth + this._resizeStartNextWidth;
      newWidth = Math.min(
        Math.max(minColumnWidth(col), this._resizeStartWidth + diff),
        pair - minColumnWidth(next),
      );
      next.width = next.$baseWidth = pair - newWidth;
    } else {
      newWidth = Math.max(minColumnWidth(col), this._resizeStartWidth + diff);
    }
    col.width = col.$baseWidth = newWidth;

    this._applyColumnWidthsLive();
    this._positionResizeSeparator();
    this.config.onColumnResize?.({ column: col, width: newWidth });
  },

  onResizeMouseUp(this: Grid): void {
    document.body.classList.remove(cls.resizing);
    this._resizeSeparator?.remove();
    this._resizeSeparator = undefined;

    const changed = [this._resizeCol, this._resizeNextCol].filter((c): c is ColumnDef => !!c);
    const startWidths = [this._resizeStartWidth, this._resizeStartNextWidth];
    this._resizeCol = undefined;
    this._resizeNextCol = undefined;
    this._resizeHeaderCell = undefined;

    // Clean re-render with the final widths (also fixes group rows / aggregation cells)
    this.applyFlexColumns();
    this.scroller.setColumns(this.visibleColumns);
    this.updateFakeScroller();
    this.clearRows();
    this.renderHeader();
    this.renderVisibleRows();

    changed.forEach((c, i) => {
      if ((c.width ?? 0) !== startWidths[i]) {
        this._emit('raccoon:columnResize', { grid: this, columnId: c.id, width: c.width ?? 0 });
      }
    });
  },

  _positionResizeSeparator(this: Grid): void {
    const sep = this._resizeSeparator;
    const col = this._resizeCol;
    if (!sep || !col || !this.el || !this.headerRowEl) return;
    const cell = this.headerRowEl.querySelector<HTMLElement>(`.${cls.headerCell}[data-col-id="${col.id}"]`);
    if (!cell) return;
    const x = cell.getBoundingClientRect().right - this.el.getBoundingClientRect().left;
    sep.style.left = `${Math.round(x) - 1}px`;
  },

  /**
   * Push current column widths to the existing DOM without rebuilding it (used while dragging).
   * Updates header, column-group header, filter bar, row widths and cell width/left.
   */
  _applyColumnWidthsLive(this: Grid): void {
    if (!this.bodyEl) return;
    const defaultW = this.config.defaultColumnWidth ?? 100;
    const lefts = new Map<string, number>();
    let left = this.config.checkboxColumn ? 40 : 0;
    for (const c of this.visibleColumns) {
      lefts.set(c.id, left);
      left += c.width ?? defaultW;
    }
    const totalW = left;

    if (this.headerEl) {
      for (const cell of this.headerEl.querySelectorAll<HTMLElement>(
        `.${cls.headerCell}[data-col-id], .${cls.filterBarCell}[data-col-id]`
      )) {
        const c = this.columnsById[cell.dataset['colId']!];
        if (c) cell.style.width = `${c.width ?? defaultW}px`;
      }
      for (const g of this.headerEl.querySelectorAll<HTMLElement>(`.${cls.headerGroupCell}[data-group-index]`)) {
        const group = this.config.columnGroups?.[Number(g.dataset['groupIndex'])];
        if (!group) continue;
        const w = group.columns.reduce((s, id) => s + (this.columnsById[id]?.width ?? defaultW), 0);
        g.style.width = `${w}px`;
      }
    }

    for (const row of this.bodyEl.querySelectorAll<HTMLElement>('[data-row-index]')) {
      row.style.width = `${totalW}px`;
    }
    for (const cell of this.bodyEl.querySelectorAll<HTMLElement>(`.${cls.cell}[data-col-id]`)) {
      const id = cell.dataset['colId']!;
      const c = this.columnsById[id];
      if (!c) continue;
      cell.style.width = `${c.width ?? defaultW}px`;
      if (!c.pinned) cell.style.left = `${lefts.get(id)}px`;
    }
    // group row aggregation (summary) cells
    for (const cell of this.bodyEl.querySelectorAll<HTMLElement>(`.${cls.cellGroupAg}[data-col-id]`)) {
      const id = cell.dataset['colId']!;
      const c = this.columnsById[id];
      if (!c) continue;
      cell.style.width = `${c.width ?? defaultW}px`;
      cell.style.left = `${this.getColumnLeft(c)}px`;
    }

    this.scroller.setColumns(this.visibleColumns);
    this.updateFakeScroller();
    this._updateStickyColumns();
  },

  // -------------------------------------------------------------------------
  // Filter active indicators (lightweight — does NOT rebuild the filter bar)
  // -------------------------------------------------------------------------

  _updateFilterActiveIndicators(this: Grid): void {
    if (!this.headerEl) return;
    const cells = this.headerEl.querySelectorAll<HTMLElement>(`.${cls.headerCell}`);
    for (const cell of cells) {
      const colId = cell.dataset['colId'];
      if (!colId) continue;
      const hasFilter = this.store.filters.some(f => f.column.id === colId);
      const existing = cell.querySelector(`.${cls.headerCellFilterActive}`);
      if (hasFilter && !existing) {
        const ind = span(cls.headerCellFilterActive);
        ind.innerHTML = svg.filter;
        cell.appendChild(ind);
      } else if (!hasFilter && existing) {
        existing.remove();
      }
    }
  },

  // -------------------------------------------------------------------------
  // Column menu
  // -------------------------------------------------------------------------

  showHeaderCellMenuList(this: Grid, e: MouseEvent, col: ColumnDef, headerCell: HTMLElement): void {
    // Remove any existing menu
    this.closeHeaderCellMenu();

    const menu = div(cls.headerCellMenu);
    menu.setAttribute('role', 'menu');
    this._propagateTheme(menu);
    document.body.appendChild(menu);

    const items: Array<{ text: string; action: () => void; disabled?: boolean }> = [];

    const sorter = this.store.sorters.find(s => s.column.id === col.id);

    const loc = this._locale;

    if (col.sortable !== false) {
      items.push({
        text: loc.sortAsc,
        action: () => { this.sort(col, 'ASC'); this.closeHeaderCellMenu(); },
        disabled: sorter?.dir === 'ASC',
      });
      items.push({
        text: loc.sortDesc,
        action: () => { this.sort(col, 'DESC'); this.closeHeaderCellMenu(); },
        disabled: sorter?.dir === 'DESC',
      });
      if (sorter) {
        items.push({
          text: loc.clearSort,
          action: () => { this.clearSort(col); this.closeHeaderCellMenu(); },
        });
      }
    }

    if (this.config.columnHide !== false && isHideable(col)) {
      items.push({
        text: loc.hideColumn,
        action: () => { this.hideColumn(col.id); this.closeHeaderCellMenu(); },
      });
    }

    if (this.config.rowGroupBar && col.index && isGroupable(col)) {
      const isGrouped = this.store.rowGroups.includes(col.index!);
      items.push({
        text: isGrouped ? loc.removeGroup : loc.groupBy,
        action: () => {
          isGrouped ? this.removeGroupFromBar(col.index!) : this.addGroupToBar(col.index!);
          this.closeHeaderCellMenu();
        },
      });
    }

    // Pin options
    items.push({
      text: loc.pinLeft,
      action: () => { this.pinColumn(col.id, 'left'); this.closeHeaderCellMenu(); },
      disabled: col.pinned === 'left',
    });
    items.push({
      text: loc.pinRight,
      action: () => { this.pinColumn(col.id, 'right'); this.closeHeaderCellMenu(); },
      disabled: col.pinned === 'right',
    });
    if (col.pinned) {
      items.push({
        text: loc.unpin,
        action: () => { this.pinColumn(col.id, false); this.closeHeaderCellMenu(); },
      });
    }

    for (const item of items) {
      const itemEl = div(cls.headerCellMenuItem);
      itemEl.setAttribute('role', 'menuitem');
      itemEl.textContent = item.text;
      if (item.disabled) {
        itemEl.classList.add(cls.headerCellMenuItemDisabled);
        itemEl.setAttribute('aria-disabled', 'true');
      } else {
        itemEl.addEventListener('click', item.action);
      }
      menu.appendChild(itemEl);
    }

    // Hidden columns — always show so they can be restored
    const hiddenCols = this.allColumns.filter(c => c.hidden);
    if (hiddenCols.length) {
      const sep = document.createElement('div');
      sep.classList.add(cls.headerCellMenuSeparator);
      sep.setAttribute('role', 'separator');
      menu.appendChild(sep);

      for (const hiddenCol of hiddenCols) {
        const showEl = div(cls.headerCellMenuItem);
        showEl.classList.add(cls.headerCellMenuItemShow);
        showEl.setAttribute('role', 'menuitem');
        showEl.textContent = loc.showColumn + (hiddenCol.text ?? hiddenCol.id);
        showEl.addEventListener('click', () => {
          this.showColumn(hiddenCol.id);
          this.closeHeaderCellMenu();
        });
        menu.appendChild(showEl);
      }
    }

    // Position menu
    const rect = headerCell.getBoundingClientRect();
    menu.style.position = 'fixed';
    menu.style.top = `${rect.bottom}px`;
    menu.style.left = `${rect.left}px`;
    menu.style.zIndex = '9999';

    this._activeHeaderMenu = menu;

    // Close on outside click
    const closeHandler = (ev: MouseEvent) => {
      if (!menu.contains(ev.target as Node)) {
        this.closeHeaderCellMenu();
        document.removeEventListener('mousedown', closeHandler);
      }
    };
    setTimeout(() => document.addEventListener('mousedown', closeHandler), 0);
  },

  closeHeaderCellMenu(this: Grid): void {
    this._activeHeaderMenu?.remove();
    this._activeHeaderMenu = undefined;
  },
};
