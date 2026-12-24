/**
 * Raccoon Tables - ListToolbar mixin
 *
 * Controls of the `list` display mode (see ListView): the sticky bar with search and the
 * Filters / Sort / Group buttons, the active-filter chips, the "select all" row, the panels and
 * the compact pager. Everything ends in the same grid API the header uses.
 */

import type { ColumnDef, FilterSign, LookupConfig, LookupOption, SortDir } from '../types.js';
import { isGroupable } from '../utils/columnRules.js';
import { cls } from '../utils/cls.js';
import { dateText, formatDisplay } from '../utils/datepicker.js';
import { div, el, span } from '../utils/dom.js';
import { SIGN_TO_TEXT, decimalText, signLabel } from '../utils/misc.js';
import { openSheet } from '../utils/sheet.js';
import { svg } from '../utils/svg.js';
import { loadLookupOptions, type FilterChange } from './Filter.js';
import type { ListGrid } from './ListView.js';

type Grid = ListGrid;
type FilterValue = FilterChange['filter'];

/** Options of a lookup column, kept until refresh() so that mode changes do not load them again. */
export interface LookupEntry {
  options: LookupOption[] | null;
  failed: boolean;
  ready: Promise<LookupOption[]>;
}

const VALUELESS: ReadonlySet<FilterSign> = new Set(['empty', '!empty', '+', '-', 'T', 'F']);

let seed = 0;

const columnName = (col: ColumnDef): string => col.text ?? col.index ?? '';

/** Icon without the whitespace of the source, so an element's text stays exactly its label. */
const icon = (markup: string): HTMLElement => {
  const s = span(cls.listIcon);
  s.innerHTML = markup.replace(/>\s+</g, '><');
  s.setAttribute('aria-hidden', 'true');
  return s;
};

const option = (value: string, text: string): HTMLOptionElement => {
  const o = el('option');
  o.value = value;
  o.textContent = text;
  return o;
};

/** Checkbox or radio with its text, as one large target. */
const choice = (type: 'checkbox' | 'radio', value: string, text: string, checked: boolean, name = ''): { row: HTMLElement; box: HTMLInputElement } => {
  const row = el('label', cls.sheetOption);
  const box = el('input');
  box.type = type;
  box.name = name;
  box.value = value;
  box.checked = checked;
  const label = span();
  label.textContent = text;
  row.append(box, label);
  return { row, box };
};

export const ListToolbarMixin = {
  // -------------------------------------------------------------------------
  // Bar
  // -------------------------------------------------------------------------

  /** Create the bar on first use, then update it in place: panels give the focus back to its buttons. */
  _updateListBar(this: Grid): void {
    const state = this._list;
    if (!state || !this.el) return;
    const loc = this._locale;
    const { filters, sorters, rowGroups } = this.store;

    const actions = [
      { id: 'filter', label: loc.listFilters, icon: svg.filter, count: filters.length,
        show: !!this.config.filterBar && this._filterableListColumns().length > 0, open: this._openFilterSheet },
      { id: 'sort', label: loc.listSort, icon: svg.sort, count: sorters.length,
        show: this._sortableListColumns().length > 0, open: this._openSortSheet },
      { id: 'group', label: loc.listGroup, icon: svg.group, count: rowGroups.length,
        show: (!!this.config.rowGroupBar || !!this.config.rowGroups?.length) && this._groupableListColumns().length > 0,
        open: this._openGroupSheet },
    ].filter(a => a.show);

    if (!state.bar) {
      state.bar = div(cls.listBar);
      state.buttons = div(cls.listBarButtons);
      state.bar.appendChild(state.buttons);
      if (this.searchBarEl) this._moveSearchBar(() => state.bar!.prepend(this.searchBarEl!));
      state.subbar.before(state.bar);
    }
    state.bar.hidden = !actions.length && !this.searchBarEl;
    state.buttons!.hidden = !actions.length;

    const buttons = state.buttons!;
    for (const old of buttons.querySelectorAll<HTMLElement>('button')) {
      if (!actions.some(a => a.id === old.dataset['action'])) old.remove();
    }
    actions.forEach((action, i) => {
      let btn = buttons.querySelector<HTMLButtonElement>(`[data-action="${action.id}"]`);
      if (!btn) {
        btn = el('button', cls.listBarBtn);
        btn.type = 'button';
        btn.dataset['action'] = action.id;
        btn.setAttribute('aria-haspopup', 'dialog');
        const label = span(cls.listBarLabel);
        label.textContent = action.label;
        btn.append(icon(action.icon), label);
        btn.addEventListener('click', () => action.open.call(this, btn!));
        buttons.insertBefore(btn, buttons.children[i] ?? null);
      }
      btn.querySelector(`.${cls.listBarCount}`)?.remove();
      if (action.count) {
        const count = span(cls.listBarCount);
        count.textContent = String(action.count);
        btn.appendChild(count);
      }
      btn.setAttribute('aria-label', action.count ? `${action.label} (${action.count})` : action.label);
    });

    this._updateListSubbar();
  },

  /** Move the search field without losing the focus of someone typing in it. */
  _moveSearchBar(this: Grid, move: () => void): void {
    const active = document.activeElement;
    move();
    if (active instanceof HTMLElement && this.searchBarEl?.contains(active)) active.focus({ preventScroll: true });
  },

  /** "Select all" and the active-filter chips. */
  _updateListSubbar(this: Grid): void {
    const { subbar } = this._list!;
    if (this.config.checkboxColumn && !subbar.querySelector(`.${cls.listSelectAll}`)) {
      const { row, box } = choice('checkbox', '', this._locale.selectAllRows, false);
      row.className = cls.listSelectAll;
      box.addEventListener('change', () => this.selectAll(box.checked));
      this.selectAllCheckbox = box;
      subbar.prepend(row);
    }
    this._updateSelectAllCheckbox();

    subbar.querySelector(`.${cls.listChips}`)?.remove();
    if (this.store.filters.length) {
      const chips = div(cls.listChips);
      this.store.filters.forEach((f, i) => {
        const chip = el('button', cls.listChip);
        chip.type = 'button';
        const text = span(cls.listChipText);
        text.textContent = this._filterText(f.column, f.value, f.sign);
        chip.append(text, icon(svg.remove));
        chip.setAttribute('aria-label', `${this._locale.listRemoveFilter}: ${text.textContent}`);
        chip.addEventListener('click', () => {
          this._removeFilters(x => x === f);
          const left = subbar.querySelectorAll<HTMLElement>(`.${cls.listChip}`);
          (left[Math.min(i, left.length - 1)] ?? this._list?.buttons?.querySelector('button'))?.focus();
        });
        chips.appendChild(chip);
      });
      subbar.appendChild(chips);
    }
    subbar.hidden = !subbar.childElementCount;
  },

  /** Text of an active filter: "Column: chosen names" or "Column operator value". */
  _filterText(this: Grid, col: ColumnDef, value: unknown, sign: FilterSign): string {
    const name = columnName(col);
    const loc = this._locale;
    if (col.type === 'boolean') {
      const text = { T: loc.filterTrue, F: loc.filterFalse, empty: loc.filterNull }[sign as string];
      if (text) return `${name}: ${text}`;
    }
    const values = Array.isArray(value) ? value : [value];
    if (col.filterLookup && (sign === '==' || sign === 'in')) {
      const lookup = this._listLookup(col.filterLookup);
      return `${name}: ${values.map(v => lookup.options?.find(o => String(o.value) === String(v))?.name ?? String(v)).join(', ')}`;
    }
    const operator = signLabel(this._getTypeSigns(col).find(s => s.sign === sign)?.text ?? SIGN_TO_TEXT[sign] ?? sign, loc);
    if (VALUELESS.has(sign)) return `${name} ${operator}`;
    const isDate = col.type === 'date' || col.type === 'datetime';
    const text = isDate && value ? formatDisplay(dateText(value), col.type === 'datetime', this.config.locale) : values.join(', ');
    return `${name} ${operator} ${text}`;
  },

  /** Lookup options, fetched once; the chips are redrawn when the names arrive. */
  _listLookup(this: Grid, lookup: LookupConfig, retry = false): LookupEntry {
    const known = this._lookups.get(lookup);
    if (known && !(known.failed && retry)) return known;

    const entry: LookupEntry = { options: lookup.options ?? null, failed: false, ready: loadLookupOptions(lookup) };
    this._lookups.set(lookup, entry);
    entry.ready.then(
      options => {
        if (entry.options) return;
        entry.options = options;
        if (this._list && this._lookups.get(lookup) === entry) this._updateListSubbar();
      },
      () => { entry.failed = true; },
    );
    return entry;
  },

  // -------------------------------------------------------------------------
  // Columns offered by the panels
  // -------------------------------------------------------------------------

  /** The server needs a field name; on the client a getter is enough. */
  _hasListField(this: Grid, col: ColumnDef): boolean {
    return !!col.index || (!!col.getter && !this.store.serverMode);
  },

  _filterableListColumns(this: Grid): ColumnDef[] {
    return this.visibleColumns.filter(c => c.filterable !== false && this._hasListField(c));
  },

  _sortableListColumns(this: Grid): ColumnDef[] {
    return this.visibleColumns.filter(c => c.sortable !== false && this._hasListField(c));
  },

  /** Active groups stay in the panel even when their column is hidden. */
  _groupableListColumns(this: Grid): ColumnDef[] {
    return this.allColumns.filter(c => !!c.index && isGroupable(c)
      && (!c.hidden || this.store.rowGroups.includes(c.index)));
  },

  // -------------------------------------------------------------------------
  // Filters
  // -------------------------------------------------------------------------

  _openFilterSheet(this: Grid, invoker: HTMLElement): void {
    const fields = this._filterableListColumns().map(column => {
      const { row, read } = this._createSheetFilter(column);
      return { column, row, read, initial: JSON.stringify(read()) };
    });
    openSheet(this, {
      title: this._locale.listFilters,
      invoker,
      body: fields.map(f => f.row),
      onApply: () => {
        // Columns left alone keep all their filters, also the ones a single field cannot show
        const changes = fields
          .map(f => ({ column: f.column, filter: f.read(), initial: f.initial }))
          .filter(f => JSON.stringify(f.filter) !== f.initial);
        if (changes.length) this._applyFilterChanges(changes.map(({ column, filter }) => ({ column, filter })));
      },
      onReset: () => {
        const columns = new Set(this.store.filters.map(f => f.column));
        if (columns.size) this._applyFilterChanges([...columns].map(column => ({ column, filter: null })));
      },
    });
  },

  /** One column of the filter panel. `read` returns the filter it describes, null for none. */
  _createSheetFilter(this: Grid, col: ColumnDef): { row: HTMLElement; read: () => FilterValue } {
    const name = columnName(col);
    const active = this.store.filters.find(f => f.column.id === col.id);
    const row = div(cls.sheetField);
    row.dataset['colId'] = col.id;
    row.setAttribute('role', 'group');
    const title = span(cls.sheetFieldLabel);
    title.id = `rt-sheet-field-${++seed}`;
    title.textContent = name;
    row.setAttribute('aria-labelledby', title.id);
    row.appendChild(title);

    if (col.type === 'boolean') {
      const loc = this._locale;
      const select = el('select', cls.sheetValue);
      select.setAttribute('aria-label', name);
      select.append(option('', loc.filterAll), option('T', loc.filterTrue), option('F', loc.filterFalse), option('empty', loc.filterNull));
      select.value = active?.sign ?? '';
      row.appendChild(select);
      return { row, read: () => (select.value ? { value: null, sign: select.value as FilterSign } : null) };
    }
    if (col.filterLookup) {
      const field = this._createSheetLookup(col, active?.value);
      row.appendChild(field.el);
      return { row, read: field.read };
    }
    const field = this._createSheetOperator(col, active);
    row.append(...field.els);
    return { row, read: field.read };
  },

  _createSheetLookup(this: Grid, col: ColumnDef, current: unknown): { el: HTMLElement; read: () => FilterValue } {
    const lookup = col.filterLookup!;
    const loc = this._locale;
    const entry = this._listLookup(lookup, true);
    /** Run now when the options are there, else when they arrive. */
    const whenLoaded = (show: (options: LookupOption[]) => void, fail: () => void) => {
      if (entry.options) show(entry.options);
      else entry.ready.then(show, fail);
    };

    if (lookup.multiple) {
      const box = div(cls.sheetOptions);
      box.textContent = loc.filterLoading;
      let values: unknown[] = Array.isArray(current) ? [...current] : current == null ? [] : [current];
      whenLoaded(options => {
        box.textContent = '';
        for (const o of options) {
          const same = (v: unknown) => String(v) === String(o.value);
          const { row, box: input } = choice('checkbox', String(o.value), o.name, values.some(same));
          input.addEventListener('change', () => {
            values = values.filter(v => !same(v));
            if (input.checked) values.push(o.value);
          });
          box.appendChild(row);
        }
      }, () => { box.textContent = loc.filterError; });
      return { el: box, read: () => (values.length ? { value: values, sign: 'in' } : null) };
    }

    const select = el('select', cls.sheetValue);
    select.setAttribute('aria-label', columnName(col));
    let value = current == null ? '' : String(current);
    const all = col.filterPlaceholder ?? loc.filterAll;
    select.append(option('', loc.filterLoading));
    select.disabled = true;
    const fill = (options: LookupOption[]) => {
      select.replaceChildren(option('', all), ...options.map(o => option(String(o.value ?? ''), o.name)));
      select.value = value;
      select.disabled = false;
    };
    whenLoaded(fill, () => { select.replaceChildren(option('', loc.filterError)); });
    select.addEventListener('change', () => { value = select.value; });
    return { el: select, read: () => (value ? { value, sign: '==' } : null) };
  },

  /** Operator plus value, for text, number and date columns. */
  _createSheetOperator(
    this: Grid,
    col: ColumnDef,
    active: { value: unknown; sign: FilterSign } | undefined,
  ): { els: HTMLElement[]; read: () => FilterValue } {
    const loc = this._locale;
    const name = columnName(col);
    const isDate = col.type === 'date' || col.type === 'datetime';
    let sign: FilterSign = active?.sign ?? this._defaultFilterSign(col, isDate ? '==' : '=');
    let value = active?.value == null ? '' : isDate ? dateText(active.value) : String(active.value);

    const operator = el('select', cls.sheetOperator);
    operator.setAttribute('aria-label', `${loc.listOperator}: ${name}`);
    const signs = this._getSignsForColumn(col);
    for (const s of signs) operator.appendChild(option(s.sign, signLabel(s.text, loc)));
    if (!signs.some(s => s.sign === sign)) operator.appendChild(option(sign, signLabel(SIGN_TO_TEXT[sign] ?? sign, loc)));
    operator.value = sign;

    let field: HTMLElement;
    if (isDate) {
      field = this._createDatePicker(col, { value: value || null, onChange: iso => { value = iso ?? ''; } });
      field.querySelector('input')!.setAttribute('aria-label', name);
    } else {
      const input = el('input');
      input.type = 'text'; // also for numbers: "contains" accepts a part of the number
      if (col.type === 'number' || col.type === 'currency') input.inputMode = 'decimal';
      input.value = value;
      input.autocomplete = 'off';
      input.placeholder = col.filterPlaceholder ?? '';
      input.setAttribute('aria-label', name);
      input.addEventListener('input', () => { value = decimalText(col, input.value.trim()); });
      field = input;
    }
    field.classList.add(cls.sheetValue);

    const update = () => { field.style.display = VALUELESS.has(sign) ? 'none' : ''; };
    operator.addEventListener('change', () => {
      sign = operator.value as FilterSign;
      update();
    });
    update();
    return {
      els: [operator, field],
      read: () => (VALUELESS.has(sign) ? { value: null, sign } : value ? { value, sign } : null),
    };
  },

  // -------------------------------------------------------------------------
  // Sort and groups
  // -------------------------------------------------------------------------

  _openSortSheet(this: Grid, invoker: HTMLElement): void {
    const loc = this._locale;
    const { sorters } = this.store;
    let colId = sorters[0]?.column.id ?? '';
    let dir: SortDir = sorters[0]?.dir ?? 'ASC';

    const id = ++seed;
    const columns = div(cls.sheetOptions);
    columns.setAttribute('role', 'radiogroup');
    columns.setAttribute('aria-label', loc.listSort);
    const directions = div([cls.sheetOptions, cls.sheetDirections]);
    directions.setAttribute('role', 'radiogroup');
    directions.setAttribute('aria-label', loc.listSort);

    const dirBoxes = ([['ASC', loc.listAscending], ['DESC', loc.listDescending]] as const).map(([value, text]) => {
      const { row, box } = choice('radio', value, text, dir === value, `rt-sort-dir-${id}`);
      box.addEventListener('change', () => { dir = value; });
      directions.appendChild(row);
      return box;
    });
    const update = () => dirBoxes.forEach(b => { b.disabled = !colId; });

    const add = (value: string, text: string) => {
      const { row, box } = choice('radio', value, text, colId === value, `rt-sort-col-${id}`);
      box.addEventListener('change', () => { colId = value; update(); });
      columns.appendChild(row);
    };
    add('', loc.listNoSort);
    for (const col of this._sortableListColumns()) add(col.id, columnName(col));
    update();

    openSheet(this, {
      title: loc.listSort,
      invoker,
      body: [columns, directions],
      onApply: () => {
        const now = this.store.sorters;
        if (now.length <= 1 && (now[0]?.column.id ?? '') === colId && (!colId || now[0].dir === dir)) return;
        const col = this.columnsById[colId];
        if (col) this.sort(col, dir);
        else this.clearSort();
        this.scroller.scrollTo(0);
      },
    });
  },

  _openGroupSheet(this: Grid, invoker: HTMLElement): void {
    let groups = [...this.store.rowGroups];
    const body = div(cls.sheetOptions);
    for (const col of this._groupableListColumns()) {
      const index = col.index!;
      const { row, box } = choice('checkbox', col.id, columnName(col), groups.includes(index));
      box.addEventListener('change', () => {
        groups = groups.filter(g => g !== index);
        if (box.checked) groups.push(index);
      });
      body.appendChild(row);
    }
    openSheet(this, {
      title: this._locale.listGroup,
      invoker,
      body: [body],
      onApply: () => {
        if (groups.join('\n') !== this.store.rowGroups.join('\n')) this.reConfigRowGroups(groups);
      },
    });
  },

  // -------------------------------------------------------------------------
  // Pager
  // -------------------------------------------------------------------------

  _renderListPager(this: Grid): void {
    const state = this._list;
    if (!state || !this.paginationEl) return;
    const loc = this._locale;
    const total = this._getPaginationTotal();
    const pages = total >= 0 ? Math.max(1, Math.ceil(total / this._pageSize)) : null;
    const page = this._currentPage;

    if (!state.pager) {
      const go = (step: number) => {
        this._goToPage(this._currentPage + step);
      };
      const prev = this._createPageBtn(svg.pagePrev, () => go(-1), false, loc.prevPageLabel);
      const next = this._createPageBtn(svg.pageNext, () => go(1), false, loc.nextPageLabel);
      const label = span(cls.listPage);
      label.setAttribute('aria-live', 'polite');
      const nav = div(cls.listPagerNav);
      nav.append(prev, label, next);
      this.paginationEl.replaceChildren(nav);

      let size: HTMLSelectElement | null = null;
      const sizes = this.config.pagination?.pageSizeOptions;
      if (sizes?.length) {
        const wrap = el('label', cls.paginationSizeWrap);
        const text = span();
        text.textContent = loc.rowsPerPage;
        size = el('select', cls.paginationSizeSelect);
        size.append(...sizes.map(n => option(String(n), String(n))));
        size.addEventListener('change', () => this._setPageSize(Number(size!.value)));
        wrap.append(text, size);
        this.paginationEl.appendChild(wrap);
      }
      state.pager = { prev, next, label, size };
    }

    const { prev, next, label, size } = state.pager;
    prev.disabled = page <= 1;
    next.disabled = pages !== null && page >= pages;
    label.textContent = pages === null
      ? loc.pageOnly.replace('{page}', String(page))
      : loc.pageOf.replace('{page}', String(page)).replace('{total}', String(pages));
    if (size) size.value = String(this._pageSize);
  },
};
