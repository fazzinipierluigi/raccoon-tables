# Responsive list mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** add a touch-first `list` display mode chosen by container width, and fix the 2.2.0 defects listed in the spec, for grid and list.

**Architecture:** a `ListView` mixin installs list versions of the rendering/scroll methods as own properties of the instance on enter and deletes them on leave, so sort/filter/layout code stays shared. Rows are in normal flow between two spacers, with estimated-then-measured heights. Panels are native `<dialog>`s inside `.rt-wrap`.

**Tech Stack:** TypeScript, tsup, vitest (node + Playwright Chromium), plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-24-responsive-list-design.md`

## Global Constraints

- No new runtime dependency, no server protocol change, no npm publish, no tag. Commits without co-author trailer.
- Never `<input type="date|time|datetime-local">`.
- Every UI text goes through `RaccoonLocale` in en, it, es, fr, de; English texts already shown do not change.
- New classes prefixed `rt-`, declared in `src/utils/cls.ts`. Only `--rt-*` variables in CSS.
- No list conditions in existing mixins; one hook in `render()` and one in `_onContainerResize()`.
- Breakpoint 640; back to grid at breakpoint + 24. Touch targets 44x44 px. Field font 16 px. No horizontal scroll at 320 px.
- Run unit and browser projects in parallel: `npx vitest run --project unit & npx vitest run --project browser & wait`.

## Review Focus

1. Container hidden (width 0, inactive tab) → mode does not flip (Task 4).
2. `hideColumn` / `showColumn` / `setColumns` / `setData` while in list → cards follow (Task 5).
3. Two filters on one column (saved view) → an untouched column keeps both after "Apply" (Task 7).
4. Unbroken long text or a wide rendered element at 320 px → no horizontal scroll, text readable (Task 5).
5. Changing the value of a filter after sorting, or after filtering another column → result computed from all data (Task 1).

## Files

- Create `src/core/ListMetrics.ts` (pure heights/offsets), `src/utils/cardSlots.ts` (pure role resolution),
  `src/utils/popup.ts` (floating popups), `src/utils/sheet.ts` (dialog), `src/mixins/ListView.ts` (mode + cards + window),
  `src/mixins/ListToolbar.ts` (bar, chips, panels, pager), `demo/responsive.html`.
- Modify `src/core/{Store,Scroller,ServerAdapter}.ts`, `src/mixins/{Body,Filter,Header,Sort,RowGroup}.ts`,
  `src/RaccoonGrid.ts`, `src/types.ts`, `src/index.ts`, `src/utils/{cls,i18n,misc,datepicker}.ts`, the stylesheet, docs.

### Task 1: Client view pipeline (filters + search + sort + groups + paging)

**Files:** Modify Store.ts, Filter.ts, Sort.ts, RowGroup.ts, RaccoonGrid.ts. Test `tests/unit/store.view.test.ts`, `tests/browser/grid.view-fixes.test.ts`.

**Interfaces — Produces:**
- `Store.setSearch(text: string | undefined, columns: ColumnDef[]): void`, `Store.isFiltered: boolean` (getter),
  `Store.applyFilters(): void` (recompute from `data`: filters ∩ search, then sorters, then groups)
- `RaccoonGrid._refreshView(resetPage: boolean): void`
- `FilterMixin._applyFilterChanges(changes: Array<{ column: ColumnDef; filter: { value: unknown; sign: FilterSign } | null }>): void`
  (one `raccoon:beforeFilter` per change, one refresh, one `raccoon:filter`)

- [x] **Step 1: failing tests.** Unit: filter A → sort → filter same column B returns all B rows; filter col1, col2, then change col1 returns the right rows; search + filter intersect in both orders; search survives sort and clearSort; grouped + search shows only matching groups with their counts; `expandAll`/`collapseAll` keep the filter. Browser: client paging, page 3, `filter()` → 10 rows, info `1–10 of 50`; sort on page 2 shows rows 11–20 of the sorted set; clearSort and search equally; server filter / clearFilter / search from page 5 → body `page: 1`, `start: 0`; server `clearSort(col, true)` emits the remaining sorters and refreshes `aria-sort`.
- [x] **Step 2: run, expect failures.**
- [x] **Step 3: implement.** `filter()`/`clearFilter()` and grouped variants mutate `filters` then call `applyFilters()`. Grouped displayed data sorts leaf rows when sorters exist. Pagination slices `sortedData` when sorters are active, else `filteredData ?? data`.
- [x] **Step 4: run all tests, expect pass.** - [ ] **Step 5: commit** `fix: recompute filters, search, sort and paging together`

### Task 2: Error/empty states, popup cleanup, filter focus

**Files:** Create popup.ts. Modify ServerAdapter.ts, RaccoonGrid.ts, Body.ts, Filter.ts, Header.ts, datepicker.ts, cls.ts, i18n.ts, CSS. Test `tests/browser/grid.states.test.ts`, `tests/browser/grid.filter-focus.test.ts`, `tests/browser/grid.destroy.test.ts`.

**Interfaces — Produces:**
- `ServerAdapter.requestImmediate(params, callback, onError?: (e: Error) => void)`
- `openPopup(grid, el, { anchor, onClose? }): () => void` — mounts in `anchor.closest('dialog') ?? document.body`, clamps to the viewport, closes on outside mousedown, registers in `grid._popups: Set<() => void>`
- `DatePickerOptions.onToggle?: (close: (() => void) | null) => void`, `prevMonthLabel`, `nextMonthLabel`, `clearLabel`
- `RaccoonGrid._updateEmptyState()`; classes `rt-empty`, `rt-error`, `rt-error-retry`; locale keys `noResults`, `loadError`, `retry`

- [x] **Step 1: failing tests.** 500 → `.rt-loading` hidden, no `aria-busy`, `.rt-error[role=alert]` with Retry; Retry repeats the body and success removes the error; rows already loaded stay; `onError` called once. Empty data / no match → `.rt-empty`; not shown while the first server load is pending. Focus: for text, select, multi lookup and date fields, control height equals cell content height and `getComputedStyle(cell).outlineStyle` is `solid`; row height unchanged. Destroy with header menu, sign list, multi list and date picker open leaves none in `document.body`; a pending filter debounce does nothing afterwards.
- [x] **Step 2: run, expect failures.** - [ ] **Step 3: implement.** - [ ] **Step 4: all pass.** - [ ] **Step 5: commit** `fix: error and empty states, popup cleanup, filter focus ring`

### Task 3: Translate every built-in text

**Files:** i18n.ts, misc.ts, Filter.ts, datepicker.ts. Test `tests/unit/i18n.test.ts`, extend `tests/browser/grid.filter-signs.test.ts`.

**Interfaces — Produces:** `signLabel(text: string, locale: RaccoonLocale): string` in misc.ts; flat keys `sign*`, `filterNull`, `datepickerPrevMonth`, `datepickerNextMonth`, and the list keys: `listFilters, listSort, listGroup, listApply, listReset, listClose, listShowMore, listShowLess, listNoSort, listAscending, listDescending, listOperator, listRemoveFilter, pageOf ('Page {page} of {total}'), pageOnly ('Page {page}')`.

- [x] **Step 1: failing tests.** Same non-empty key set in 5 locales; placeholders of each pattern identical to `en`; `locale: 'it'` shows `Contiene` in the sign menu and tooltip; `localeOverride: { signContains: 'X' }` wins; English menu unchanged.
- [x] **Step 2: fail.** - [ ] **Step 3: implement.** - [ ] **Step 4: pass.** - [ ] **Step 5: commit** `feat: translate filter operators and date picker labels`

### Task 4: Mode selection and switching

**Files:** Create ListView.ts. Modify types.ts, index.ts, RaccoonGrid.ts, Scroller.ts. Test `tests/browser/list.mode.test.ts`.

**Interfaces — Produces:** types `ResponsiveConfig`, `ColumnResponsive`, `DisplayMode = 'grid' | 'list'`, `DisplayModeSetting = 'auto' | DisplayMode`; `getDisplayMode()`, `setDisplayMode()`, event `raccoon:displayModeChange`; `_initDisplayMode()`, `_syncDisplayMode()`; `Scroller.observeContainer(el, cb)`, `Scroller.getRowTop` used by `scrollTo`.

- [x] **Step 1: failing tests.** No `responsive`: stays grid at 320 px, no `rt-list`/`rt-responsive` class. Auto: 639 → list, 650 stays list, 664 → grid; starts in list without an event; one event per real change; width 0 keeps the mode; fixed `config.width` does not block list; grid→list→grid keeps filters, sort, groups, page, selection, search text and first visible row, fixed height and page scroll, with zero extra requests; `getLayout()` equal before/after and in list; `setLayout()` in list; `destroy()` leaves no listeners or observers.
- [x] **Step 2: fail.** - [ ] **Step 3: implement.** - [ ] **Step 4: pass.** Commit together with Task 5.

### Task 5: Cards and windowed list

**Files:** Create ListMetrics.ts, cardSlots.ts. Modify Body.ts (extract `fillCell(el, item, col, rowIndex): void` from `createCell`), ListView.ts, cls.ts, CSS. Test `tests/unit/listMetrics.test.ts`, `tests/unit/cardSlots.test.ts`, `tests/browser/list.cards.test.ts`, `tests/browser/list.scroll.test.ts`.

**Interfaces — Produces:**
- `class ListMetrics { reset(count, heightOf: (i) => number | undefined); set(i, h): void; top(i): number; indexAt(y): number; readonly total: number; estimate: number }`
- `resolveCardSlots(cols: ColumnDef[]): { title?: ColumnDef; subtitles: ColumnDef[]; badges: ColumnDef[]; metas: ColumnDef[]; more: ColumnDef[]; actions: ColumnDef[] }`

- [x] **Step 1: failing tests.** Slots: defaults, explicit roles, priority, 3 max, hidden. Metrics: offsets, binary search bounds, empty. Cards: same HTML as the grid cell for untrusted data, `format` and `render`; `renderItem` string and element; click on button/link/select/label does not call `onItemClick`, plain click and Enter do; `onRowClick` only without `onItemClick`; `setById`, `hideColumn`, `setColumns`, `setData` update cards; show more toggles and survives scrolling; no overflow at 320/375/768 with a 300-char word and an 800 px wide rendered block. Scroll: 10,000 rows of varied height, jumps to 0/30/60/100 % and back → rows contiguous (each top = previous bottom ±1 px), viewport covered, fewer than 80 items in DOM.
- [x] **Step 2: fail.** - [ ] **Step 3: implement.** - [ ] **Step 4: pass.** - [ ] **Step 5: commit** `feat: responsive list mode with measured windowing`

### Task 6: Pager, groups, selection, states in list

**Files:** ListView.ts, ListToolbar.ts, RaccoonGrid.ts (`_setPageSize(n)`), CSS. Test `tests/browser/list.data.test.ts`.

- [x] **Step 1: failing tests.** `Page 2 of 5`, `Page 2` with unknown total, prev/next disabled at the ends, size select; `beforePageChange` cancel works. Client and server groups: expand/collapse, count, aggregation with column name. Checkbox and select all with partial state. Empty and error visible. `role=list`/`listitem`, root without `role=grid`, restored on leave.
- [x] **Step 2: fail.** - [ ] **Step 3: implement.** - [ ] **Step 4: pass.** - [ ] **Step 5: commit** `feat: paging, groups and selection in list mode`

### Task 7: Toolbar, chips and panels

**Files:** Create sheet.ts, ListToolbar.ts panels. Test `tests/browser/list.toolbar.test.ts`.

**Interfaces — Produces:** `openSheet({ grid, invoker, title, build: (form, close) => void, onSubmit }): () => void`.

- [x] **Step 1: failing tests.** Buttons only when usable (`filterBar`, `sortable`, `groupable`, `searchBar`). Server Apply with three fields → one request, exact `filters`, `page: 1`, one `raccoon:filter`; no change → no request; cancelled `beforeFilter` drops only that column; closing discards; reset → one request; two filters on an untouched column kept. `filterSigns` respected, operator names translated. Date field uses `.rt-datepicker-input`, popup inside the dialog, no native date input, Esc closes picker then panel, fits 320 px. Lookup single/multiple/url. Sort, no sort, group. Chips show lookup names and remove one filter. Focus returns to the button. Controls ≥ 44 px, fields ≥ 16 px. `destroy()` with a panel open leaves nothing.
- [x] **Step 2: fail.** - [ ] **Step 3: implement.** - [ ] **Step 4: pass.** - [ ] **Step 5: commit** `feat: list toolbar with filter, sort and group panels`

### Task 8: Themes, touch, docs, release preparation

**Files:** CSS, `demo/responsive.html`, `demo/index.html`, DOCUMENTATION.md, README.md, CHANGELOG.md, package.json + lock (2.3.0).

- [x] **Step 1:** `@media (pointer: coarse)` rules under `.rt-responsive`; reduced motion; safe area; `--rt-list-sticky-top` in `ThemeVars`.
- [x] **Step 2:** screenshots at 320, 375, 768, 1024 px, light and dark, 4 themes, panels open, filter focus; look at them and fix what is wrong.
- [x] **Step 3:** demo with mocked `fetch`; docs with the full server example, security note on `renderItem`, `onRowDblClick` and `rowHeight: 44` notes; changelog; version.
- [x] **Step 4:** typecheck, unit, browser and build all green; jQuery plugin and IIFE smoke check on `dist/`.
- [x] **Step 5: commit** `docs: responsive list mode, 2.3.0`; final independent review of the branch.
