/**
 * Raccoon Tables — i18n
 *
 * Provides localized strings for all built-in UI text.
 * Pass `locale` in GridConfig to activate a language other than 'en'.
 *
 * Supported locales: en, it, es, fr, de
 *
 * To add a new locale, add an entry to LOCALES below following the same
 * shape as the 'en' entry. Every key must be present.
 */

export interface RaccoonLocale {
  // Pagination
  rowsPerPage: string;
  /** E.g. "{start}–{end} of {total}" — use literal {start}, {end}, {total} */
  pageInfo: string;
  /** E.g. "{start}–{end}" — shown when server does not return a total count */
  pageInfoUnknownTotal: string;
  zeroItems: string;
  prevPage: string;
  nextPage: string;
  datepickerToday: string;
  datepickerConfirm: string;

  // Search
  searchPlaceholder: string;

  // Filter
  filterTrue: string;
  filterFalse: string;
  filterClear: string;
  filterAll: string;
  filterLoading: string;
  filterError: string;
  /** Multi-select lookup summary. Use literal {count}. */
  filterSelectedCount: string;

  // Accessibility labels
  columnMenu: string;
  selectRow: string;
  selectAllRows: string;
  firstPageLabel: string;
  prevPageLabel: string;
  nextPageLabel: string;
  lastPageLabel: string;

  // Column menu
  sortAsc: string;
  sortDesc: string;
  clearSort: string;
  hideColumn: string;
  showColumn: string;
  groupBy: string;
  removeGroup: string;
  pinLeft: string;
  pinRight: string;
  unpin: string;

  // Row group bar
  rowGroupBarEmpty: string;
}

const LOCALES: Record<string, RaccoonLocale> = {
  en: {
    rowsPerPage: 'Rows per page: ',
    pageInfo: '{start}–{end} of {total}',
    pageInfoUnknownTotal: '{start}–{end}',
    zeroItems: '0 items',
    prevPage: '‹',
    nextPage: '›',
    datepickerToday: 'Today',
    datepickerConfirm: 'Confirm',
    searchPlaceholder: 'Search…',
    filterTrue: 'True',
    filterFalse: 'False',
    filterClear: 'Clear',
    filterAll: '— All —',
    filterLoading: 'Loading…',
    filterError: 'Error loading',
    filterSelectedCount: '{count} selected',
    columnMenu: 'Column menu',
    selectRow: 'Select row',
    selectAllRows: 'Select all rows',
    firstPageLabel: 'First page',
    prevPageLabel: 'Previous page',
    nextPageLabel: 'Next page',
    lastPageLabel: 'Last page',
    sortAsc: 'Sort ASC',
    sortDesc: 'Sort DESC',
    clearSort: 'Clear Sort',
    hideColumn: 'Hide Column',
    showColumn: 'Show: ',
    groupBy: 'Group by this',
    removeGroup: 'Remove Group',
    pinLeft: 'Pin Left',
    pinRight: 'Pin Right',
    unpin: 'Unpin',
    rowGroupBarEmpty: 'Drag a column header here to group by it',
  },
  it: {
    rowsPerPage: 'Righe per pagina: ',
    pageInfo: '{start}–{end} di {total}',
    pageInfoUnknownTotal: '{start}–{end}',
    zeroItems: '0 elementi',
    prevPage: '‹',
    nextPage: '›',
    datepickerToday: 'Oggi',
    datepickerConfirm: 'Conferma',
    searchPlaceholder: 'Cerca…',
    filterTrue: 'Vero',
    filterFalse: 'Falso',
    filterClear: 'Cancella',
    filterAll: '— Tutti —',
    filterLoading: 'Caricamento…',
    filterError: 'Errore di caricamento',
    filterSelectedCount: '{count} selezionati',
    columnMenu: 'Menu colonna',
    selectRow: 'Seleziona riga',
    selectAllRows: 'Seleziona tutte le righe',
    firstPageLabel: 'Prima pagina',
    prevPageLabel: 'Pagina precedente',
    nextPageLabel: 'Pagina successiva',
    lastPageLabel: 'Ultima pagina',
    sortAsc: 'Ordina ASC',
    sortDesc: 'Ordina DESC',
    clearSort: 'Rimuovi ordinamento',
    hideColumn: 'Nascondi colonna',
    showColumn: 'Mostra: ',
    groupBy: 'Raggruppa per questo',
    removeGroup: 'Rimuovi gruppo',
    pinLeft: 'Fissa a sinistra',
    pinRight: 'Fissa a destra',
    unpin: 'Sblocca',
    rowGroupBarEmpty: 'Trascina un\'intestazione di colonna qui per raggrupparla',
  },
  es: {
    rowsPerPage: 'Filas por página: ',
    pageInfo: '{start}–{end} de {total}',
    pageInfoUnknownTotal: '{start}–{end}',
    zeroItems: '0 elementos',
    prevPage: '‹',
    nextPage: '›',
    datepickerToday: 'Hoy',
    datepickerConfirm: 'Confirmar',
    searchPlaceholder: 'Buscar…',
    filterTrue: 'Verdadero',
    filterFalse: 'Falso',
    filterClear: 'Limpiar',
    filterAll: '— Todos —',
    filterLoading: 'Cargando…',
    filterError: 'Error al cargar',
    filterSelectedCount: '{count} seleccionados',
    columnMenu: 'Menú de columna',
    selectRow: 'Seleccionar fila',
    selectAllRows: 'Seleccionar todas las filas',
    firstPageLabel: 'Primera página',
    prevPageLabel: 'Página anterior',
    nextPageLabel: 'Página siguiente',
    lastPageLabel: 'Última página',
    sortAsc: 'Ordenar ASC',
    sortDesc: 'Ordenar DESC',
    clearSort: 'Quitar orden',
    hideColumn: 'Ocultar columna',
    showColumn: 'Mostrar: ',
    groupBy: 'Agrupar por esto',
    removeGroup: 'Quitar grupo',
    pinLeft: 'Fijar izquierda',
    pinRight: 'Fijar derecha',
    unpin: 'Desanclar',
    rowGroupBarEmpty: 'Arrastra un encabezado de columna aquí para agrupar',
  },
  fr: {
    rowsPerPage: 'Lignes par page : ',
    pageInfo: '{start}–{end} sur {total}',
    pageInfoUnknownTotal: '{start}–{end}',
    zeroItems: '0 élément',
    prevPage: '‹',
    nextPage: '›',
    datepickerToday: "Aujourd'hui",
    datepickerConfirm: 'Confirmer',
    searchPlaceholder: 'Rechercher…',
    filterTrue: 'Vrai',
    filterFalse: 'Faux',
    filterClear: 'Effacer',
    filterAll: '— Tous —',
    filterLoading: 'Chargement…',
    filterError: 'Erreur de chargement',
    filterSelectedCount: '{count} sélectionnés',
    columnMenu: 'Menu de colonne',
    selectRow: 'Sélectionner la ligne',
    selectAllRows: 'Sélectionner toutes les lignes',
    firstPageLabel: 'Première page',
    prevPageLabel: 'Page précédente',
    nextPageLabel: 'Page suivante',
    lastPageLabel: 'Dernière page',
    sortAsc: 'Trier ASC',
    sortDesc: 'Trier DESC',
    clearSort: 'Supprimer le tri',
    hideColumn: 'Masquer la colonne',
    showColumn: 'Afficher : ',
    groupBy: 'Regrouper par ceci',
    removeGroup: 'Supprimer le groupe',
    pinLeft: 'Épingler à gauche',
    pinRight: 'Épingler à droite',
    unpin: 'Désépingler',
    rowGroupBarEmpty: 'Faites glisser un en-tête de colonne ici pour regrouper',
  },
  de: {
    rowsPerPage: 'Zeilen pro Seite: ',
    pageInfo: '{start}–{end} von {total}',
    pageInfoUnknownTotal: '{start}–{end}',
    zeroItems: '0 Einträge',
    prevPage: '‹',
    nextPage: '›',
    datepickerToday: 'Heute',
    datepickerConfirm: 'Bestätigen',
    searchPlaceholder: 'Suchen…',
    filterTrue: 'Wahr',
    filterFalse: 'Falsch',
    filterClear: 'Löschen',
    filterAll: '— Alle —',
    filterLoading: 'Laden…',
    filterError: 'Ladefehler',
    filterSelectedCount: '{count} ausgewählt',
    columnMenu: 'Spaltenmenü',
    selectRow: 'Zeile auswählen',
    selectAllRows: 'Alle Zeilen auswählen',
    firstPageLabel: 'Erste Seite',
    prevPageLabel: 'Vorherige Seite',
    nextPageLabel: 'Nächste Seite',
    lastPageLabel: 'Letzte Seite',
    sortAsc: 'Aufsteigend',
    sortDesc: 'Absteigend',
    clearSort: 'Sortierung aufheben',
    hideColumn: 'Spalte ausblenden',
    showColumn: 'Anzeigen: ',
    groupBy: 'Hiernach gruppieren',
    removeGroup: 'Gruppe entfernen',
    pinLeft: 'Links anheften',
    pinRight: 'Rechts anheften',
    unpin: 'Lösen',
    rowGroupBarEmpty: 'Spaltenüberschrift hierher ziehen, um zu gruppieren',
  },
};

export function getLocale(locale?: string): RaccoonLocale {
  if (!locale) return LOCALES['en'];
  return LOCALES[locale] ?? LOCALES['en'];
}

export function formatPageInfo(pattern: string, start: number, end: number, total?: number): string {
  return pattern
    .replace('{start}', String(start))
    .replace('{end}', String(end))
    .replace('{total}', total !== undefined ? String(total) : '');
}
