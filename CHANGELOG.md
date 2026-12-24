# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [2.3.0] - 2026-12-24

### Added

- Responsive list mode, opt-in with `config.responsive`: in a narrow container the table becomes a
  touch-first list of cards with search, filter chips, filter / sort / group panels and a compact pager.
  Data, filters, sort, groups, page and selection are kept and changing mode sends no data request. The server
  protocol does not change; without `responsive` the grid is always a table.
- Column option `responsive: { role, label, priority }`; `responsive.renderItem` and `responsive.onItemClick`.
- `getDisplayMode()`, `setDisplayMode()` and the event `raccoon:displayModeChange`.
- With `responsive` set, controls are larger on touch screens, in the table too.
- Tokens `--rt-list-sticky-top` and `--rt-color-on-primary`.
- Error state with a retry button when a server request fails, and a "no results" state.
- Filter operators, date picker labels and the new texts are translated in all five languages (operators were
  always in English). New keys in `RaccoonLocale`: an object typed as the full interface needs them, a
  `localeOverride` does not.
- Demo `demo/responsive.html`.

### Fixed

- Client mode: filters, global search, sort and paging are now always computed together. Changing a filter
  after sorting or searching could lose the other one, or show rows of the previous result.
- `setData()` after `clearFilter()` kept showing the old rows.
- A focused field of the filter row did not fill the height of the row.
- Changing a filter or the search goes back to page 1, in client and server mode.
- Client mode with paging: opening or closing a group no longer scrolls back to the top.
- Number filters accept a decimal comma (`7,5`).
- Menus, filter lists and calendars could stay open after `destroy()`.

## [2.2.0] - 2026-12-22

### Added

- Column option `filterSigns` and grid option `defaultFilterSigns`: limit the filter operators, in menu
  order. `grid.filter()` with an operator that is not allowed does nothing (console warning) and saved
  layouts drop such filters. Boolean and lookup columns are not affected. Without the options nothing
  changes.

### Fixed

- Server mode with row groups: the response was drawn as flat rows. Group header rows are now built
  from every server page (server order kept, counts and aggregations from `groups` keyed by the row
  values, or counted on the page without `groups`), and expand/collapse works on them;
  `rowGroupExpanded` applies to every page and groups toggled by the user keep their state.
- Group header rows could share ids with data rows whose `id` is a small number (e.g. database ids
  1, 2, 3), which broke expand/collapse; group rows now have their own id namespace.
- Keyboard navigation in server mode could look past the loaded rows.
- `setLayout()` / `config.layout` did not fit the saved widths to the container (empty space on the
  right in `nextColumn` mode); the columns are now refitted like on first render, client and server.
- On container or window resize (also when a page scrollbar appears or disappears, e.g. after a server
  load) only the body cells got the new widths: header, filter bar and group aggregation cells are now
  resized in place (no rebuild, a focused filter keeps focus and text). The refit runs in the next
  animation frame, so no "ResizeObserver loop" errors.

## [2.1.0] - 2026-12-22

### Added

- Column option `groupable` (default `true`). With `false`: no "Group by" item in the column menu, the
  header cannot be dropped on the row group bar, and the column's index is dropped (console warning) from
  `config.rowGroups`, `reConfigRowGroups()`, `config.layout` and `setLayout()`.
- Column option `hideable` (default `true`). With `false`: no "Hide column" item in the column menu,
  `hideColumn(id)` does nothing (console warning), and `hidden: true` in `config.layout` / `setLayout()`
  is ignored for that column.

### Fixed

- Server mode: changing row groups from the column menu, the row group bar or `reConfigRowGroups()` did
  not send a request (only the current page was grouped on the client). It now resets to page 1 and
  sends one request with the new `rowGroups`.

### Documentation

- README and SERVER-API link the Laravel companion packages
  [laraccoon_datasource](https://github.com/fazzinipierluigi/laraccoon_datasource) (server-side endpoint) and
  [laraccoon_layouts](https://github.com/fazzinipierluigi/laraccoon_layouts) (saved layouts).

## [2.0.0] - 2026-12-22

> **Upgrading from 1.x?** Read the [migration guide](MIGRATION.md): it lists every breaking change, how to
> find affected code and what to change. Most grids upgrade without changes; review columns that use
> `format`, `render` or `summaryRenderer`, and grids with resizable columns.

### ⚠ Breaking changes

- **Cell values are HTML-escaped by default.** Plain values, typed values (number, currency, date,
  datetime — including unparseable fallbacks), values written with `setById()` and the **output of
  `column.format`** are now inserted as text. `format` must return plain text: if you returned markup
  from `format`, move it to `column.render`.
  HTML now enters the grid only through `render` and `summaryRenderer`, whose output is inserted
  unescaped — escaping is the responsibility of whoever writes them (use the new `escapeHtml()`).
- **Column resizing defaults to `columnResizingMode: 'nextColumn'`** (DevExtreme model): dragging a
  border moves width between the column and the next one, the total width stays the same and the last
  column has no resize handle. Set `columnResizingMode: 'widget'` to get a behaviour close to the old
  one (only the dragged column changes, the table width follows).
- Without `flex` columns, in `nextColumn` mode fixed columns are stretched to fill the grid; the
  stretch is now computed from the declared widths, so `col.width` holds the rendered width while the
  declared one is kept separately. In `widget` mode columns are no longer stretched.
- **`setLayout()` in server mode now applies sort, filters and groups** and sends one request: remove
  workarounds that re-applied them after `setLayout()`; the server must handle `in` with array values.
- **`raccoon:columnResize` fires once per changed column** on release (two events in `nextColumn` mode).
- **Tabler theme restyled for Tabler 1.8** (neutral grays, muted uppercase 12px headers, no vertical
  borders, system font, outline focus) and driven by the host's `--tblr-*` variables.
- **`RaccoonLocale` has 8 new required keys** (TypeScript, only when building a full locale object).
- **CSS:** explicit dark/light selectors of the default theme changed; loading overlay and pinned shadow
  are now the tokens `--rt-loading-overlay-bg` / `--rt-pinned-shadow`. Pagination buttons are
  `type="button"` (no longer submit an enclosing form).

### Added

- `escapeHtml()` export, for use inside `render` / `summaryRenderer`.
- `filterLookup.multiple`: multi-select lookup filter (checkbox list) applying an `in` filter with an
  array value; in server mode the request carries `{ index, sign: 'in', value: [...] }`.
- `serverAdapter.headers` accepts a function (sync or async) evaluated on every request — e.g. a fresh
  CSRF token.
- `config.layout`: saved view applied during `render()`; in server mode the initial request already
  carries its sort/filters/groups/page.
- `dark: 'attribute'` + `darkAttribute` (default `data-bs-theme`): the color scheme follows an attribute
  on the nearest ancestor or `<html>`, observed live.
- The `tabler` theme reads the host's Tabler CSS variables (`--tblr-*`) with the stock Tabler 1.8 values
  as fallback, so on a Tabler page it follows the host palette and light/dark mode without `themeVars`.
  The deprecated `--tblr-*-rgb` triplets are not used.
- `MIGRATION.md`: upgrade guide from 1.x.
- `columnResizingMode: 'nextColumn' | 'widget'`; live header/cell update while dragging and a vertical
  guide line across the grid.
- Minimal accessibility: `role="grid"` / `rowgroup` / `row` / `columnheader` / `gridcell`, `aria-sort`,
  `aria-expanded` on group rows, `aria-selected` with `checkboxColumn`, `aria-busy` during server
  requests, keyboard-openable column menu (`role="menu"`), labelled checkboxes, filter fields and
  pagination buttons, `ariaLabel` config option.
- Locale keys: `filterSelectedCount`, `columnMenu`, `selectRow`, `selectAllRows`, `firstPageLabel`,
  `prevPageLabel`, `nextPageLabel`, `lastPageLabel` (en, it, es, fr, de).
- Exported types `DarkMode`, `LookupConfig`, `LookupOption`.

### Fixed

- `setLayout()` in server mode ignored sort, filters and row groups; it now applies them as request
  state and sends exactly one request (pending debounced requests are cancelled).
- Explicit `dark: true | false` did not apply to popups (column menu, filter lists, date picker) with the
  default theme; the date picker popup did not get theme tokens at all.
- The default theme's dark tokens overrode the Tabler theme's explicit dark tokens.
- Loading overlay and pinned-column shadow followed the OS scheme even with `dark: false`.
- Columns jumped and rescaled after a resize (and on every window resize), with widths drifting over
  time; `minWidth` was ignored during resize.
- After a resize released outside the header, the next click anywhere was swallowed.
- A stale server response could overwrite the state of a newer request.
- Clearing a server-mode filter with an empty value/array left an empty filter in the request.

[2.2.0]: https://github.com/fazzinipierluigi/raccoon-tables/compare/2.1.0...2.2.0
[2.1.0]: https://github.com/fazzinipierluigi/raccoon-tables/compare/2.0.0...2.1.0
[2.0.0]: https://github.com/fazzinipierluigi/raccoon-tables/compare/1.1.2...2.0.0
