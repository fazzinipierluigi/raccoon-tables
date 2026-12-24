/**
 * Bottom sheet: a native modal <dialog> inside the grid root, so it inherits the theme variables.
 * The browser keeps the focus inside; it goes back to `invoker` on close.
 */
import type { RaccoonGrid } from '../RaccoonGrid.js';
import { cls } from './cls.js';
import { div, el } from './dom.js';
import { svg } from './svg.js';

type Grid = RaccoonGrid<Record<string, unknown>>;

export interface SheetOptions {
  title: string;
  invoker: HTMLElement;
  body: HTMLElement[];
  /** Runs after the sheet is closed. */
  onApply: () => void;
  /** Adds the "Reset" button. Runs after the sheet is closed. */
  onReset?: () => void;
}

let seed = 0;

const button = (className: string, text: string, type: 'button' | 'submit' = 'button'): HTMLButtonElement => {
  const b = el('button', className);
  b.type = type;
  b.textContent = text;
  return b;
};

/** Open a sheet and return the function that closes it. Only one sheet per grid is open at a time. */
export function openSheet(grid: Grid, { title, invoker, body, onApply, onReset }: SheetOptions): () => void {
  grid._closeSheet?.();
  const loc = grid._locale;

  const dialog = el('dialog', cls.sheet);
  const form = el('form', cls.sheetPanel);
  const titleEl = el('h2', cls.sheetTitle);
  titleEl.id = `rt-sheet-title-${++seed}`;
  titleEl.textContent = title;
  dialog.setAttribute('aria-labelledby', titleEl.id);

  const closeBtn = button(cls.sheetClose, '');
  closeBtn.innerHTML = svg.remove;
  closeBtn.setAttribute('aria-label', loc.listClose);

  const header = div(cls.sheetHeader);
  header.append(titleEl, closeBtn);
  const bodyEl = div(cls.sheetBody);
  bodyEl.append(...body);
  const footer = div(cls.sheetFooter);
  if (onReset) {
    const reset = button(cls.sheetReset, loc.listReset);
    reset.addEventListener('click', () => { close(); onReset(); });
    footer.appendChild(reset);
  }
  footer.appendChild(button(cls.sheetApply, loc.listApply, 'submit'));
  form.append(header, bodyEl, footer);
  dialog.appendChild(form);

  const close = () => {
    if (grid._closeSheet !== close) return;
    grid._closeSheet = undefined;
    grid._closePopups();
    dialog.close();
    dialog.remove();
    if (invoker.isConnected) invoker.focus();
  };

  closeBtn.addEventListener('click', close);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    close();
    onApply();
  });

  // Esc (and the back gesture on Android) closes an open calendar first, then the sheet
  const dismiss = (e: Event) => {
    e.preventDefault();
    if (grid._popups.size) grid._closePopups();
    else close();
  };
  // capture: before the calendar's own Esc handler, or one key press would close both
  dialog.addEventListener('keydown', (e) => { if (e.key === 'Escape') dismiss(e); }, true);
  dialog.addEventListener('cancel', dismiss);
  dialog.addEventListener('close', close);

  // Tap on the backdrop: closes the sheet, unless that tap only dismissed a calendar
  // or began inside the sheet (text selected by dragging)
  let onBackdrop = false;
  dialog.addEventListener('mousedown', (e) => { onBackdrop = e.target === dialog && !grid._popups.size; }, true);
  dialog.addEventListener('click', (e) => { if (e.target === dialog && onBackdrop) close(); });

  grid.el!.appendChild(dialog);
  grid._closeSheet = close;
  dialog.showModal();
  return close;
}
