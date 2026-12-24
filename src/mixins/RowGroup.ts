/**
 * Raccoon Tables - RowGroup mixin
 *
 * Grid-level row grouping API: expand, collapse, expandAll, collapseAll,
 * reConfigRowGroups (change which columns are grouped).
 * Delegates to Store for data manipulation, then re-renders.
 */

import { filterGroupable, isGroupable } from '../utils/columnRules.js';
import type { RaccoonGrid } from '../RaccoonGrid.js';
import type { GridItem } from '../types.js';

type Grid = RaccoonGrid<Record<string, unknown>>;

export const RowGroupMixin = {
  expand(this: Grid, group: string): void {
    // server mode: filters were applied by the server, the page holds only matching rows
    if (this.store.isFiltered && !this.store.serverMode) {
      this.store.expandForFiltering(group);
    } else {
      this.store.expand(group);
    }
    this._afterGroupChange();
  },

  collapse(this: Grid, group: string): void {
    if (this.store.isFiltered && !this.store.serverMode) {
      this.store.collapseForFiltering(group);
    } else {
      this.store.collapse(group);
    }
    // server mode: remember the collapse, so the next page does not re-expand it from rowGroupExpanded
    if (this.store.serverMode) this.store.expandedGroups[group] = false;
    this._afterGroupChange();
  },

  expandAll(this: Grid): void {
    this.store.expandAll();
    this._afterGroupChange();
  },

  collapseAll(this: Grid): void {
    const groups = Object.keys(this.store.groupDetails ?? {});
    this.store.collapseAll();
    if (this.store.serverMode) for (const g of groups) this.store.expandedGroups[g] = false;
    this._afterGroupChange();
  },

  _afterGroupChange(this: Grid): void {
    // Server mode: paging is by data rows on the server — only the rows of this page change
    if (this.store.serverMode) {
      this.scroller.totalRows = this.store.displayedData?.length ?? this.store.data.length;
      this.renderVisibleRows();
      return;
    }
    if (this.config.pagination?.enabled) {
      const newTotal = this.store.getDisplayedDataTotal();
      const maxPage = Math.max(1, Math.ceil(newTotal / this._pageSize));
      const page = this._currentPage;
      this._currentPage = Math.min(page, maxPage);
      this._applyPagination(page !== this._currentPage);
      this._renderPagination();
    } else {
      this.scroller.totalRows = this.store.getDisplayedDataTotal();
      this.renderVisibleRows();
    }
  },

  reConfigRowGroups(this: Grid, rowGroups: string[]): void {
    const groups = filterGroupable(rowGroups, this.allColumns, 'reConfigRowGroups');

    // Server mode: row groups are request state — the server returns the grouped page.
    if (this.store.serverMode) {
      this.store.rowGroups = groups;
      this.store.expandedGroups = {};
      this.store.groupsChildren = {};
      this._currentPage = 1;
      this.renderHeader();
      if (this.config.rowGroupBar) this.renderRowGroupBar();
      this._triggerServerRequest();
      this._emit('raccoon:rowGroupChange', { grid: this, rowGroups: [...groups] });
      return;
    }

    this.store.reConfigRowGroups(groups);
    this.renderHeader();

    if (this.config.pagination?.enabled) {
      this._currentPage = 1;
      this._applyPagination();
      this._renderPagination();
    } else {
      this.scroller.totalRows = this.store.getDisplayedDataTotal();
      this.scroller.scrollTo(0);
      this.renderVisibleRows();
    }

    if (this.config.rowGroupBar) {
      this.renderRowGroupBar();
    }
    this._emit('raccoon:rowGroupChange', { grid: this, rowGroups: [...this.store.rowGroups] });
  },

  addGroupToBar(this: Grid, index: string): void {
    if (this.store.rowGroups.includes(index)) return;
    if (!isGroupable(this.allColumns.find(c => c.index === index))) return;
    const newGroups = [...this.store.rowGroups, index];
    this.reConfigRowGroups(newGroups);
  },

  removeGroupFromBar(this: Grid, index: string): void {
    const newGroups = this.store.rowGroups.filter(g => g !== index);
    this.reConfigRowGroups(newGroups);
  },
};
