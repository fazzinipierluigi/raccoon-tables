// ============================================================================
// Raccoon Tables - Core Type Definitions
// ============================================================================

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** A single row of data (arbitrary key-value pairs). */
export type RowData = Record<string, unknown>;

/** Internal item: raw row data + internal bookkeeping fields prefixed `$`. */
export interface GridItem extends RowData {
  id: string;
  rowIndex?: number;
  originalRowIndex?: number;
  $rowGroupValue?: string;
  $rowDisplayGroupValue?: string;
  $groupLevel?: number;
  $isGroupRow?: boolean;
  $hasChildrenGroups?: boolean;
  $selected?: boolean;
  $agValues?: Record<string, unknown>;
  amount?: number;
  childrenAmount?: number;
  expanded?: boolean;
  selectedStatus?: 'full' | 'partly' | false;
}

// ---------------------------------------------------------------------------
// Column types
// ---------------------------------------------------------------------------

/** Column value type. Controls sort algorithm, filter operators, and default render. */
export type ColumnType = 'string' | 'number' | 'boolean' | 'currency' | 'date' | 'datetime' | 'order';

/** Color scheme mode: forced dark/light, OS-driven (undefined) or host-attribute driven. */
export type DarkMode = boolean | 'attribute';

/** Sort direction. */
export type SortDir = 'ASC' | 'DESC';

/** How the grid is displayed: a table, or a touch-first list of cards. */
export type DisplayMode = 'grid' | 'list';

/** Display mode setting: `'auto'` chooses by the width of the container. */
export type DisplayModeSetting = 'auto' | DisplayMode;

/** Filter operator. 15 supported operators. */
export type FilterSign =
  | '='      // contains (default)
  | '!='     // not contains
  | '=='     // equals (strict); for date/datetime: same calendar day
  | '!=='    // not equals (strict); for date/datetime: different calendar day
  | '>'      // greater than; for date/datetime: strictly after
  | '<'      // less than; for date/datetime: strictly before
  | '>='     // greater than or equal; for date/datetime: same day or after
  | '<='     // less than or equal; for date/datetime: same day or before
  | 'a_'     // starts with
  | '_a'     // ends with
  | 'regex'  // regular expression
  | 'empty'  // value is empty/null/undefined
  | '!empty' // value is not empty
  | '+'      // positive number
  | '-'      // negative number
  | 'in'     // value is in list
  | 'T'      // boolean true
  | 'F';     // boolean false

/** Aggregation function for row grouping. */
export type AggregationFn = 'sum' | 'avg' | 'min' | 'max' | ((values: number[]) => number);

/** A single option in a lookup (dropdown) filter. */
export interface LookupOption {
  value: unknown;
  name: string;
}

/**
 * Lookup (dropdown) filter configuration for a column.
 * When set, the filter bar shows a `<select>` instead of a text input.
 * Single-select uses exact-match (`==`); `multiple: true` uses `in` with an array value.
 *
 * Supply either `options` (static array) or `url` (AJAX).
 */
export interface LookupConfig {
  /** Static list of options. Mutually exclusive with `url`. */
  options?: LookupOption[];
  /**
   * AJAX URL. The response must be either:
   *   - `Array<{value, name}>` — a flat array
   *   - `{data: Array<{value, name}>}` — wrapped in a `data` key
   *   - `{data: Array<{[valueField], [nameField]}>}` — custom field names
   */
  url?: string;
  /** Property name on each AJAX record to use as the filter value. Default: `"value"`. */
  valueField?: string;
  /** Property name on each AJAX record to use as the display label. Default: `"name"`. */
  nameField?: string;
  /** Extra query params appended to the AJAX URL. */
  params?: Record<string, string>;
  /**
   * Allow selecting several options. The filter bar shows a checkbox list and the
   * grid applies an `in` filter whose value is the array of selected option values.
   * In server mode the request carries `{ index, sign: 'in', value: [...] }`.
   */
  multiple?: boolean;
}

/** Row group sort order. */
export type RowGroupSort = 'asc-string' | 'desc-string' | 'asc-amount' | 'desc-amount';

// ---------------------------------------------------------------------------
// Callback parameter types
// ---------------------------------------------------------------------------

/** Parameters passed to cell render/format/style/cls callbacks. */
export interface CellParams<T extends RowData = RowData> {
  value: unknown;
  item: GridItem & Partial<T>;
  column: ColumnDef<T>;
  rowIndex: number;
  grid?: RaccoonGrid<T>;
  currency?: string;
  minDecimal?: number;
  maxDecimal?: number;
}

/** Parameters for row-level style/cls callbacks. */
export interface RowParams<T extends RowData = RowData> {
  rowIndex: number;
  item: GridItem & Partial<T>;
}

/** Parameters for row click/dblclick callbacks. */
export interface RowClickParams<T extends RowData = RowData> {
  event: MouseEvent;
  item: GridItem & Partial<T>;
  rowIndex: number;
  grid: RaccoonGrid<T>;
}

/** Parameters for cell click callback. */
export interface CellClickParams<T extends RowData = RowData> {
  event: MouseEvent;
  item: GridItem & Partial<T>;
  column: ColumnDef<T>;
  rowIndex: number;
  grid: RaccoonGrid<T>;
}

/** Parameters for row selection change callback. */
export interface RowSelectionChangeParams<T extends RowData = RowData> {
  selected: Array<GridItem & Partial<T>>;
  deselected: Array<GridItem & Partial<T>>;
  all: Array<GridItem & Partial<T>>;
}

/** Parameters for column show/hide/reorder callback. */
export interface ColumnChangeParams<T extends RowData = RowData> {
  columns: ColumnDef<T>[];
}

/** Parameters for column resize callback. */
export interface ColumnResizeParams<T extends RowData = RowData> {
  column: ColumnDef<T>;
  width: number;
}

// ---------------------------------------------------------------------------
// Column definition
// ---------------------------------------------------------------------------

/** Multi-level column group (spans several columns). */
export interface ColumnGroup {
  /** Group header label. */
  text?: string;
  /** Column IDs that belong to this group. */
  columns: string[];
  /** Extra CSS class on the group header cell. */
  cls?: string;
}

/** Per-column aggregation config. */
export interface Aggregation {
  /** Column data index. */
  index: string;
  /** Aggregation function. */
  fn: AggregationFn;
}

/**
 * Column definition. Generic over row data type T.
 * All fields are optional; at minimum you need `index` or `render`.
 */
export interface ColumnDef<T extends RowData = RowData> {
  // ---- Identity ----
  /** Unique column ID. Auto-generated if omitted. */
  id: string;
  /** Data property key. Maps to `item[index]`. */
  index?: string;
  /** Header display text. Falls back to capitalized `index`. */
  text?: string;
  /** Alias for `text`. */
  title?: string;

  // ---- Type ----
  /** Value type. Drives sort algorithm and default cell renderer. */
  type?: ColumnType;

  // ---- Size ----
  /** Column width in pixels. */
  width?: number;
  /** Minimum column width during resize. Default: 20. */
  minWidth?: number;
  /**
   * Flex grow value. When set, column claims proportional share of remaining width.
   * `flex: 1` and `flex: 2` give 1:2 ratio.
   */
  flex?: number | true;

  // ---- Visibility ----
  /** Start hidden. */
  hidden?: boolean;
  /**
   * Whether the user can hide this column. Default: true.
   * With `false`: no "Hide column" menu item, `hideColumn(id)` does nothing (console warning) and a
   * layout (`config.layout` / `setLayout()`) marking it `hidden: true` is ignored for this column.
   * A column declared with `hidden: true` still starts hidden and can be shown.
   */
  hideable?: boolean;
  /** Pin column to left or right edge. Pinned-left columns are sorted first; pinned-right last. */
  pinned?: 'left' | 'right';

  // ---- Behaviour ----
  /** Allow sort by clicking header. Default: true. */
  sortable?: boolean;
  /** Allow filter field in filter bar. Default: true. */
  filterable?: boolean;
  /** Allow column resize handle. Default: true. */
  resizable?: boolean;
  /** Allow column drag-reorder. Default: true. */
  draggable?: boolean;
  /**
   * Whether the user can group rows by this column (needs `rowGroupBar` for the UI). Default: true.
   * With `false`: no "Group by" menu item, the header cannot be dropped on the group bar, and
   * `config.rowGroups`, `reConfigRowGroups()` and layouts drop this column's index (console warning).
   */
  groupable?: boolean;
  /** Show column header context menu. Default: true. Pass `false` to disable. */
  menuItems?: boolean;
  // ---- Style ----
  /** Extra CSS class(es) on the header cell. */
  cls?: string;
  /** Cell horizontal text alignment. */
  align?: 'left' | 'center' | 'right';

  // ---- Currency ----
  /** ISO currency code (for type='currency'). */
  currency?: string;
  /** Minimum fraction digits (for type='currency' and format). */
  minDecimal?: number;
  /** Maximum fraction digits. */
  maxDecimal?: number;

  // ---- Filter ----
  /** Input placeholder in filter bar. */
  filterPlaceholder?: string;
  /**
   * Operators offered by this column's filter (sign menu), in this order. Overrides
   * `config.defaultFilterSigns`. Operators not listed are refused: `grid.filter()` and saved
   * layouts using them are ignored with a console warning. Not applied to boolean and lookup
   * columns (they have no sign menu). Default: all operators of the column type.
   */
  filterSigns?: FilterSign[];
  /**
   * Lookup (dropdown) filter. Replaces the text input with a `<select>`.
   * Useful for foreign-key columns: lets users pick a related record by name
   * while filtering by the stored ID value.
   * Always performs exact-match (`==`) comparison.
   */
  filterLookup?: LookupConfig;

  // ---- List display mode ----
  /** Place of this column in the cards of the `list` display mode. */
  responsive?: ColumnResponsive;

  // ---- Row grouping ----
  /** Mark this column as a row group column. */
  rowGroup?: boolean;
  /** Use a pre-built data index for faster string sorting. */
  dataIndex?: boolean;

  // ---- Callbacks ----
  /**
   * Custom cell renderer. Returns an HTML string that is inserted **unescaped**.
   *
   * ⚠ Security: escaping is the responsibility of whoever writes this callback.
   * Wrap every data value with `escapeHtml()` (exported by the package) before
   * concatenating it into markup, or untrusted data can execute script.
   */
  render?: (params: CellParams<T>) => string;
  /**
   * Value formatter. Returns **plain text**: the grid HTML-escapes the result.
   * Overrides default type formatting. Use `render` if you need markup.
   */
  format?: (params: CellParams<T>) => string;
  /**
   * Custom summary/aggregation renderer for group rows. Returns an HTML string
   * that is inserted **unescaped** — escaping is the responsibility of whoever
   * writes this callback (see `render`).
   */
  summaryRenderer?: (params: CellParams<T>) => string;
  /** Custom value getter. Return the raw value used for sorting, filtering, and display. */
  getter?: (params: Pick<CellParams<T>, 'item' | 'column'>) => unknown;
  /** Custom value setter. Called on cell edit commit. */
  setter?: (params: Pick<CellParams<T>, 'item' | 'column'> & { value: unknown }) => void;
  /** Dynamic cell CSS class string. */
  cellCls?: (params: CellParams<T>) => string;
  /** Conditional cell CSS classes. Key=className, value=predicate. */
  cellClsRules?: Record<string, (params: CellParams<T>) => boolean>;
  /** Dynamic cell inline style. */
  cellStyle?: (params: CellParams<T>) => Record<string, string>;
  /** Allow cell content to overflow its boundaries (e.g. for action dropdowns). */
  cellOverflow?: boolean;

  // ---- Internal (do not set) ----
  sort?: SortDir;
  /**
   * Declared width the layout is computed from (internal). `width` is the rendered
   * width, which may be stretched to fill the grid; keeping the two apart stops
   * repeated layouts from compounding the stretch.
   */
  $baseWidth?: number;
}

// ---------------------------------------------------------------------------
// Layout snapshot
// ---------------------------------------------------------------------------

/** Per-column state captured in a layout snapshot. */
export interface GridColumnLayout {
  id: string;
  hidden?: boolean;
  width?: number;
  pinned?: 'left' | 'right';
}

/** Serializable snapshot of the full grid layout. Use with getLayout() / setLayout(). */
export interface GridLayout {
  /** Column order, visibility, width, and pin state. Columns appear in display order. */
  columns: GridColumnLayout[];
  /** Active sort configuration. Undefined = no active sort. */
  sort?: Array<{ columnId: string; dir: SortDir }>;
  /** Active filters. Undefined = no active filters. */
  filters?: Array<{ columnId: string; value: unknown; sign: FilterSign }>;
  /** Pagination state (only meaningful when pagination is enabled). */
  pagination?: { page: number; pageSize: number };
  /** Active row groups (column indexes). Undefined = no grouping. */
  rowGroups?: string[];
}

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

export interface PaginationConfig {
  enabled: boolean;
  /** Rows per page. Default: 50. */
  pageSize?: number;
  /** Available page size options shown in the selector. */
  pageSizeOptions?: number[];
  /** Initial page (1-based). Default: 1. */
  page?: number;
  /** Position of the pagination bar. Default: 'bottom'. */
  position?: 'bottom' | 'top' | 'both';
}

// ---------------------------------------------------------------------------
// Server-side adapter
// ---------------------------------------------------------------------------

/**
 * Normalized parameters sent to the server on every interaction.
 * All paging/sort/filter/group state is captured here.
 */
export interface ServerRequestParams {
  /** Offset of the first row (0-based). */
  start: number;
  /** Number of rows to fetch. */
  limit: number;
  /** Current page number (1-based). */
  page?: number;
  /** Rows per page. */
  pageSize?: number;
  /** Active sort columns. */
  sort?: Array<{ index: string; dir: SortDir }>;
  /** Active filters. */
  filters?: Array<{ index: string; value: unknown; sign: FilterSign }>;
  /** Active row groups (column indexes). */
  rowGroups?: string[];
  /** Global search string. */
  globalSearch?: string;
}

/** Expected shape of a server response. */
export interface ServerResponse {
  /** Page of data rows. */
  data: RowData[];
  /**
   * Total rows matching current filters (used for pagination).
   * Omit or set to a negative value when the total is unknown — the grid will
   * enable the Next button unconditionally and omit the "of N" info text.
   */
  total?: number;
  /** Optional server-computed group summaries. */
  groups?: Record<string, { amount: number; agValues?: Record<string, unknown> }>;
}

/** Configuration for the built-in AJAX adapter. */
export interface ServerAdapterConfig {
  /** Endpoint URL. */
  url: string;
  /** HTTP method. Default: 'POST'. */
  method?: 'GET' | 'POST';
  /**
   * HTTP headers merged into every request.
   * Either a fixed object, or a function called **on every request** (sync or async) —
   * use the function form for values that change, e.g. a CSRF token read from a
   * cookie or `<meta>` tag at request time.
   */
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
  /**
   * Transform outgoing params before they are sent.
   * Useful for renaming fields to match your API schema.
   */
  prepareRequest?: (params: ServerRequestParams) => Record<string, unknown>;
  /**
   * Transform raw response into `ServerResponse`.
   * Useful when your API returns data in a non-standard shape.
   */
  parseResponse?: (raw: Record<string, unknown>) => ServerResponse;
  /** Debounce delay in ms before firing after user input. Default: 300. */
  debounceMs?: number;
  /** Fetch credentials mode. Default: 'same-origin'. */
  credentials?: RequestCredentials;
  /** Error handler. */
  onError?: (err: Error) => void;
}

// ---------------------------------------------------------------------------
// Theme customisation
// ---------------------------------------------------------------------------

/**
 * CSS custom property overrides for the grid.
 *
 * Keys are exact CSS variable names (`--rt-*`). Any key supplied here is
 * applied as an inline style on the root `.rt-wrap` element, so it wins over
 * both `:root` defaults and the active theme block.
 *
 * Use this to extend an existing theme (override just a few tokens) or to
 * build a fully custom theme (override all tokens while omitting `config.theme`).
 *
 * The index signature `[key: string]` allows arbitrary CSS custom properties
 * beyond the known `--rt-*` set — useful for referencing grid variables from
 * your own CSS.
 */
export interface ThemeVars {
  '--rt-font-family'?: string;
  '--rt-font-size'?: string;
  '--rt-line-height'?: string;
  '--rt-color-bg'?: string;
  '--rt-color-bg-alt'?: string;
  '--rt-color-bg-header'?: string;
  '--rt-color-bg-group'?: string;
  '--rt-color-bg-selected'?: string;
  '--rt-color-bg-hover'?: string;
  '--rt-color-bg-menu'?: string;
  '--rt-color-border'?: string;
  '--rt-color-border-focus'?: string;
  '--rt-color-text'?: string;
  '--rt-color-text-secondary'?: string;
  '--rt-color-text-header'?: string;
  '--rt-color-text-group'?: string;
  '--rt-color-primary'?: string;
  '--rt-color-primary-hover'?: string;
  /** Text on a primary-coloured button. Default: #fff (dark in the Material and Fluent dark schemes). */
  '--rt-color-on-primary'?: string;
  '--rt-color-danger'?: string;
  '--rt-row-height'?: string;
  '--rt-header-height'?: string;
  '--rt-border-radius'?: string;
  '--rt-transition'?: string;
  '--rt-scrollbar-width'?: string;
  '--rt-shadow-menu'?: string;
  '--rt-sort-indicator-color'?: string;
  '--rt-filter-active-color'?: string;
  '--rt-cell-selected-bg'?: string;
  '--rt-cell-selected-border'?: string;
  '--rt-loading-overlay-bg'?: string;
  /** List mode: space kept free above the sticky bar, e.g. for a fixed page header. Default: 0px. */
  '--rt-list-sticky-top'?: string;
  [key: string]: string | undefined;
}

// ---------------------------------------------------------------------------
// List display mode
// ---------------------------------------------------------------------------

/** Place of a column in the cards of the `list` display mode. */
export interface ColumnResponsive {
  /**
   * - `title`: main text. Default: the first visible column without a role.
   * - `subtitle`: secondary text below the title.
   * - `badge`: short status next to the title.
   * - `meta`: labelled value (default for the other columns). The first three are always visible,
   *   the rest is behind "Show more".
   * - `actions`: buttons / menu at the end of the card.
   * - `hidden`: not in the card, still available in filters, sort and groups.
   */
  role?: 'title' | 'subtitle' | 'badge' | 'meta' | 'actions' | 'hidden';
  /** Show the column name before a `meta` value. Default: true. */
  label?: boolean;
  /** Order of the `meta` values: lower first. Columns without a priority follow, in column order. */
  priority?: number;
}

/** Settings of the `list` display mode. */
export interface ResponsiveConfig<T extends RowData = RowData> {
  /**
   * Container width (px) below which `'auto'` shows the list. Default: 640.
   * The table comes back at `breakpoint + 24`, so a scrollbar appearing cannot flip the mode.
   */
  breakpoint?: number;
  /** `'auto'` (default) follows the container width; `'grid'` / `'list'` force a mode. */
  mode?: DisplayModeSetting;
  /**
   * Custom content of a card. Replaces everything but the selection checkbox.
   *
   * ⚠ Security: a returned string is inserted as HTML **unescaped**, like `column.render`.
   * Wrap every data value with `escapeHtml()`, or return an element.
   */
  renderItem?: (item: GridItem & Partial<T>, grid: RaccoonGrid<T>) => string | HTMLElement;
  /**
   * Tap / click / Enter on a card, never fired by links, buttons and fields inside it.
   * Default: `onRowClick`; when both are set, only this one is called in list mode.
   */
  onItemClick?: (params: RowClickParams<T>) => void;
}

// ---------------------------------------------------------------------------
// Grid configuration
// ---------------------------------------------------------------------------

/**
 * Top-level configuration object passed to `new RaccoonGrid(config)`.
 * Generic over row data shape T.
 */
export interface GridConfig<T extends RowData = RowData> {
  // ---- Data ----
  /** Initial client-side data. Ignored in server mode. */
  data?: T[];
  /** Column definitions. Required. */
  columns: ColumnDef<T>[];

  // ---- Dimensions ----
  /** Grid height in pixels. */
  height?: number;
  /** Grid width in pixels. */
  width?: number;
  /** Body row height in pixels. Default: 32. */
  rowHeight?: number;
  /** Default column width in pixels. Default: 100. */
  defaultColumnWidth?: number;

  // ---- Appearance ----
  /** Visual theme. Default: 'raccoon'. */
  theme?: 'raccoon' | 'material' | 'fluent' | 'tabler';
  /**
   * Color scheme.
   * - `undefined` (default): follow the OS (`prefers-color-scheme`). With
   *   `theme: 'tabler'` on a page that loads Tabler, follows the host's Tabler variables.
   * - `true` / `false`: force dark / light; always wins over the media query.
   * - `'attribute'`: follow an attribute on the nearest ancestor that has it (or `<html>`),
   *   e.g. `data-bs-theme="dark"`. Changes are observed live. See `darkAttribute`.
   */
  dark?: DarkMode;
  /**
   * Attribute read when `dark: 'attribute'`. The grid is dark when its value is `"dark"`,
   * light otherwise. Default: `'data-bs-theme'`.
   */
  darkAttribute?: string;
  /**
   * Initial layout (saved view), applied during render() exactly like setLayout().
   * In server mode the first request already carries its sort/filters/groups/page,
   * so no extra request is made.
   */
  layout?: GridLayout;
  /** Accessible name for the grid (`aria-label` on the root element, which has role="grid"). */
  ariaLabel?: string;
  /** Extra CSS class(es) on the root element. */
  cls?: string;
  /** Inline style applied to the root element. */
  style?: Record<string, string>;
  /**
   * CSS custom property overrides. Applied as inline styles on `.rt-wrap`,
   * so they win over any theme. Override a handful of tokens to extend a
   * theme, or set all of them to build a fully custom theme.
   * See `ThemeVars` for the full list of known token names.
   */
  themeVars?: ThemeVars;

  /**
   * Show a touch-first list of cards instead of the table when the container is narrow.
   * Not set: always a table. `{}` enables it with the defaults.
   */
  responsive?: ResponsiveConfig<T>;

  // ---- Header ----
  /** Multi-level column group spans shown above the header row. */
  columnGroups?: ColumnGroup[];
  /** Show filter input row below the header. Default: false. */
  filterBar?: boolean;
  /** Debounce ms for filter bar typing. Default: 300. */
  filterDebounceMs?: number;
  /**
   * Allowed filter operators for every column without its own `filterSigns`, in menu order.
   * A column's menu shows the operators of its type that are in this list, so list the ones of
   * every type you use (e.g. `'>'`, `'<'` for numbers and dates). Default: all operators.
   * Example — everything but regex:
   * `['=', '!=', '==', '!==', 'a_', '_a', '>', '<', '>=', '<=', '+', '-', 'empty', '!empty']`
   */
  defaultFilterSigns?: FilterSign[];

  // ---- Row grouping ----
  /** Column indexes to group by initially. */
  rowGroups?: string[];
  /** Expanded groups. Pass `true` to expand all. */
  rowGroupExpanded?: string[] | boolean | ((group: string) => boolean);
  /** Default group sort. Default: 'desc-amount'. */
  defaultRowGroupSort?: RowGroupSort;
  /** Show the drag-to-group bar above the header. Default: false. */
  rowGroupBar?: boolean;
  /** Empty row group bar placeholder text. */
  rowGroupBarText?: string;
  /** Aggregation definitions for row group rows. */
  aggregations?: Aggregation[];

  // ---- Global search ----
  /** Show global search bar above the header. Default: false. */
  searchBar?: boolean;
  /** Search input placeholder. Default: 'Search...'. */
  searchBarPlaceholder?: string;
  /** Debounce ms for global search. Default: 300. */
  searchDebounceMs?: number;

  // ---- Pagination ----
  /** Pagination config. Pass `true` for defaults. */
  pagination?: PaginationConfig;

  // ---- Server mode ----
  /** Server adapter config. When set, client-side sort/filter are disabled. */
  serverAdapter?: ServerAdapterConfig;

  // ---- Selection ----
  /** Show a leading checkbox column for row selection. Default: false. */
  checkboxColumn?: boolean;
  /** Enable cell range selection (click drag). Default: false. */
  cellSelection?: boolean;

  // ---- Column features ----
  /** Allow column resize. Default: true. */
  columnResize?: boolean;
  /**
   * How dragging a column border behaves (same model as DevExtreme DataGrid):
   * - `'nextColumn'` (default): width moves between the column and the next one; the
   *   total stays the same and the grid always fills its container. The last column has
   *   no resize handle.
   * - `'widget'`: only the dragged column changes; the table gets wider or narrower
   *   (horizontal scroll when it overflows). Columns are not stretched to fill.
   */
  columnResizingMode?: 'nextColumn' | 'widget';
  /** Allow column drag-reorder. Default: true. */
  columnDrag?: boolean;
  /** Allow column hide via header menu. Default: true. */
  columnHide?: boolean;

  // ---- Localisation ----
  /**
   * UI locale. Affects all built-in labels (pagination, filter menu, column menu, etc.).
   * Supported values: 'en' (default), 'it', 'es', 'fr', 'de'.
   * Pass a custom `RaccoonLocale` object via `localeOverride` to add your own language.
   */
  locale?: string;
  /** Override individual locale strings without replacing the whole locale. */
  localeOverride?: Partial<import('./utils/i18n.js').RaccoonLocale>;

  // ---- Virtual scroll tuning ----
  /** Extra rows rendered above/below viewport. Default: 10. */
  bufferRows?: number;

  // ---- Events / Callbacks ----
  onReady?: (grid: RaccoonGrid<T>) => void;
  onRowClick?: (params: RowClickParams<T>) => void;
  onRowDblClick?: (params: RowClickParams<T>) => void;
  onCellClick?: (params: CellClickParams<T>) => void;
  onRowSelectionChange?: (params: RowSelectionChangeParams<T>) => void;
  onColumnChange?: (params: ColumnChangeParams<T>) => void;
  onColumnResize?: (params: ColumnResizeParams<T>) => void;
  onServerResponse?: (resp: ServerResponse) => void;
  rowCls?: (item: GridItem & Partial<T>) => string;
  rowStyle?: (item: GridItem & Partial<T>) => Record<string, string>;
}

// ---------------------------------------------------------------------------
// DOM Event system
// ---------------------------------------------------------------------------

/**
 * Map of all CustomEvents dispatched on the grid's root element (grid.el).
 *
 * Subscribe via: grid.el.addEventListener('raccoon:ready', (e) => { ... })
 * Event detail is available as e.detail.
 * Events prefixed raccoon:before are cancellable via e.preventDefault().
 */
export interface RaccoonEventMap {
  /** Grid fully initialised and rendered. */
  'raccoon:ready':            { grid: object };
  /** Data has been loaded or replaced (setData / server response). */
  'raccoon:dataLoaded':       { grid: object; total: number; source: 'client' | 'server' };
  /** Grid refreshed (refresh() called). */
  'raccoon:refresh':          { grid: object };
  /** Fires before page changes. Call e.preventDefault() to cancel. */
  'raccoon:beforePageChange': { grid: object; page: number; pageSize: number; currentPage: number };
  /** Page has changed. */
  'raccoon:pageChange':       { grid: object; page: number; pageSize: number };
  /** Fires before a sort is applied. Call e.preventDefault() to cancel. */
  'raccoon:beforeSort':       { grid: object; columnId: string; dir: SortDir; multi: boolean };
  /** Sort has been applied (or cleared — sorters array will be empty). */
  'raccoon:sort':             { grid: object; sorters: Array<{ columnId: string; dir: SortDir }> };
  /** Fires before a filter is applied. Call e.preventDefault() to cancel. */
  'raccoon:beforeFilter':     { grid: object; columnId: string; value: unknown; sign: FilterSign };
  /** A filter has been applied or cleared. */
  'raccoon:filter':           { grid: object; filters: Array<{ columnId: string; value: unknown; sign: FilterSign }> };
  /** Row selection has changed. */
  'raccoon:selectionChange':  { grid: object; selected: object[]; deselected: object[]; all: object[] };
  /** A column has been resized (fires once on mouseup, not continuously; once per changed column). */
  'raccoon:columnResize':     { grid: object; columnId: string; width: number };
  /** A column has been drag-reordered. */
  'raccoon:columnMove':       { grid: object; columnId: string; fromIndex: number; toIndex: number };
  /** A column has been shown or hidden. */
  'raccoon:columnVisibility': { grid: object; columnId: string; hidden: boolean };
  /** A column has been pinned or unpinned. */
  'raccoon:columnPin':        { grid: object; columnId: string; pin: 'left' | 'right' | undefined };
  /** Row grouping configuration has changed. */
  'raccoon:rowGroupChange':   { grid: object; rowGroups: string[] };
  /** The display mode has changed (not fired for the initial one). */
  'raccoon:displayModeChange': { grid: object; mode: DisplayMode };
}

// ---------------------------------------------------------------------------
// Public API interface
// ---------------------------------------------------------------------------

/** Public interface of a RaccoonGrid instance. */
export interface RaccoonGridPublicAPI<T extends RowData = RowData> {
  // Data
  setData(data: T[]): void;
  getData(): T[];
  add(data: T | T[], rowIndex?: number): void;
  remove(id: string | string[]): void;
  setById(id: string, index: string, value: unknown): void;
  getById(id: string): T | undefined;

  // Sort
  sort(column: ColumnDef<T>, dir?: SortDir, multi?: boolean): void;
  clearSort(column?: ColumnDef<T>, multi?: boolean): void;

  // Filter
  filter(column: ColumnDef<T>, value: unknown, sign?: FilterSign, onePerColumn?: boolean): void;
  clearFilter(column?: ColumnDef<T>, sign?: FilterSign): void;

  // Columns
  showColumn(colId: string): void;
  hideColumn(colId: string): void;
  setColumns(columns: ColumnDef<T>[]): void;
  moveColumn(fromColId: string, toColId: string): void;

  // Selection
  selectRow(item: GridItem, selected: boolean): void;
  selectAll(selected: boolean): void;
  getSelectedRows(): T[];
  clearCellSelection(): void;

  // Row grouping
  expand(group: string): void;
  collapse(group: string): void;
  expandAll(): void;
  collapseAll(): void;
  reConfigRowGroups(groups: string[]): void;

  // Misc
  refresh(): void;
  destroy(): void;

  // Theme
  setTheme(theme: 'raccoon' | 'material' | 'fluent' | 'tabler', dark?: DarkMode): void;
  setThemeVars(vars: ThemeVars | undefined): void;

  // Layout
  pinColumn(colId: string, pin: 'left' | 'right' | false): void;
  getLayout(): GridLayout;
  setLayout(layout: GridLayout): void;

  // Display mode
  getDisplayMode(): DisplayMode;
  setDisplayMode(mode: DisplayModeSetting): void;
}

// Forward class declaration (used in GridConfig callbacks before RaccoonGrid.ts is parsed).
// The actual class is in RaccoonGrid.ts. This ensures no circular import issue.
export declare class RaccoonGrid<T extends RowData = RowData> implements RaccoonGridPublicAPI<T> {
  constructor(config: GridConfig<T>);
  render(containerEl: HTMLElement | string): this;
  setData(data: T[]): void;
  getData(): T[];
  add(data: T | T[], rowIndex?: number): void;
  remove(id: string | string[]): void;
  setById(id: string, index: string, value: unknown): void;
  getById(id: string): T | undefined;
  sort(column: ColumnDef<T>, dir?: SortDir, multi?: boolean): void;
  clearSort(column?: ColumnDef<T>, multi?: boolean): void;
  filter(column: ColumnDef<T>, value: unknown, sign?: FilterSign, onePerColumn?: boolean): void;
  clearFilter(column?: ColumnDef<T>, sign?: FilterSign): void;
  showColumn(colId: string): void;
  hideColumn(colId: string): void;
  setColumns(columns: ColumnDef<T>[]): void;
  moveColumn(fromColId: string, toColId: string): void;
  selectRow(item: GridItem, selected: boolean): void;
  selectAll(selected: boolean): void;
  getSelectedRows(): T[];
  clearCellSelection(): void;
  expand(group: string): void;
  collapse(group: string): void;
  expandAll(): void;
  collapseAll(): void;
  reConfigRowGroups(groups: string[]): void;
  refresh(): void;
  destroy(): void;
  setTheme(theme: 'raccoon' | 'material' | 'fluent' | 'tabler', dark?: DarkMode): void;
  setThemeVars(vars: ThemeVars | undefined): void;
  pinColumn(colId: string, pin: 'left' | 'right' | false): void;
  getLayout(): GridLayout;
  setLayout(layout: GridLayout): void;
  getDisplayMode(): DisplayMode;
  setDisplayMode(mode: DisplayModeSetting): void;
}
