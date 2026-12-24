/**
 * Raccoon Tables - ListView mixin
 *
 * The `list` display mode: a touch-first list of cards for narrow containers, sharing data, filters,
 * sort, groups, selection and paging with the grid.
 *
 * How it plugs in: entering the list installs the methods in LIST_METHODS as own properties of the
 * instance, shadowing the grid versions on the prototype; leaving deletes them. The other mixins keep
 * calling `renderHeader()`, `renderVisibleRows()`… and know nothing about the mode.
 *
 * Rows have different heights, so they are laid out in normal flow between two spacers (they can never
 * overlap) and only the ones around the viewport are in the DOM. Heights are estimated, then measured;
 * when a measure changes what is above the first visible row, the scroll position is corrected.
 */

import type { RaccoonGrid } from '../RaccoonGrid.js';
import type {
  CellParams, ColumnDef, DisplayMode, DisplayModeSetting, FilterSign, GridItem, LookupConfig,
} from '../types.js';
import { ListMetrics } from '../core/ListMetrics.js';
import { resolveCardSlots, type CardSlots } from '../utils/cardSlots.js';
import { cls } from '../utils/cls.js';
import { div, el, span } from '../utils/dom.js';
import { svg } from '../utils/svg.js';
import type { FilterChange } from './Filter.js';
import type { LookupEntry } from './ListToolbar.js';

/** The grid as the two list mixins see it, with the methods only they use. */
export interface ListGrid extends RaccoonGrid<Record<string, unknown>> {
  // ListView
  _wantedDisplayMode(): DisplayMode;
  _enterList(): void;
  _leaveList(): void;
  _installList(): void;
  _uninstallList(): void;
  _gridAnchor(): Anchor | null;
  _scrollGridTo(anchor: Anchor): void;
  _listCover(): number;
  _listViewport(): { top: number; height: number };
  _readListAnchor(): Anchor | null;
  _scrollListTo(anchor: Anchor): void;
  _moveListTo(anchor: Anchor): void;
  _listItemAt(index: number): GridItem | undefined;
  _listQuery(): string;
  _browserKeepsPage(): boolean;
  _renderListWindow(force: boolean): void;
  _syncListRows(start: number, end: number): void;
  _measureListRows(): void;
  _syncListRow(row: HTMLElement, item: GridItem): void;
  _createListRow(className: string, item: GridItem, index: number, onCheck: (checked: boolean) => void): HTMLElement;
  _createListItem(item: GridItem, index: number): HTMLElement;
  _createListGroup(item: GridItem, index: number): HTMLElement;
  _fillCard(content: HTMLElement, item: GridItem, index: number): void;
  _createListCell(className: string, item: GridItem, col: ColumnDef, index: number): HTMLElement;
  _createListMeta(item: GridItem, col: ColumnDef, index: number): HTMLElement;
  // ListToolbar
  _moveSearchBar(move: () => void): void;
  _updateListSubbar(): void;
  _filterText(col: ColumnDef, value: unknown, sign: FilterSign): string;
  _listLookup(lookup: LookupConfig, retry?: boolean): LookupEntry;
  _hasListField(col: ColumnDef): boolean;
  _filterableListColumns(): ColumnDef[];
  _sortableListColumns(): ColumnDef[];
  _groupableListColumns(): ColumnDef[];
  _openFilterSheet(invoker: HTMLElement): void;
  _openSortSheet(invoker: HTMLElement): void;
  _openGroupSheet(invoker: HTMLElement): void;
  _createSheetFilter(col: ColumnDef): { row: HTMLElement; read: () => FilterChange['filter'] };
  _createSheetLookup(col: ColumnDef, current: unknown): { el: HTMLElement; read: () => FilterChange['filter'] };
  _createSheetOperator(
    col: ColumnDef,
    active: { value: unknown; sign: FilterSign } | undefined,
  ): { els: HTMLElement[]; read: () => FilterChange['filter'] };
}
type Grid = ListGrid;

const DEFAULT_BREAKPOINT = 640;
/** Extra width needed to go back to the grid: a page scrollbar appearing must not flip the mode. */
const HYSTERESIS = 24;
const ESTIMATED_HEIGHT = 96;
/** Browsers round scroll offsets: a row with 1px or less in view is already gone. */
const ROUNDING = 1;

/** Clicks starting in one of these never count as a click on the card. */
const INTERACTIVE = [
  'a', 'button', 'input:not([data-rt-bool])', 'select', 'textarea', 'label', 'summary', 'audio', 'video',
  '[contenteditable]:not([contenteditable="false"])', '[tabindex]',
  ...['button', 'link', 'checkbox', 'radio', 'switch', 'menuitem', 'tab', 'option', 'combobox', 'slider', 'textbox']
    .map(role => `[role="${role}"]`),
].join(',');

/** First visible row: index and scrolled-out fraction of its height. */
interface Anchor {
  index: number;
  fraction: number;
}

/** Everything the list owns; dropped when leaving it. */
export interface ListState {
  metrics: ListMetrics;
  /** Measured heights. */
  heights: WeakMap<GridItem, number>;
  /** Rows with "Show more" open. */
  expanded: WeakSet<GridItem>;
  /** Item drawn by each row element. */
  items: WeakMap<HTMLElement, GridItem>;
  /** Heights were dropped: the scroll position must be restored from the anchor. */
  stale: boolean;
  /** Server mode: page, filters, sort… of the rows shown. Another query starts from the top. */
  query: string | null;
  width: number;
  anchor: Anchor | null;
  slots: CardSlots;
  /** Rows in the DOM; end < start when there are none. */
  start: number;
  end: number;
  topSpacer: HTMLElement;
  bottomSpacer: HTMLElement;
  rowObserver: ResizeObserver;
  frame: number;
  // toolbar (see ListToolbar)
  bar: HTMLElement | null;
  buttons: HTMLElement | null;
  subbar: HTMLElement;
  pager: { prev: HTMLButtonElement; next: HTMLButtonElement; label: HTMLElement; size: HTMLSelectElement | null } | null;
}

/** Grid method → its list version ('' = does nothing in list mode). */
const LIST_METHODS = {
  renderHeader: '_updateListBar',
  renderRowGroupBar: '_updateListBar',
  updateFilterBarCells: '_updateListBar',
  _updateFilterActiveIndicators: '_updateListBar',
  _renderPagination: '_renderListPager',
  renderVisibleRows: '_renderList',
  renderVisibleRowsAfterSort: '_renderList',
  clearRows: '_clearListRows',
  initScrollListeners: '_initListScroll',
  applyFlexColumns: '_keepColumnWidths',
  setById: '_setListById',
  updateCellPositions: '',
  updateFakeScroller: '',
  _updateStickyColumns: '',
  _syncHeaderScroll: '',
  _applyColumnWidthsLive: '',
  _onBodyKeyDown: '',
  setActiveCell: '',
} as const;

const noop = () => {};

export const ListViewMixin = {
  // -------------------------------------------------------------------------
  // Mode
  // -------------------------------------------------------------------------

  getDisplayMode(this: Grid): DisplayMode {
    return this._list ? 'list' : 'grid';
  },

  setDisplayMode(this: Grid, mode: DisplayModeSetting): void {
    this._displaySetting = mode;
    if (this.el) this._keepPageBelow(() => this._syncDisplayMode());
  },

  /** Called by render() before anything is drawn: pick the first mode without an event. */
  _initDisplayMode(this: Grid): void {
    const { responsive } = this.config;
    if (responsive) this.el!.classList.add(cls.responsive);
    this._displaySetting ??= responsive ? responsive.mode ?? 'auto' : 'grid';
    if (this._wantedDisplayMode() === 'list') this._installList();
  },

  /** Switch mode if the setting or the container width asks for it. */
  _syncDisplayMode(this: Grid): void {
    if (!this.el || !this.bodyEl) return;
    const mode = this._wantedDisplayMode();
    if (mode === this.getDisplayMode()) return;
    if (mode === 'list') this._enterList();
    else this._leaveList();
    this._emit('raccoon:displayModeChange', { grid: this, mode });
  },

  _wantedDisplayMode(this: Grid): DisplayMode {
    if (this._displaySetting !== 'auto') return this._displaySetting ?? 'grid';
    const container = this.el!.parentElement;
    if (!container) return this.getDisplayMode(); // taken out of the page: keep the mode
    this.scroller.observeContainer(container);
    const style = getComputedStyle(container);
    const width = container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    if (!(width > 0)) return this.getDisplayMode(); // hidden container (inactive tab): keep the mode
    const breakpoint = this.config.responsive?.breakpoint ?? DEFAULT_BREAKPOINT;
    return width < breakpoint + (this._list ? HYSTERESIS : 0) ? 'list' : 'grid';
  },

  _enterList(this: Grid): void {
    const anchor = this._gridAnchor();
    this._closePopups();
    this.clearRows();
    this._installList();
    this.initScrollListeners();
    this.renderHeader();
    if (this.config.pagination?.enabled) this._renderPagination();
    this.renderVisibleRows();
    if (anchor) this._scrollListTo(anchor);
  },

  _leaveList(this: Grid): void {
    const anchor = this._list!.anchor;
    this._uninstallList();
    this.scroller.viewHeight = this._pageScrollMode ? window.innerHeight : this.bodyEl!.clientHeight;
    this.scroller.viewWidth = this.bodyEl!.clientWidth;
    this.applyFlexColumns();
    this.initScrollListeners();
    this.renderHeader();
    this._updateSelectAllCheckbox();
    if (this.config.rowGroupBar) this.renderRowGroupBar();
    if (this.config.pagination?.enabled) this._renderPagination();
    this.updateFakeScroller(); // full height first, or the scroll below would be clamped
    if (anchor) this._scrollGridTo(anchor);
    else this.scroller.scrollTop = 0;
    this.renderVisibleRows();
  },

  /** DOM and method changes of the list; draws nothing. */
  _installList(this: Grid): void {
    const root = this.el!;
    const body = this.bodyEl!;
    const spacer = () => {
      const s = div(cls.listSpacer);
      s.setAttribute('aria-hidden', 'true');
      return s;
    };
    const state: ListState = {
      metrics: new ListMetrics(ESTIMATED_HEIGHT),
      heights: new WeakMap(), expanded: new WeakSet(), items: new WeakMap(), stale: false, query: null,
      width: 0, anchor: null, slots: resolveCardSlots([]), start: 0, end: -1,
      topSpacer: spacer(), bottomSpacer: spacer(),
      // cards change height on their own too: "Show more", images, fonts, content edited by the host
      rowObserver: new ResizeObserver(() => {
        if (state.frame) return;
        state.frame = requestAnimationFrame(() => {
          state.frame = 0;
          if (this._list === state) this._renderListWindow(true);
        });
      }),
      frame: 0, bar: null, buttons: null, subbar: div(cls.listSubbar), pager: null,
    };
    this._list = state;

    for (const [name, listName] of Object.entries(LIST_METHODS)) {
      const own = this as unknown as Record<string, unknown>;
      own[name] = listName ? own[listName] : noop;
    }
    const scroller = this.scroller;
    scroller.getRowTop = i => state.metrics.top(i);
    scroller.scrollTo = (i) => this._moveListTo({ index: i, fraction: 0 });

    root.classList.add(cls.list);
    root.style.width = '';
    for (const attr of ['role', 'aria-label', 'aria-multiselectable']) root.removeAttribute(attr);
    body.setAttribute('role', 'list');
    if (this.config.ariaLabel) body.setAttribute('aria-label', this.config.ariaLabel);
    body.style.height = '';
    this.headerEl!.innerHTML = '';
    this.headerRowEl = this.filterBarRowEl = null;
    this.headerEl!.before(state.subbar);
    body.append(state.topSpacer, state.bottomSpacer);
    this.searchBarEl?.querySelector('input')?.setAttribute('enterkeyhint', 'search');
  },

  _uninstallList(this: Grid): void {
    const state = this._list!;
    const root = this.el!;
    const body = this.bodyEl!;
    this._closeSheet?.();
    this._closePopups();
    this.clearRows();
    this._disposeList();

    root.classList.remove(cls.list);
    if (this.config.width) root.style.width = `${this.config.width}px`;
    root.setAttribute('role', 'grid');
    if (this.config.ariaLabel) root.setAttribute('aria-label', this.config.ariaLabel);
    if (this.config.checkboxColumn) root.setAttribute('aria-multiselectable', 'true');
    body.setAttribute('role', 'rowgroup');
    body.removeAttribute('aria-label');
    if (this.searchBarEl) {
      this.searchBarEl.querySelector('input')?.removeAttribute('enterkeyhint');
      this._moveSearchBar(() => root.prepend(this.searchBarEl!));
    }
    state.bar?.remove();
    state.subbar.remove();
    state.topSpacer.remove();
    state.bottomSpacer.remove();
  },

  /** Stop the list's observers and give the grid its own methods back (also from destroy()). */
  _disposeList(this: Grid): void {
    if (!this._list) return;
    this._list.rowObserver.disconnect();
    if (this._list.frame) cancelAnimationFrame(this._list.frame);
    this._list = null;
    for (const name of Object.keys(LIST_METHODS)) delete (this as unknown as Record<string, unknown>)[name];
    delete (this.scroller as Partial<typeof this.scroller>).getRowTop;
    delete (this.scroller as Partial<typeof this.scroller>).scrollTo;
  },

  /** The grid keeps its column widths while the list is shown. */
  _keepColumnWidths(): boolean {
    return false;
  },

  // -------------------------------------------------------------------------
  // Scroll position
  // -------------------------------------------------------------------------

  /** First visible row of the grid, or null when the grid is not scrolled. */
  _gridAnchor(this: Grid): Anchor | null {
    const body = this.bodyEl!;
    const top = this._pageScrollMode
      ? this.headerEl!.offsetHeight - body.getBoundingClientRect().top
      : body.scrollTop;
    if (top <= 0 || !this.scroller.totalRows) return null;
    const { rowHeight, totalRows } = this.scroller;
    const index = Math.min(totalRows - 1, Math.floor((top + ROUNDING) / rowHeight));
    return { index, fraction: Math.max(0, Math.min(1, top / rowHeight - index)) };
  },

  _scrollGridTo(this: Grid, { index, fraction }: Anchor): void {
    const y = (index + fraction) * this.scroller.rowHeight;
    if (this._pageScrollMode) {
      const delta = this.bodyEl!.getBoundingClientRect().top + y - this.headerEl!.offsetHeight;
      window.scrollBy({ top: delta, behavior: 'instant' });
      this.scroller.scrollTop = Math.max(0, -this.bodyEl!.getBoundingClientRect().top);
    } else {
      this.bodyEl!.scrollTop = y;
      this.scroller.scrollTop = this.bodyEl!.scrollTop;
    }
  },

  /** Height at the top of the viewport covered by the sticky bar (page scroll only). */
  _listCover(this: Grid): number {
    const bar = this._list!.bar;
    if (!this._pageScrollMode || !bar || bar.hidden) return 0;
    return bar.offsetHeight + (parseFloat(getComputedStyle(bar).top) || 0);
  },

  /** Visible slice of the list, in list coordinates. */
  _listViewport(this: Grid): { top: number; height: number } {
    const body = this.bodyEl!;
    if (!this._pageScrollMode) return { top: body.scrollTop, height: body.clientHeight };
    const cover = this._listCover();
    const bodyTop = body.getBoundingClientRect().top;
    return { top: Math.max(0, cover - bodyTop), height: Math.max(0, window.innerHeight - Math.max(cover, bodyTop)) };
  },

  /** First visible row, or null at the top of the list. */
  _readListAnchor(this: Grid): Anchor | null {
    const { metrics } = this._list!;
    const { top } = this._listViewport();
    if (top <= 0 || !metrics.count) return null;
    const index = metrics.indexAt(top + ROUNDING);
    const fraction = (top - metrics.top(index)) / (metrics.height(index) || 1);
    // more than 1 when reading below the list: the distance is kept, not cut to the last card
    return { index, fraction: Math.max(0, fraction) };
  },

  /** Scroll to a row and draw there. The second pass uses the measured height of that row. */
  _scrollListTo(this: Grid, anchor: Anchor): void {
    for (let pass = 0; pass < 2; pass++) {
      this._moveListTo(anchor);
      this._renderListWindow(true);
    }
  },

  /** Scroll only: rows are drawn by the scroll event, or by the render call that follows. */
  _moveListTo(this: Grid, { index, fraction }: Anchor): void {
    const { metrics } = this._list!;
    const body = this.bodyEl!;
    const y = metrics.top(index) + fraction * metrics.height(index);
    if (this._pageScrollMode) {
      const delta = body.getBoundingClientRect().top - this._listCover() + y;
      // Already at the top with the bar still in view: do not push it out
      if (Math.abs(delta) > 0.5 && (delta < 0 || y > 0)) window.scrollBy({ top: delta, behavior: 'instant' });
    } else if (Math.abs(body.scrollTop - y) > 0.5) {
      body.scrollTop = y;
    }
    this._list!.anchor = index || fraction ? { index, fraction } : null;
  },

  _initListScroll(this: Grid): void {
    this._removeScrollListeners();
    const onScroll = () => this._renderListWindow(false);
    if (this._pageScrollMode) {
      window.addEventListener('scroll', onScroll, { passive: true });
      this._windowScrollHandler = onScroll;
    } else {
      this._scrollAbort = new AbortController();
      this.bodyEl!.addEventListener('scroll', onScroll, { passive: true, signal: this._scrollAbort.signal });
    }
  },

  // -------------------------------------------------------------------------
  // Rows
  // -------------------------------------------------------------------------

  /** Row at a position of the list (the current page only, with client paging of groups). */
  _listItemAt(this: Grid, index: number): GridItem | undefined {
    return this.store.getItemByRowIndex(index + this._groupPageOffset);
  },

  /** List version of renderVisibleRows(): rows, sizes or columns may have changed. */
  _renderList(this: Grid): void {
    const state = this._list;
    const body = this.bodyEl;
    if (!state || !body) return;

    const width = body.clientWidth;
    if (!width) return; // hidden: drawn when it gets a size
    const resized = state.width !== 0 && state.width !== width;
    // Read with the old offsets, before they change. When rows were cleared or have wrapped
    // differently the scroll offset says nothing: use the row remembered from the last scroll.
    if (!resized && !state.stale) state.anchor = this._readListAnchor();
    if (resized) {
      state.heights = new WeakMap();
      state.metrics = new ListMetrics(state.metrics.estimate);
    }
    state.width = width;
    state.slots = resolveCardSlots(this.visibleColumns);

    state.metrics.reset(this.scroller.totalRows, i => {
      const item = this._listItemAt(i);
      return item && state.heights.get(item);
    });
    const query = this._listQuery();
    if (state.query !== null && state.query !== query) this._moveListTo({ index: 0, fraction: 0 });
    state.query = query;

    this._updateEmptyState();
    const { anchor } = state;
    if (anchor && state.metrics.count) {
      this._scrollListTo({ ...anchor, index: Math.min(anchor.index, state.metrics.count - 1) });
    } else {
      this._renderListWindow(true);
    }
    state.stale = false;
  },

  /** What the server was asked for; on the client the grid itself scrolls up when needed. */
  _listQuery(this: Grid): string {
    if (!this.store.serverMode) return '';
    const { sort, filters, rowGroups } = this.getLayout();
    return JSON.stringify([this._currentPage, this._pageSize, this._globalSearch, sort, filters, rowGroups]);
  },

  /**
   * Reading below the grid: browsers with scroll anchoring already keep that text still,
   * a second correction would move it.
   */
  _browserKeepsPage(this: Grid): boolean {
    if (!this._pageScrollMode || this.el!.getBoundingClientRect().bottom > 0) return false;
    return CSS.supports('overflow-anchor', 'auto')
      && [document.documentElement, document.body].every(e => getComputedStyle(e).getPropertyValue('overflow-anchor') !== 'none');
  },

  /** Draw the cards around the viewport. Without `force`, only when the drawn ones run short. */
  _renderListWindow(this: Grid, force: boolean): void {
    const state = this._list;
    // hidden container: every card would be measured as 0 px high
    if (!state?.width || !this.bodyEl?.clientWidth) return;
    const { metrics } = state;
    const last = metrics.count - 1;
    const buffer = this.scroller.bufferRows;

    // Measuring can reveal that more rows are needed; it settles in one or two passes
    for (let pass = 0; pass < 5; pass++) {
      const { top, height } = this._listViewport();
      const first = metrics.indexAt(top);
      const lastVisible = metrics.indexAt(top + height);
      const offset = top - metrics.top(first);
      state.anchor = this._readListAnchor();

      const margin = pass || force ? 0 : Math.floor(buffer / 2);
      const enough = state.start <= Math.max(0, first - margin) && state.end >= Math.min(last, lastVisible + margin);
      if (enough && (pass || !force)) return;

      this._syncListRows(Math.max(0, first - buffer), Math.min(last, lastVisible + buffer));
      this._measureListRows();
      state.topSpacer.style.height = `${metrics.top(state.start)}px`;
      state.bottomSpacer.style.height = `${metrics.total - metrics.top(state.end + 1)}px`;

      const shift = metrics.top(first) + offset - top;
      if (top > 0 && Math.abs(shift) > 0.5 && !this._browserKeepsPage()) {
        if (this._pageScrollMode) window.scrollBy({ top: shift, behavior: 'instant' });
        else this.bodyEl.scrollTop = top + shift;
      }
    }
  },

  /** Make the DOM hold exactly the rows start…end, reusing the ones that still match. */
  _syncListRows(this: Grid, start: number, end: number): void {
    const state = this._list!;
    const existing = new Map<number, HTMLElement>();
    for (const row of this.bodyEl!.querySelectorAll<HTMLElement>('[data-row-index]')) {
      const i = Number(row.dataset['rowIndex']);
      if (i >= start && i <= end && state.items.get(row) === this._listItemAt(i)) {
        existing.set(i, row);
      } else {
        state.rowObserver.unobserve(row);
        row.remove();
      }
    }

    let prev = state.topSpacer;
    for (let i = start; i <= end; i++) {
      const item = this._listItemAt(i);
      if (!item) continue;
      let row = existing.get(i);
      if (row) {
        this._syncListRow(row, item);
      } else {
        row = item.$isGroupRow ? this._createListGroup(item, i) : this._createListItem(item, i);
        state.items.set(row, item);
        prev.after(row);
        state.rowObserver.observe(row);
      }
      prev = row;
    }
    state.start = start;
    state.end = end;
  },

  _measureListRows(this: Grid): void {
    const { metrics, heights, items } = this._list!;
    for (const row of this.bodyEl!.querySelectorAll<HTMLElement>('[data-row-index]')) {
      const h = row.getBoundingClientRect().height;
      metrics.set(Number(row.dataset['rowIndex']), h);
      heights.set(items.get(row)!, h);
    }
  },

  _clearListRows(this: Grid): void {
    const state = this._list!;
    for (const row of this.bodyEl?.querySelectorAll<HTMLElement>('[data-row-index]') ?? []) {
      state.rowObserver.unobserve(row);
      row.remove();
    }
    state.start = 0;
    state.end = -1;
    // rows are cleared when columns or data change: old heights say nothing about the new cards
    state.heights = new WeakMap();
    state.stale = true;
  },

  /** With `renderItem` there are no cells to update: draw that card again. */
  _setListById(this: Grid, id: string, index: string, value: unknown): void {
    (Object.getPrototypeOf(this) as Grid).setById.call(this, id, index, value);
    if (!this.config.responsive?.renderItem) return;
    const row = this.bodyEl?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    if (!row) return;
    this._list!.items.delete(row);
    this._renderListWindow(true);
  },

  /** Selection and expand state may change without a new row. */
  _syncListRow(this: Grid, row: HTMLElement, item: GridItem): void {
    row.classList.toggle(cls.rowSelected, item.$selected === true);
    const box = row.querySelector<HTMLInputElement>(`:scope > .${cls.listCheck} input`);
    if (box) {
      box.checked = item.$selected === true || item.selectedStatus === 'full';
      box.indeterminate = item.selectedStatus === 'partly';
    }
    row.querySelector(`.${cls.listGroupToggle}`)?.setAttribute('aria-expanded', String(!!item.expanded));
  },

  /** Row root shared by cards and group headers, with its checkbox. */
  _createListRow(this: Grid, className: string, item: GridItem, index: number, onCheck: (checked: boolean) => void): HTMLElement {
    const row = div(className);
    row.dataset['rowIndex'] = String(index);
    row.dataset['id'] = item.id;
    row.setAttribute('role', 'listitem');
    if (this.config.checkboxColumn) {
      const label = el('label', cls.listCheck);
      const box = el('input');
      box.type = 'checkbox';
      box.setAttribute('aria-label', this._locale.selectRow);
      box.addEventListener('change', () => onCheck(box.checked));
      label.appendChild(box);
      row.appendChild(label);
    }
    this._syncListRow(row, item);
    return row;
  },

  _createListItem(this: Grid, item: GridItem, index: number): HTMLElement {
    const { responsive } = this.config;
    const row = this._createListRow(cls.listItem, item, index, checked => this.selectRow(item, checked));

    const rowCls = this.config.rowCls?.(item);
    if (rowCls) row.classList.add(...rowCls.split(' ').filter(Boolean));
    const rowStyle = this.config.rowStyle?.(item);
    if (rowStyle) Object.assign(row.style, rowStyle);

    const content = div(responsive?.renderItem ? [cls.listContent, cls.listCustom] : cls.listContent);
    if (responsive?.renderItem) {
      const custom = responsive.renderItem(item, this as unknown as Grid);
      if (typeof custom === 'string') content.innerHTML = custom; // raw HTML, like column.render
      else content.appendChild(custom);
    } else {
      this._fillCard(content, item, index);
    }
    row.appendChild(content);

    const { actions } = this._list!.slots;
    if (!responsive?.renderItem && actions.length) {
      const box = div(cls.listActions);
      for (const col of actions) box.appendChild(this._createListCell(cls.listAction, item, col, index));
      row.appendChild(box);
    }

    const onClick = responsive?.onItemClick ?? this.config.onRowClick;
    if (onClick) {
      row.classList.add(cls.listItemClickable);
      row.tabIndex = 0;
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target === row) row.click();
      });
    }
    const handle = (e: MouseEvent, callback: typeof onClick) => {
      if (!callback || e.defaultPrevented) return;
      const control = (e.target as Element).closest(INTERACTIVE);
      if (control && control !== row && row.contains(control)) return;
      callback({ event: e, item, rowIndex: index, grid: this as unknown as Grid });
    };
    row.addEventListener('click', e => handle(e, onClick));
    row.addEventListener('dblclick', e => handle(e, this.config.onRowDblClick));
    return row;
  },

  _fillCard(this: Grid, content: HTMLElement, item: GridItem, index: number): void {
    const { slots, expanded } = this._list!;

    const head = div(cls.listHead);
    if (slots.title) head.appendChild(this._createListCell(cls.listTitle, item, slots.title, index));
    for (const col of slots.badges) {
      const badge = this._createListCell(cls.listBadge, item, col, index);
      if (!col.render) badge.classList.add(cls.listBadgePlain);
      head.appendChild(badge);
    }
    content.appendChild(head);
    for (const col of slots.subtitles) content.appendChild(this._createListCell(cls.listSubtitle, item, col, index));

    if (!slots.metas.length) return;
    const metas = div(cls.listMetas);
    for (const col of slots.metas) metas.appendChild(this._createListMeta(item, col, index));
    content.appendChild(metas);
    if (!slots.more.length) return;

    const more = el('button', cls.listMore);
    more.type = 'button';
    const extra: HTMLElement[] = [];
    const update = () => {
      const open = expanded.has(item);
      more.textContent = open ? this._locale.listShowLess : this._locale.listShowMore;
      more.setAttribute('aria-expanded', String(open));
      for (const node of extra.splice(0)) node.remove();
      if (open) extra.push(...slots.more.map(col => this._createListMeta(item, col, index)));
      metas.append(...extra);
    };
    more.addEventListener('click', () => {
      if (!expanded.delete(item)) expanded.add(item);
      update();
    });
    update();
    content.appendChild(more);
  },

  _createListCell(this: Grid, className: string, item: GridItem, col: ColumnDef, index: number): HTMLElement {
    const cell = div(className);
    this.fillCell(cell, item, col, index);
    if (col.cellOverflow) cell.classList.add(cls.cellOverflow);
    return cell;
  },

  _createListMeta(this: Grid, item: GridItem, col: ColumnDef, index: number): HTMLElement {
    const meta = div(cls.listMeta);
    if (col.responsive?.label !== false) {
      const label = span(cls.listMetaLabel);
      label.textContent = col.text ?? col.index ?? '';
      meta.appendChild(label);
    }
    meta.appendChild(this._createListCell(cls.listMetaValue, item, col, index));
    return meta;
  },

  _createListGroup(this: Grid, item: GridItem, index: number): HTMLElement {
    const row = this._createListRow(cls.listGroup, item, index, checked => this.onGroupRowCheckboxChange(item, checked));
    row.dataset['group'] = item.$rowGroupValue!;
    row.style.paddingInlineStart = `${(item.$groupLevel ?? 0) * 16}px`;

    const toggle = el('button', cls.listGroupToggle);
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', String(!!item.expanded));
    const icon = span(cls.listGroupIcon);
    icon.innerHTML = svg.chevronRight;
    icon.setAttribute('aria-hidden', 'true');
    const label = span(cls.listGroupLabel);
    label.textContent = item.$rowDisplayGroupValue ?? item.$rowGroupValue ?? '';
    const count = span(cls.listGroupCount);
    count.textContent = String(item.amount ?? item.childrenAmount ?? 0);
    toggle.append(icon, label, count);
    toggle.addEventListener('click', () => this.onRowGroupExpanderClick(item));
    row.appendChild(toggle);

    const aggregations = div(cls.listGroupAgs);
    for (const col of this.visibleColumns) {
      const value = item.$agValues?.[col.index!];
      if (!col.summaryRenderer || value === undefined) continue;
      const params: CellParams = {
        value, item, column: col, rowIndex: index, grid: this as unknown as Grid,
        currency: col.currency, minDecimal: col.minDecimal, maxDecimal: col.maxDecimal,
      };
      const ag = div(cls.listGroupAg);
      const name = span(cls.listMetaLabel);
      name.textContent = col.text ?? col.index ?? '';
      const result = span();
      result.innerHTML = col.summaryRenderer(params);
      ag.append(name, result);
      aggregations.appendChild(ag);
    }
    if (aggregations.childElementCount) row.appendChild(aggregations);
    return row;
  },
};
