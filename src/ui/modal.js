/**
 * মডাল ডায়ালগ — বাড়ি থেকে বন্ধ (Escape / ব্যাকড্রপ)।
 */

import { icon } from '../core/icons.js';

/**
 * @param {{title: string, body: Node, footer?: Node, onClose?: () => void}} options
 * @returns {{close: () => void, element: HTMLElement}}
 */
export function openModal({ title, body, footer = null, onClose } = {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', title);

  const head = document.createElement('div');
  head.className = 'modal__head';
  const titleEl = document.createElement('h2');
  titleEl.className = 'modal__title';
  titleEl.textContent = title;
  const closeBtn = document.createElement('button');
  closeBtn.className = 'icon-btn icon-btn--sm';
  closeBtn.setAttribute('aria-label', 'বন্ধ করুন');
  closeBtn.innerHTML = icon('x', { size: 18 });
  head.append(titleEl, closeBtn);

  const bodyWrap = document.createElement('div');
  bodyWrap.className = 'modal__body';
  bodyWrap.append(body);

  modal.append(head, bodyWrap);
  if (footer) {
    const footerNode = footer instanceof Node ? footer : footer.wrap;
    if (footerNode) {
      const foot = document.createElement('div');
      foot.className = 'modal__foot';
      foot.append(footerNode);
      modal.append(foot);
    }
  }
  backdrop.append(modal);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeydown);
    backdrop.remove();
    onClose?.();
    modal.querySelector('input, textarea, button')?.blur();
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      // ফোকাস ট্র্যাপ
      const focusables = modal.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) close();
  });
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', onKeydown);

  document.body.append(backdrop);
  requestAnimationFrame(() => modal.querySelector('input, textarea, button')?.focus());

  return { close, element: modal };
}

/**
 * ফুটারে বাটন তৈরি।
 * @param {{cancelText?: string, confirmText?: string, onConfirm?: () => void, onCancel?: () => void, danger?: boolean}} options
 */
export function modalActions({
  cancelText = 'বাতিল',
  confirmText = 'ঠিক আছে',
  onConfirm,
  onCancel,
  danger = false,
} = {}) {
  const wrap = document.createElement('div');
  const cancel = document.createElement('button');
  cancel.className = 'btn btn--ghost';
  cancel.type = 'button';
  cancel.textContent = cancelText;

  const confirm = document.createElement('button');
  confirm.className = `btn ${danger ? 'btn--danger' : 'btn--primary'}`;
  confirm.type = 'button';
  confirm.textContent = confirmText;

  if (onCancel) cancel.addEventListener('click', onCancel);
  if (onConfirm) confirm.addEventListener('click', onConfirm);

  wrap.append(cancel, confirm);
  return { wrap, cancel, confirm };
}
