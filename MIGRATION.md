# Migrating from 1.x to 2.0

Raccoon Tables 2.0 makes cell rendering safe by default, aligns column resizing with DevExtreme
DataGrid and lets the color scheme follow the host page. Most grids upgrade without changes; this guide
lists everything that can behave differently, how to spot it in your code and what to change.

| # | Change | Who is affected | Effort |
|---|--------|-----------------|--------|
| 1 | [`format` output is HTML-escaped](#1-format-returns-plain-text) | Columns whose `format` returns markup | Move to `render` |
| 2 | [All cell values are escaped; `render` / `summaryRenderer` are the only HTML entry points](#2-review-render-and-summaryrenderer) | Everyone using `render` / `summaryRenderer` with data values | Audit |
| 3 | [Column resizing defaults to `nextColumn`](#3-column-resizing-defaults-to-nextcolumn) | Grids with user-resizable columns | One option |
| 4 | [Column stretching and `col.width`](#4-column-stretching-and-colwidth) | Code that reads `col.width` or relies on 1.x stretching | Usually none |
| 5 | [`setLayout()` in server mode applies sort / filters / groups](#5-setlayout-in-server-mode) | Server-mode grids that restore views | Remove workarounds |
| 6 | [`raccoon:columnResize` may fire twice](#6-raccooncolumnresize-may-fire-twice) | Listeners persisting widths | Usually none |
| 7 | [Tabler theme restyled for Tabler 1.8 and follows the host](#7-tabler-theme-restyled-for-tabler-18-and-follows-the-host) | Everyone using `theme: 'tabler'` | Visual check |
| 8 | [Dark-mode CSS selectors](#8-dark-mode-css-selectors-and-tokens) | Custom CSS overriding `.rt-dark` / `.rt-light` / loading overlay | Check overrides |
| 9 | [`RaccoonLocale` has new keys](#9-raccoonlocale-has-new-keys-typescript) | TypeScript code building a **full** locale object | Add 8 keys |
| 10 | [Smaller behaviour changes](#10-smaller-behaviour-changes) | Edge cases | — |

---

## 1. `format` returns plain text

In 1.x the string returned by `column.format` was inserted with `innerHTML`. In 2.0 it is
**HTML-escaped**: `format` is for text only.

**Find it:** search for `format:` callbacks that return tags (`<`), entities (`&nbsp;`, `&euro;`) or
call helpers that build markup.

**Fix:** move markup to `render`, escaping the data you interpolate.

```js
// 1.x — HTML in format (now shown as literal text)
{ index: 'status', format: ({ value }) => `<span class="badge">${value}</span>` }

// 2.0 — markup belongs in render; escape the data
import { escapeHtml } from 'raccoon-tables';            // IIFE: RaccoonTables.escapeHtml
{ index: 'status', render: ({ value }) => `<span class="badge">${escapeHtml(value)}</span>` }
```

Text-only formatters need no change: `format: ({ value }) => value + ' kg'` behaves as before (and is now
safe even if `value` contains `<`). Use real characters instead of entities (`'\u00a0'`, `'€'`).

## 2. Review `render` and `summaryRenderer`

Plain values, typed values (number, currency, date, datetime — including unparseable values shown as-is)
and values written with `setById()` are now escaped. `render` and `summaryRenderer` are unchanged — their
output is still inserted as raw HTML — but they are now the **only** way HTML enters the grid, and
escaping inside them is your responsibility.

**Action:** audit every `render` / `summaryRenderer` that interpolates data and wrap the values with
`escapeHtml()`. A product name or description containing `<img src=x onerror=…>` would otherwise run
script in the browser.

```js
// unsafe
render: ({ value }) => `<b>${value}</b>`
// safe
render: ({ value }) => `<b>${escapeHtml(value)}</b>`
```

Use `encodeURIComponent()` for values placed in URLs (`href`, `src`).

## 3. Column resizing defaults to `nextColumn`

2.0 uses DevExtreme's model, selected with the new `columnResizingMode` option:

| Mode | Dragging a border… |
|------|--------------------|
| `'nextColumn'` **(default)** | moves width between the column and the next one; the total width stays the same, the grid always fills its container, the last column has no handle |
| `'widget'` | changes only the dragged column; the table gets wider/narrower (horizontal scroll when it overflows) |

In 1.x a resize changed one column and the table width, and then every column was rescaled on release
(the "jump" this release fixes).

**To keep "resize one column, the table width follows":**

```js
new RaccoonGrid({ columnResizingMode: 'widget', /* … */ });
```

In `widget` mode columns are **not stretched** to fill the container. If you want the grid to stay full
width in that mode, give one column `flex: 1` so it absorbs the free space.

`minWidth` on a column is now honoured during resizing (default 20 px).

## 4. Column stretching and `col.width`

When no column has `flex`, in `nextColumn` mode fixed columns are stretched proportionally to fill the
grid (as 1.x did). The stretch is now computed from the **declared** widths, so it never compounds over
window resizes. Consequences:

- `column.width` (on `grid.visibleColumns` / `grid.columnsById`) is the **rendered** width — as before.
  `getLayout()` still saves rendered widths.
- `setColumnWidth(id, w)` sets an exact width, clamped to `minWidth`, and turns a `flex` column into a
  fixed one. The other columns keep their current width.
- A `flex` column touched by a user resize becomes fixed at its current width.

No change is needed unless your code computed widths assuming 1.x's repeated rescaling.

## 5. `setLayout()` in server mode

In 1.x, `setLayout()` in server mode restored only the column part and silently ignored sort, filters and
row groups. In 2.0 it applies them as request state and sends **exactly one** request (pending debounced
requests are cancelled).

**Action:** remove workarounds such as calling `grid.sort()` / `grid.filter()` after `setLayout()` — they
now cause extra requests. To open a grid directly on a saved view, pass it at construction time so the
initial request already carries it:

```js
new RaccoonGrid({ serverAdapter: { url: '/api/rows' }, layout: savedView, /* … */ }).render('#grid');
```

Your server must handle every sign that can be restored, including `in` with an array value (see
[SERVER-API.md](SERVER-API.md)).

## 6. `raccoon:columnResize` may fire twice

The event fires on release **once per changed column**: two events in `nextColumn` mode (the dragged
column and its neighbour). Listeners that persist `{ columnId, width }` per column keep working; listeners
that assume a single event per drag should be reviewed. `onColumnResize` (called while dragging) still
reports only the dragged column.

## 7. Tabler theme restyled for Tabler 1.8 and follows the host

The `tabler` theme now matches Tabler 1.8's `.table` and dropdowns. Visible differences from 1.x:

- neutral gray palette (Tabler 1.6+) instead of the blue-tinted one; primary `#066fd1`;
- header: 12px, weight 500, uppercase, `letter-spacing: 0.04em`, muted text color;
- no vertical cell borders; lighter translucent horizontal borders; 0.75rem horizontal cell padding;
- system font stack (Tabler's `--tblr-font-sans-serif`) instead of Inter, 6px radius;
- column menu / filter lists like `.dropdown-menu` (no border, shadow, 11rem min width);
- focus shown as a 2px outline (Tabler 1.6+ focus ring).

It also reads Tabler's CSS variables (`--tblr-bg-surface`, `--tblr-body-color`,
`--tblr-border-color-translucent`, `--tblr-primary`, `--tblr-font-sans-serif`, …, see
[DOCUMENTATION.md](DOCUMENTATION.md#tabler-theme-on-a-tabler-page)). On a page that loads Tabler the grid
adopts the host palette, font, radius and `data-bs-theme` light/dark — usually what you want.

**To keep a fixed palette on a Tabler page:** force the scheme with `dark: false` / `dark: true` (built-in
Tabler 1.8 palette), or override individual tokens with `themeVars`. To restore 1.x looks (e.g. vertical
borders, Inter), add CSS on `.rt-wrap.rt-theme-tabler` (e.g. `.rt-cell { border-right-color: var(--rt-color-border) }`).

## 8. Dark-mode CSS selectors and tokens

Only relevant if you override the library CSS:

- Explicit dark/light rules of the default theme moved from `.rt-wrap.rt-dark:not(…)` to
  `.rt-dark:not(.rt-theme-material):not(.rt-theme-fluent):not(.rt-theme-tabler)` (same for `.rt-light`)
  so they also reach popups (column menu, filter lists, date picker). Selectors written against the old
  ones may need more specificity.
- `--rt-loading-overlay-bg` is now a token set on `:root` and by each scheme block (the element-level
  `@media` rule on `.rt-loading` is gone). New token `--rt-pinned-shadow` replaces the pinned-column
  shadow `@media` rule. Override them via `themeVars` or on `.rt-wrap`.
- New: `dark: 'attribute'` (+ `darkAttribute`, default `data-bs-theme`) to follow the host page's
  switch instead of the OS.

## 9. `RaccoonLocale` has new keys (TypeScript)

If you build a **complete** `RaccoonLocale` object (typed), add the new keys or it will not compile.
`localeOverride` with a partial object is unaffected; missing keys fall back to the selected locale.

```ts
filterSelectedCount: '{count} selected',
columnMenu: 'Column menu',
selectRow: 'Select row',
selectAllRows: 'Select all rows',
firstPageLabel: 'First page',
prevPageLabel: 'Previous page',
nextPageLabel: 'Next page',
lastPageLabel: 'Last page',
```

## 10. Smaller behaviour changes

- Pagination buttons now have `type="button"`: inside a `<form>` they no longer submit it.
- Grid elements carry ARIA roles/attributes (`role="grid"`, `row`, `gridcell`, `columnheader`,
  `aria-sort`, …). Tests or CSS that select by exact attribute sets may need updating.
- In server mode, filtering a column with an empty value or empty array removes its filter instead of
  sending an empty one.
- A stale server response no longer overwrites the state of a newer request.
- After a resize released outside the header, the next click is no longer swallowed.

---

## Upgrade checklist

1. `npm install raccoon-tables@^2`
2. Search for `format:` returning markup → move to `render` with `escapeHtml()` (§1).
3. Audit `render` / `summaryRenderer` for unescaped data (§2).
4. Decide the resizing mode: keep the default or set `columnResizingMode: 'widget'` (§3).
5. Server mode: drop post-`setLayout()` workarounds; consider `config.layout` (§5); make sure the server
   handles `in` with arrays.
6. `theme: 'tabler'`: check the new look; on Tabler pages it now matches the host theme (§7).
7. TypeScript: add the new keys to full `RaccoonLocale` objects (§9).
8. Run your tests.
