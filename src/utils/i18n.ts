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

  // Boolean filter, date picker, states
  filterNull: string;
  datepickerPrevMonth: string;
  datepickerNextMonth: string;
  noResults: string;
  loadError: string;
  retry: string;

  // Filter operators (dates have their own wording: signAfter…)
  signContains: string;
  signNotContains: string;
  signEquals: string;
  signNotEquals: string;
  signStartsWith: string;
  signEndsWith: string;
  signRegex: string;
  signEmpty: string;
  signNotEmpty: string;
  signGreater: string;
  signLess: string;
  signGreaterEqual: string;
  signLessEqual: string;
  signPositive: string;
  signNegative: string;
  signIn: string;
  signAfter: string;
  signBefore: string;
  signAfterEqual: string;
  signBeforeEqual: string;

  // List display mode
  listFilters: string;
  listSort: string;
  listGroup: string;
  listApply: string;
  listReset: string;
  listClose: string;
  listShowMore: string;
  listShowLess: string;
  listNoSort: string;
  listAscending: string;
  listDescending: string;
  listOperator: string;
  listValue: string;
  listRemoveFilter: string;
  /** Use literal {page} and {total}. */
  pageOf: string;
  pageOnly: string;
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
    filterNull: 'Null / Empty',
    datepickerPrevMonth: 'Previous month',
    datepickerNextMonth: 'Next month',
    noResults: 'No results',
    loadError: 'Loading failed',
    retry: 'Retry',
    signContains: 'Contains',
    signNotContains: 'Not Contains',
    signEquals: 'Equals',
    signNotEquals: 'Not Equals',
    signStartsWith: 'Starts with',
    signEndsWith: 'Ends with',
    signRegex: 'Regex',
    signEmpty: 'Empty',
    signNotEmpty: 'Not Empty',
    signGreater: 'Greater Than',
    signLess: 'Less Than',
    signGreaterEqual: 'Greater or Equal',
    signLessEqual: 'Less or Equal',
    signPositive: 'Positive',
    signNegative: 'Negative',
    signIn: 'List',
    signAfter: 'After',
    signBefore: 'Before',
    signAfterEqual: 'After or Equal',
    signBeforeEqual: 'Before or Equal',
    listFilters: 'Filters',
    listSort: 'Sort',
    listGroup: 'Group',
    listApply: 'Apply',
    listReset: 'Reset',
    listClose: 'Close',
    listShowMore: 'Show more',
    listShowLess: 'Show less',
    listNoSort: 'No sorting',
    listAscending: 'Ascending',
    listDescending: 'Descending',
    listOperator: 'Operator',
    listValue: 'Value',
    listRemoveFilter: 'Remove filter',
    pageOf: 'Page {page} of {total}',
    pageOnly: 'Page {page}',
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
    filterNull: 'Vuoto',
    datepickerPrevMonth: 'Mese precedente',
    datepickerNextMonth: 'Mese successivo',
    noResults: 'Nessun risultato',
    loadError: 'Errore di caricamento',
    retry: 'Riprova',
    signContains: 'Contiene',
    signNotContains: 'Non contiene',
    signEquals: 'Uguale a',
    signNotEquals: 'Diverso da',
    signStartsWith: 'Inizia con',
    signEndsWith: 'Finisce con',
    signRegex: 'Espressione regolare',
    signEmpty: 'Vuoto',
    signNotEmpty: 'Non vuoto',
    signGreater: 'Maggiore di',
    signLess: 'Minore di',
    signGreaterEqual: 'Maggiore o uguale a',
    signLessEqual: 'Minore o uguale a',
    signPositive: 'Positivo',
    signNegative: 'Negativo',
    signIn: 'Uno tra',
    signAfter: 'Dopo il',
    signBefore: 'Prima del',
    signAfterEqual: 'Dal',
    signBeforeEqual: 'Fino al',
    listFilters: 'Filtri',
    listSort: 'Ordina',
    listGroup: 'Raggruppa',
    listApply: 'Applica',
    listReset: 'Azzera',
    listClose: 'Chiudi',
    listShowMore: 'Mostra altro',
    listShowLess: 'Mostra meno',
    listNoSort: 'Nessun ordinamento',
    listAscending: 'Crescente',
    listDescending: 'Decrescente',
    listOperator: 'Operatore',
    listValue: 'Valore',
    listRemoveFilter: 'Rimuovi filtro',
    pageOf: 'Pagina {page} di {total}',
    pageOnly: 'Pagina {page}',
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
    filterNull: 'Vacío',
    datepickerPrevMonth: 'Mes anterior',
    datepickerNextMonth: 'Mes siguiente',
    noResults: 'Sin resultados',
    loadError: 'Error al cargar los datos',
    retry: 'Reintentar',
    signContains: 'Contiene',
    signNotContains: 'No contiene',
    signEquals: 'Igual a',
    signNotEquals: 'Distinto de',
    signStartsWith: 'Empieza por',
    signEndsWith: 'Termina en',
    signRegex: 'Expresión regular',
    signEmpty: 'Vacío',
    signNotEmpty: 'No vacío',
    signGreater: 'Mayor que',
    signLess: 'Menor que',
    signGreaterEqual: 'Mayor o igual que',
    signLessEqual: 'Menor o igual que',
    signPositive: 'Positivo',
    signNegative: 'Negativo',
    signIn: 'Uno de',
    signAfter: 'Después del',
    signBefore: 'Antes del',
    signAfterEqual: 'Desde el',
    signBeforeEqual: 'Hasta el',
    listFilters: 'Filtros',
    listSort: 'Ordenar',
    listGroup: 'Agrupar',
    listApply: 'Aplicar',
    listReset: 'Restablecer',
    listClose: 'Cerrar',
    listShowMore: 'Mostrar más',
    listShowLess: 'Mostrar menos',
    listNoSort: 'Sin orden',
    listAscending: 'Ascendente',
    listDescending: 'Descendente',
    listOperator: 'Operador',
    listValue: 'Valor',
    listRemoveFilter: 'Quitar filtro',
    pageOf: 'Página {page} de {total}',
    pageOnly: 'Página {page}',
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
    filterNull: 'Vide',
    datepickerPrevMonth: 'Mois précédent',
    datepickerNextMonth: 'Mois suivant',
    noResults: 'Aucun résultat',
    loadError: 'Échec du chargement',
    retry: 'Réessayer',
    signContains: 'Contient',
    signNotContains: 'Ne contient pas',
    signEquals: 'Égal à',
    signNotEquals: 'Différent de',
    signStartsWith: 'Commence par',
    signEndsWith: 'Se termine par',
    signRegex: 'Expression régulière',
    signEmpty: 'Vide',
    signNotEmpty: 'Non vide',
    signGreater: 'Supérieur à',
    signLess: 'Inférieur à',
    signGreaterEqual: 'Supérieur ou égal à',
    signLessEqual: 'Inférieur ou égal à',
    signPositive: 'Positif',
    signNegative: 'Négatif',
    signIn: 'Parmi',
    signAfter: 'Après le',
    signBefore: 'Avant le',
    signAfterEqual: 'À partir du',
    signBeforeEqual: "Jusqu'au",
    listFilters: 'Filtres',
    listSort: 'Trier',
    listGroup: 'Grouper',
    listApply: 'Appliquer',
    listReset: 'Réinitialiser',
    listClose: 'Fermer',
    listShowMore: 'Afficher plus',
    listShowLess: 'Afficher moins',
    listNoSort: 'Aucun tri',
    listAscending: 'Croissant',
    listDescending: 'Décroissant',
    listOperator: 'Opérateur',
    listValue: 'Valeur',
    listRemoveFilter: 'Supprimer le filtre',
    pageOf: 'Page {page} sur {total}',
    pageOnly: 'Page {page}',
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
    filterNull: 'Leer',
    datepickerPrevMonth: 'Vorheriger Monat',
    datepickerNextMonth: 'Nächster Monat',
    noResults: 'Keine Ergebnisse',
    loadError: 'Laden fehlgeschlagen',
    retry: 'Erneut versuchen',
    signContains: 'Enthält',
    signNotContains: 'Enthält nicht',
    signEquals: 'Gleich',
    signNotEquals: 'Ungleich',
    signStartsWith: 'Beginnt mit',
    signEndsWith: 'Endet mit',
    signRegex: 'Regulärer Ausdruck',
    signEmpty: 'Leer',
    signNotEmpty: 'Nicht leer',
    signGreater: 'Größer als',
    signLess: 'Kleiner als',
    signGreaterEqual: 'Größer oder gleich',
    signLessEqual: 'Kleiner oder gleich',
    signPositive: 'Positiv',
    signNegative: 'Negativ',
    signIn: 'Eines von',
    signAfter: 'Nach dem',
    signBefore: 'Vor dem',
    signAfterEqual: 'Ab dem',
    signBeforeEqual: 'Bis zum',
    listFilters: 'Filter',
    listSort: 'Sortieren',
    listGroup: 'Gruppieren',
    listApply: 'Anwenden',
    listReset: 'Zurücksetzen',
    listClose: 'Schließen',
    listShowMore: 'Mehr anzeigen',
    listShowLess: 'Weniger anzeigen',
    listNoSort: 'Keine Sortierung',
    listAscending: 'Aufsteigend',
    listDescending: 'Absteigend',
    listOperator: 'Operator',
    listValue: 'Wert',
    listRemoveFilter: 'Filter entfernen',
    pageOf: 'Seite {page} von {total}',
    pageOnly: 'Seite {page}',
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
