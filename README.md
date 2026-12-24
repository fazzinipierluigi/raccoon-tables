<p align="center">
  <img src="raccoon_tables_logo.png" alt="Raccoon Tables" width="120">
</p>

# Raccoon Tables

High-performance TypeScript data grid with virtual scrolling, client-side and server-side data modes, row grouping, and full jQuery support.

## Features

- **Page-scroll mode by default** — the grid grows with its data; the user scrolls the page; the header sticks to the viewport; set `height: N` to get an internal-scroll container instead
- Virtual scrolling — only visible rows in DOM, constant memory regardless of dataset size
- **Responsive list mode** (opt-in, `responsive: {}`) — in a narrow container the table becomes a touch-first list of cards with search, filter, sort and group panels; same data, no extra request
- Client-side mode: sort, filter, group, paginate in-memory (TypedArray-accelerated sort)
- Server-side mode: all interactions via AJAX with debounced requests and AbortController cancellation
- Cell range selection (click-drag)
- Multi-column sort (Ctrl+click header)
- 15 filter operators per column; boolean columns use a dropdown select automatically; foreign-key columns support a **lookup (dropdown) filter** loaded from a static array or AJAX endpoint, single or **multi-select** (`filterLookup.multiple` → `in` filter with an array value, also in server mode)
- Row grouping with nested levels, expand/collapse, aggregations (sum/avg/min/max/custom) — client and server mode (server group counts via `groups`); per-column `groupable: false` to forbid grouping by a column
- Global search bar
- Pagination (client and server) — works in both page-scroll and fixed-height mode
- Column resize like DevExtreme: `columnResizingMode: 'nextColumn'` (default — width moves to the next column, grid always fills) or `'widget'` (table width follows); live update with a guide line, `minWidth` respected
- Column drag-reorder, show/hide via context menu; per-column `hideable: false` for columns that must stay visible
- Saved views: `getLayout()` / `setLayout()` / `config.layout` — in server mode a view is applied with a single request
- Column groups (multi-level header)
- Row checkbox selection
- Keyboard navigation (arrow keys, Page Up/Down, Home/End, Ctrl+A)
- Touch scroll with inertia (with synchronized header)
- Boolean columns auto-render as a checkbox — no custom `render` callback needed
- `cellOverflow: true` on a column allows cell content to escape cell boundaries (e.g. action dropdowns)
- 4 built-in themes: **Raccoon** (default) · **Material Design** · **Microsoft Fluent** · **Tabler**; each has light/dark variants and respects `prefers-color-scheme`
- `themeVars` config option — override individual CSS tokens to extend a theme or build a fully custom one; `setThemeVars()` for runtime updates
- CSS custom properties for full theming; dark mode via `prefers-color-scheme`, forced (`dark: true|false`) or driven by a host attribute (`dark: 'attribute'`, e.g. `data-bs-theme`)
- Tabler theme aligned with Tabler 1.8 and reading the host's `--tblr-*` variables, so it follows a Tabler page's palette and light/dark mode
- Cell values HTML-escaped by default; markup only via `render` / `summaryRenderer` (use the exported `escapeHtml`)
- Minimal accessibility: `role="grid"` / `row` / `columnheader` / `gridcell`, `aria-sort`, labelled checkboxes, keyboard-openable column menu (`ariaLabel` option)
- Zero runtime dependencies
- jQuery plugin (`$.fn.raccoonGrid`) included as separate bundle
- Full TypeScript generics (`RaccoonGrid<T>`)

### Per-column rules

```js
columns: [
  { id: 'name',        text: 'Name',        hideable: false },  // cannot be hidden
  { id: 'action',      text: 'Action' },                        // groupable / hideable default to true
  { id: 'description', text: 'Description', groupable: false }, // no "Group by", no drop on the group bar
]
```

Programmatic calls and saved layouts that contradict these rules (`hideColumn()`, `reConfigRowGroups()`,
`config.rowGroups`, `config.layout`, `setLayout()`) are ignored for that column, with a console warning.
Works in client and server mode.

Filter operators can be limited per column (`filterSigns`) or for the whole grid (`defaultFilterSigns`),
e.g. when the server refuses `regex`:

```js
new RaccoonGrid({
  defaultFilterSigns: ['=', '!=', '==', '!==', 'a_', '_a', '>', '<', '>=', '<=', '+', '-', 'empty', '!empty'],
  columns: [{ id: 'code', index: 'code', filterSigns: ['==', 'a_'] }, /* ... */],
});
```

The sign menu shows only those operators, in that order; `grid.filter()` and saved layouts using another
one are ignored with a console warning.

## Laravel packages

Two companion packages cover the backend side of a Laravel app:

| Package | What it does |
|---------|--------------|
| [laraccoon_datasource](https://github.com/fazzinipierluigi/laraccoon_datasource) | Server-side endpoint for `serverAdapter`: takes the request sent by the grid and applies filters (all Raccoon Tables operators, including `in`), multi-sort, pagination, global search and row grouping (counts and optional aggregations) to an Eloquent or Query Builder query, then returns the response format the grid expects. A field map acts as a whitelist of what the browser may filter, sort, group and search, with custom filters per field. Laravel 9–13. `composer require fazzinipierluigi/laraccoon_datasource` |
| [laraccoon_layouts](https://github.com/fazzinipierluigi/laraccoon_layouts) | Saves and manages grid layouts (`getLayout()` / `setLayout()`) per user in the database: save, save as, rename, copy, delete, default layout per user, public or private layouts shared by table key. Ships a Blade dropdown and a `RaccoonLayouts.attach(grid, { key })` script, plus HTTP routes inside your app's permissions. `composer require fazzinipierluigi/laraccoon-layouts` |

## Output formats

| File | Format | Use case |
|------|--------|---------|
| `raccoon-tables.esm.js` | ES module | Vite, webpack, Rollup |
| `raccoon-tables.cjs.js` | CommonJS | Node.js, Jest |
| `raccoon-tables.iife.js` | IIFE | `<script>` tag, CDN |
| `raccoon-tables.min.iife.js` | IIFE minified | Production CDN |
| `raccoon-tables.jquery.*.js` | ESM/CJS/IIFE | jQuery projects |
| `*.d.ts` / `*.d.cts` | TypeScript declarations | TypeScript projects |

## Installation

```bash
npm install raccoon-tables
```

## Quick start

```typescript
import { RaccoonGrid } from 'raccoon-tables';
import 'raccoon-tables/styles/raccoon-tables.css';

interface Employee {
  id: number;
  name: string;
  department: string;
  salary: number;
}

const grid = new RaccoonGrid<Employee>({
  columns: [
    { id: 'name',       index: 'name',       text: 'Name',       type: 'string', flex: 1 },
    { id: 'department', index: 'department', text: 'Department', type: 'string' },
    { id: 'salary',     index: 'salary',     text: 'Salary',     type: 'currency', currency: 'EUR' },
  ],
  data: [
    { id: 1, name: 'Alice', department: 'Engineering', salary: 95000 },
    { id: 2, name: 'Bob',   department: 'Marketing',   salary: 72000 },
  ],
  // No `height` → page-scroll mode (user scrolls the page, header sticks to top).
  // Pass `height: 400` to get a fixed-height container with an internal scrollbar instead.
  filterBar: true,
  pagination: { enabled: true, pageSize: 25, pageSizeOptions: [10, 25, 50, 100] },
});

grid.render('#my-grid');
```

## Server-side mode

> Using Laravel? [laraccoon_datasource](https://github.com/fazzinipierluigi/laraccoon_datasource) implements the server side of this protocol for Eloquent / Query Builder.

```typescript
const grid = new RaccoonGrid({
  columns: [...],
  height: 500,
  serverAdapter: {
    url: '/api/data',
    method: 'POST',
    // object, or a function evaluated on every request (e.g. fresh CSRF token)
    headers: () => ({ 'X-CSRF-Token': getCsrfToken() }),
    prepareRequest: (params) => ({
      // rename fields to match your API
      offset: params.start,
      count: params.limit,
      sortBy: params.sort?.[0]?.index,
      sortDir: params.sort?.[0]?.dir,
    }),
    parseResponse: (raw) => ({
      data: raw.items as RowData[],
      total: raw.totalCount as number,  // omit if your API has no total count
    }),
  },
  pagination: { enabled: true, pageSize: 50 },
});

grid.render('#my-grid');
```

## Responsive list mode

With `responsive` set, the grid shows a list of cards when its **container** (not the window) is narrower
than `breakpoint`, and goes back to the table when there is room. Filters, search, sort, groups, page and
selection are kept, and changing mode sends no data request. Without `responsive` nothing changes.
The server protocol is the same in both modes.

```typescript
import { RaccoonGrid, escapeHtml } from 'raccoon-tables';
import 'raccoon-tables/styles/raccoon-tables.css';

const grid = new RaccoonGrid({
  locale: 'it',
  theme: 'tabler',
  dark: 'attribute',
  checkboxColumn: true,
  searchBar: true,     // search field in the bar
  filterBar: true,     // "Filters" button (panel)
  rowGroupBar: true,   // "Group" button (panel)
  pagination: { enabled: true, pageSize: 25, pageSizeOptions: [25, 50, 100] },
  serverAdapter: {
    url: '/api/tickets',
    headers: () => ({ 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content }),
  },
  responsive: {
    breakpoint: 640,   // container width in px (default)
    mode: 'auto',      // 'auto' (default) | 'grid' | 'list'
    onItemClick: ({ item }) => { location.href = `/tickets/${item.id}`; },
  },
  columns: [
    { id: 'subject',  index: 'subject',    text: 'Subject',  flex: 2, minWidth: 200, responsive: { role: 'title' } },
    { id: 'code',     index: 'code',       text: 'Code',     width: 90,  responsive: { role: 'subtitle' } },
    { id: 'status',   index: 'status',     text: 'Status',   width: 110, responsive: { role: 'badge' } },
    { id: 'customer', index: 'customer',   text: 'Customer', width: 160, responsive: { priority: 1 } },
    { id: 'created',  index: 'created_at', text: 'Created',  type: 'date', width: 130, responsive: { priority: 2 } },
    { id: 'internal', index: 'internal',   text: 'Internal', responsive: { role: 'hidden' } },
    { id: 'actions',  text: '', width: 60, sortable: false, filterable: false, menuItems: false,
      responsive: { role: 'actions' },
      render: ({ item }) => `<button type="button" aria-label="Menu" data-id="${escapeHtml(item.id)}">⋮</button>` },
  ],
});
grid.render('#tickets');
```

- `grid.getDisplayMode()`, `grid.setDisplayMode('auto' | 'grid' | 'list')`, event `raccoon:displayModeChange`.
- Column roles: `title`, `subtitle`, `badge`, `meta` (default), `actions`, `hidden`. Without roles the first
  visible column is the title and the others are labelled values, three visible and the rest behind "Show more".
- `responsive.renderItem(item, grid)` draws the card yourself. **A returned string is inserted as unescaped
  HTML**: wrap every data value with `escapeHtml()`, or return an element.
- Opening a record with `onRowDblClick`? Double click does not exist on touch: set `onItemClick` too.
- In a flex or grid layout give the container `min-width: 0`, otherwise it cannot become narrow.

Details in [DOCUMENTATION.md § 24](./DOCUMENTATION.md#24-responsive-list-mode).

## jQuery

```html
<script src="jquery.min.js"></script>
<script src="raccoon-tables.jquery.iife.js"></script>
<script>
  // Init
  $('#grid').raccoonGrid({ columns: [...], data: [...] });

  // Call method
  $('#grid').raccoonGrid('setData', newData);

  // Get instance
  const grid = $('#grid').data('raccoonGrid');
</script>
```

## Internationalisation (i18n)

Built-in translations for **English** (default), **Italian**, **Spanish**, **French**, and **German**.
Pass `locale` in the config:

```typescript
const grid = new RaccoonGrid({
  locale: 'it',   // 'en' | 'it' | 'es' | 'fr' | 'de'
  columns: [...],
});
```

Override individual strings without replacing the whole locale:

```typescript
const grid = new RaccoonGrid({
  locale: 'en',
  localeOverride: { rowsPerPage: 'Items per page: ' },
  columns: [...],
});
```

### Adding a new locale (contributor guide)

1. Open `src/utils/i18n.ts`.
2. Copy the `en` entry inside `LOCALES` and paste it with your locale code as the key (e.g. `'pt'`).
3. Translate every string value. **All keys must be present** — TypeScript will error if any are missing.
4. The `pageInfo` value uses `{start}`, `{end}`, and `{total}` as placeholders — keep them exactly as-is.
5. Update the JSDoc comment at the top of the file (`Supported locales: ...`).
6. Run `npm run typecheck && npm run build` — both must pass with zero errors.
7. Add a demo entry in `demo/i18n.html` and open a PR. 🎉

## DOM Events

Every significant action dispatches a `CustomEvent` on `grid.el`, enabling zero-config subscriptions from external JavaScript:

```javascript
const grid = new RaccoonGrid({ ... });
grid.render('#my-grid');

// Fired once the grid is fully initialised
grid.el.addEventListener('raccoon:ready', (e) => console.log('ready', e.detail));

// Fired after data is loaded (client setData or server response)
grid.el.addEventListener('raccoon:dataLoaded', (e) => {
  console.log(`Loaded ${e.detail.total} rows from ${e.detail.source}`);
});

// Cancel a page change (e.g. unsaved-changes guard)
grid.el.addEventListener('raccoon:beforePageChange', (e) => {
  if (hasUnsavedChanges()) e.preventDefault();
});
```

Events also **bubble** up the DOM so you can listen on any ancestor.

| Cancellable | Events |
|-------------|--------|
| No  | `raccoon:ready`, `raccoon:dataLoaded`, `raccoon:refresh`, `raccoon:pageChange`, `raccoon:sort`, `raccoon:filter`, `raccoon:selectionChange`, `raccoon:columnResize`, `raccoon:columnMove`, `raccoon:columnVisibility`, `raccoon:columnPin`, `raccoon:rowGroupChange`, `raccoon:displayModeChange` |
| **Yes** | `raccoon:beforePageChange`, `raccoon:beforeSort`, `raccoon:beforeFilter` |

Full event reference and TypeScript types in [DOCUMENTATION.md § 8b](./DOCUMENTATION.md).

## Build

```bash
npm run build        # full build → dist/
npm run build:watch  # watch mode
npm run typecheck    # tsc --noEmit
```

## Demo

Run `npm run build` first, then open `demo/index.html` in a browser (no server needed, uses the IIFE build from `dist/`).  
See `demo/` for individual feature examples:

| File | What it demonstrates |
|------|---------------------|
| `demo/index.html` | Full-featured grid with all options |
| `demo/client-side.html` | Client-side data, sort, filter, pagination |
| `demo/server-side.html` | Server-side mode with mock fetch; multi-select lookup filter (`in`), dynamic CSRF header, saved views with `setLayout` (one request) |
| `demo/row-grouping.html` | Row grouping, expand/collapse, aggregations |
| `demo/selection.html` | Row checkbox + cell range selection |
| `demo/column-features.html` | Column resize (`nextColumn` / `widget` modes), drag, hide, column groups, action column, multi-select lookup, HTML escaping |
| `demo/themes.html` | Theme switcher: Raccoon, Material, Fluent, Tabler; host-driven scheme (`dark: 'attribute'`, Tabler `--tblr-*` variables); `themeVars` live customiser |
| `demo/layout.html` | Save / restore layout, presets |
| `demo/i18n.html` | Internationalisation — switch locale at runtime |
| `demo/page-scroll.html` | Page-scroll mode (default) — no fixed height, page scrolls |
| `demo/responsive.html` | Responsive list mode with a simulated server: themes, dark scheme, languages, page or box scroll |

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

> **2.0.0 has breaking changes** (default HTML escaping, `format` returns plain text, `nextColumn` resizing
> by default, Tabler theme restyled). Upgrading from 1.x: follow the [migration guide](MIGRATION.md).

## License

MIT
