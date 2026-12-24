# Modalità responsive `list` — design (2.3.0)

Stato: approvato dall'utente il 2026-12-24, comprese le voci «mia scelta».

## Perché

Sotto i 640 px circa la griglia è inutilizzabile: stesse colonne, righe da 32 px, scorrimento orizzontale,
menu legati all'hover, trascinamenti. Un progetto che usa raccoon-tables ne ha bisogno sul telefono.
Non serve una griglia rimpicciolita ma un elenco pensato per il dito, con gli stessi dati, filtri,
ordinamento, gruppi, selezione e paginazione.

## Obiettivi

- Modalità `list` alternativa a `grid`, scelta in base alla larghezza del contenitore.
- Passaggio grid ↔ list senza perdere stato e senza richieste al server.
- Correzione dei difetti elencati sotto, **anche in grid**.
- Tutti i testi dell'interfaccia tradotti nelle 5 lingue (en, it, es, fr, de), **anche in grid**.

## Non obiettivi

- Nessuna nuova dipendenza, nessun cambio al protocollo server, nessuna pubblicazione npm, nessun tag.
- Nessun cambio al formato di date, numeri e valute nelle celle.
- Selezione di intervalli di celle, ridimensionamento, blocco e riordino colonne non esistono in list.

## Da evitare assolutamente

- Input nativi di data/ora, su qualunque dispositivo: sempre il datepicker della libreria.
- Condizioni `if (list)` sparse nei mixin esistenti.
- Controlli raggiungibili solo con `:hover`.
- Testi fissi in inglese.

## Approcci

**Innesto della modalità**
- A. Mixin `ListView` che all'ingresso sostituisce sull'istanza i metodi di rendering e scroll, e all'uscita
  li rimuove. Il resto dell'API è condiviso. **Scelto dall'utente.**
- B. Condizioni nei mixin esistenti: scartato, viola il vincolo architetturale.

**Altezza delle righe**
- A. Righe nel flusso normale tra due spaziatori; altezze stimate, poi misurate. **Scelto dall'utente.**
- B. Posizionamento assoluto con misura: più correzioni, rischio di sovrapposizioni.
- C. Nessuna virtualizzazione: 10.000 schede nel DOM sono troppe per un telefono.

**Pannelli**: `<dialog>` nativo dentro `.rt-wrap`. **Scelto dall'utente.**

## API

```ts
interface ResponsiveConfig<T> {
  breakpoint?: number;                 // default 640
  mode?: 'auto' | 'grid' | 'list';     // default 'auto'
  renderItem?: (item, grid) => string | HTMLElement;
  onItemClick?: (params: RowClickParams<T>) => void;  // { event, item, rowIndex, grid }
}
interface ColumnResponsive {
  role?: 'title' | 'subtitle' | 'badge' | 'meta' | 'actions' | 'hidden';
  label?: boolean;      // default true per 'meta', false per gli altri
  priority?: number;    // solo 'meta': numero più basso = prima
}
grid.getDisplayMode(): 'grid' | 'list'
grid.setDisplayMode(mode: 'auto' | 'grid' | 'list'): void
// 'raccoon:displayModeChange' { grid, mode: 'grid' | 'list' } — solo quando la modalità cambia davvero
```

- Senza `config.responsive`: sempre grid e nessuna classe nuova. `setDisplayMode()` funziona comunque (mia
  scelta), con i valori predefiniti.
- `renderItem` che restituisce una stringa: HTML inserito **non** sottoposto a escape, come `render`; va
  documentato con lo stesso avviso di sicurezza. Sostituisce il contenuto della scheda, non la casella di
  selezione.
- jQuery: i nuovi metodi passano dal meccanismo esistente. IIFE: nessuna modifica.

## Scelta della modalità

- Si misura la larghezza interna del contenitore, non di `.rt-wrap`, così vale anche con `config.width`.
- Stesso `ResizeObserver` dello Scroller, con il contenitore come secondo bersaglio solo se la modalità
  responsive è in uso; la callback distingue i bersagli.
- List sotto `breakpoint`; ritorno a grid da `breakpoint + 24` px. L'isteresi copre la scrollbar di pagina.
- Contenitore largo 0 (scheda nascosta): la modalità corrente non cambia.
- La modalità iniziale è decisa in `render()` prima del primo disegno. In list `config.width` è ignorato.

## Cambio di modalità

- Filtri, ordinamento, gruppi, pagina, selezione e ricerca vivono già nello store o nella griglia: non si toccano.
- Si conserva la prima riga visibile (id dell'elemento e scostamento), sia con `height` sia con scroll di pagina.
- Un menu o un pannello aperto viene chiuso; una bozza di filtri non applicata va persa.
- In list le larghezze delle colonne non si ricalcolano. `getLayout()` restituisce quelle della griglia; se la
  griglia nasce in list, quelle dichiarate. Tornando in grid le colonne si adattano al contenitore.
- `setLayout()` funziona in entrambe. La modalità non entra nel layout.

## Scheda

- Le righe di list stanno in `bodyEl` con gli stessi `data-row-index`, `data-id` e `data-col-id`, così
  `setById()` e gli aggiornamenti di selezione continuano a valere.
- Contenuto cella: funzione unica estratta da `createCell()` (valore, `render`/`format`, escape, `cellCls`,
  `cellClsRules`, `cellStyle`), usata da grid e list. Valgono anche `rowCls` e `rowStyle`.
- Ordine: titolo e badge, sottotitolo, dati, azioni. Testi a capo (`overflow-wrap: anywhere`).
- Senza alcun ruolo: prima colonna visibile = titolo, le successive = dati con etichetta. Se almeno una colonna
  ha un ruolo, quelle senza ruolo diventano dati (mia scelta). Se manca un titolo esplicito, lo è la prima
  colonna visibile senza ruolo.
- Massimo 3 dati visibili, ordinati per `priority` e poi per posizione; gli altri in «Mostra altro», con stato
  aperto conservato per id finché i dati non vengono sostituiti.
- Le colonne nascoste dall'utente o dal layout non compaiono.
- Clic: con `onItemClick` parte solo quello, altrimenti `onRowClick`. Mai da link, pulsanti, campi, `label`,
  `summary`, elementi con ruolo interattivo, o se l'evento è `defaultPrevented`. Con un gestore la scheda è
  raggiungibile da tastiera (Invio).

- `onRowDblClick` parte anche in list con un doppio clic, con le stesse esclusioni. Un tocco singolo non lo
  sostituisce: chi apre i record solo così deve impostare `onItemClick` (mia scelta, da documentare).

## Virtualizzazione

- Nel DOM: righe visibili più un margine; uno spaziatore sopra e uno sotto.
- Altezze in un array per indice: stima iniziale = media delle misurate; somma dei prefissi ricalcolata dal
  primo indice cambiato. Con 10.000 righe è un costo trascurabile.
- Misura dopo l'inserimento e a ogni cambio di larghezza o apertura di «Mostra altro». Se cambia l'altezza di
  righe sopra la prima visibile, lo scroll è corretto della stessa quantità (`overflow-anchor: none`).
- Scroll nativo: in list gli interventi su rotella e touch sono disattivati.
- Funziona con altezza fissa e con scroll di pagina.
- La modalità grid non cambia percorso di rendering.

## Barra, pannelli, etichette

- Barra `position: sticky`; nuova variabile `--rt-list-sticky-top` (default 0) per le pagine con una barra fissa.
- Ricerca (solo con `searchBar`), «Filtri (n)», «Ordina», «Raggruppa» (solo se una colonna visibile con `index`
  è `groupable` e la griglia ha `rowGroupBar` o `rowGroups`: mia scelta, è la stessa opzione che oggi abilita la UI).
  Un pulsante senza colonne utilizzabili non compare.
- «Filtri» compare solo con `filterBar: true`, come i filtri in grid (mia scelta): list non espone filtri che
  l'applicazione non ha abilitato. Le etichette dei filtri già attivi compaiono comunque.
- Colonne offerte: visibili, anche con `role: 'hidden'`, escluse quelle con `filterable: false` (Filtri),
  `sortable: false` (Ordina), `groupable: false` (Raggruppa). Serve un `index`; lato client basta un `getter`
  per filtri e ordinamento. In modalità server senza `index` la colonna non è offerta: la richiesta non
  avrebbe un campo valido.
- I pannelli sono `<dialog>` aperti con `showModal()`: focus trattenuto, Esc, focus restituito al pulsante.
  Animazione disattivata con `prefers-reduced-motion`. Spazio per `env(safe-area-inset-bottom)`.
- **Filtri**: per colonna un operatore (`<select>` con nomi tradotti, rispetta `filterSigns` e
  `defaultFilterSigns`) e un campo. Lookup singolo = select; multiplo = caselle nel pannello; booleano = select.
  Date = datepicker della libreria. Numeri: `type="text"` con `inputmode="decimal"`, perché l'operatore
  «contiene» accetta testo parziale.
- «Applica» lavora in blocco: `raccoon:beforeFilter` per ogni colonna modificata (annullabile singolarmente),
  poi un solo aggiornamento, un solo `raccoon:filter`, una sola richiesta. Senza modifiche: nessuna richiesta.
  Le colonne non toccate mantengono tutti i loro filtri. Chiudere senza applicare scarta la bozza.
- «Azzera» toglie tutti i filtri di colonna, applica subito e chiude; non tocca la ricerca.
- **Ordina**: una colonna e una direzione, più «Nessun ordinamento». Sostituisce un eventuale ordinamento
  multiplo, che resta attivo finché non si applica.
- **Raggruppa**: elenco con caselle, nell'ordine di selezione.
- Etichette dei filtri attivi, una per filtro, con «Rimuovi»; mostrano il nome del lookup, non il valore.
  Se i nomi non sono caricabili si mostra il valore.

## Datepicker

- Il popup si monta nel `<dialog>` che contiene il campo, altrimenti in `document.body` come oggi. È figlio
  diretto del dialog e l'animazione sta sul foglio interno, così `position: fixed` resta relativo allo schermo.
- Esc chiude prima il datepicker, poi il pannello.
- Con puntatore touch o in list, giorni e pulsanti da 44 px; deve stare in 320 px.
- «Clear», «Previous month», «Next month» passano da i18n.

## Traduzioni

- Nuove chiavi piatte in `RaccoonLocale` (l'override è una fusione a un livello): operatori di filtro (anche i
  nomi specifici delle date), vuoto/nullo del filtro booleano, etichette del datepicker, tutti i testi di list,
  stati vuoto ed errore, «pagina X di Y».
- I nomi inglesi restano come chiavi interne per le icone; cambia solo ciò che si mostra. In `en` i testi
  attuali non cambiano. In grid menu operatori e tooltip escono tradotti.
- Un test verifica che ogni lingua abbia tutte le chiavi, non vuote.

## Resto della modalità list

- **Paginazione**: precedente, successiva, «pagina X di Y» (solo «pagina X» con totale non noto), righe per pagina
  se `pageSizeOptions` è presente.
- **Gruppi**: intestazione a tutta larghezza, espandibile, con conteggio e aggregazioni (`summaryRenderer` con
  il nome della colonna), casella se `checkboxColumn`.
- **Selezione**: casella per scheda e «seleziona tutto» sotto la barra, con stato parziale.
- **Accessibilità**: `role="list"` / `listitem`; il root perde `role="grid"` finché è in list.

## Correzioni (sezione «Fixed», valgono anche in grid e senza `responsive`)

Le prime quattro sono state riprodotte sulla 2.2.0.
1. Cambiare un filtro o la ricerca riporta a pagina 1, client e server.
2. Client con paginazione: dopo un filtro si vedono solo le righe della pagina e il pager è aggiornato.
   Verificare e coprire anche ricerca, ordinamento e rimozione dell'ordinamento.
3. La ricerca client rispetta i filtri attivi, e viceversa, anche con ordinamento e gruppi.
4. Errore server: il caricamento sparisce; messaggio tradotto con «Riprova», che ripete l'ultima richiesta.
   `onError` continua a essere chiamato. Le righe già caricate restano. Stato vuoto: messaggio «Nessun risultato».
5. Campo filtro con focus: oggi il riquadro è più basso della riga (margine di 2 px 4 px e altezza propria).
   I campi riempiono la cella e il contorno di focus segue l'intera cella, per testo, select, lookup multiplo e
   datepicker, in tutti i temi. La riga non cambia altezza.
6. `destroy()` rimuove anche menu, elenchi e calendari aperti in `document.body`, i relativi listener, e annulla
   l'inerzia touch e i debounce in attesa.

## Touch in grid

`@media (pointer: coarse)` agisce solo sulle griglie con `config.responsive` (deciso dall'utente): menu di colonna
sempre visibile, bersagli più grandi. Le righe restano alte `rowHeight`: per 44 px va impostato `rowHeight: 44`.
Da documentare.

## Tema

Solo variabili `--rt-*` esistenti e nuove dello stesso stile. I pannelli stanno in `.rt-wrap`, quindi le ereditano.
Con `tabler` l'aspetto è quello di un `list-group` Tabler, tramite le variabili `--tblr-*` già mappate.

## Verifica

- Test prima del codice, almeno uno per ogni correzione, uno per le traduzioni, e questi 9 dalla richiesta:
  1. senza `responsive` DOM e comportamento sono quelli di oggi (escluse le correzioni e le traduzioni qui sopra);
  2. grid → list → grid conserva filtri, ordinamento, gruppi, pagina e selezione, senza richieste in più;
  3. a 320, 375 e 768 px nessuno scorrimento orizzontale;
  4. filtri dal pannello in modalità server: una sola richiesta, parametri corretti;
  5. il clic su un pulsante dentro la riga non attiva `onItemClick`;
  6. righe di altezza diversa e scorrimento veloce senza buchi né sovrapposizioni;
  7. `getLayout()` / `setLayout()` in list;
  8. contenuto con HTML non fidato trattato come in grid;
  9. `destroy()` in list non lascia listener, osservatori né pannelli nel DOM.
- 10.000 righe: numero di nodi limitato, nessun buco né sovrapposizione dopo salti di scroll.
- Schermate a 320, 375, 768, 1024 px, chiaro e scuro, 4 temi; prova di focus sui filtri.
- `typecheck`, tutti i test e build verdi.
- `DOCUMENTATION.md`, `README.md`, `CHANGELOG.md`, tipi, versione 2.3.0. L'esempio server è un
  frammento completo nella documentazione più una demo `demo/responsive.html` con `fetch` simulato, come la demo
  server attuale; nessun backend.

## Lasciato a chi costruisce

Nomi di classi e file, icone, struttura interna del mixin, testi esatti delle traduzioni, dettagli visivi entro i
vincoli sopra.
