/**
 * Floating popups (menus, operator lists) attached to an anchor element.
 *
 * A popup is mounted in the <dialog> that contains the anchor, if any (a modal dialog sits in the
 * browser's top layer and would cover anything in <body>), else in <body>. It closes on a mousedown
 * outside, and the grid closes every open popup on destroy() and when the display mode changes.
 */

import type { RaccoonGrid } from '../RaccoonGrid.js';

type Grid = RaccoonGrid<Record<string, unknown>>;

const MARGIN = 4;

export const popupHost = (anchor: HTMLElement): HTMLElement =>
  anchor.closest('dialog') ?? document.body;

export interface PopupOptions {
  /** Element the popup opens below. */
  anchor: HTMLElement;
  /** Element whose mousedown does not close the popup (it toggles it). Default: `anchor`. */
  toggle?: HTMLElement | null;
  onClose?: () => void;
}

/** Mount `el` below `anchor` and return the function that closes it. */
export function openPopup(grid: Grid, el: HTMLElement, { anchor, toggle = anchor, onClose }: PopupOptions): () => void {
  grid._propagateTheme(el);
  popupHost(anchor).appendChild(el);
  const rect = anchor.getBoundingClientRect();
  const maxLeft = window.innerWidth - el.offsetWidth - MARGIN;
  el.style.position = 'fixed';
  el.style.zIndex = '9999';
  el.style.top = `${rect.bottom}px`;
  el.style.left = `${Math.max(0, Math.min(rect.left, maxLeft))}px`;

  let open = true;
  const onMouseDown = (e: MouseEvent) => {
    if (!el.contains(e.target as Node) && e.target !== toggle) close();
  };
  const close = () => {
    if (!open) return;
    open = false;
    el.remove();
    document.removeEventListener('mousedown', onMouseDown);
    grid._popups.delete(close);
    onClose?.();
  };
  grid._popups.add(close);
  // Next task: the mousedown that opened the popup must not close it
  setTimeout(() => { if (open) document.addEventListener('mousedown', onMouseDown); }, 0);
  return close;
}
