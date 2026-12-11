"use client";

import { useEffect } from "react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ModalFocusManager() {
  useEffect(() => {
    const previousFocus = new WeakMap<Element, Element | null>();

    function focusDialog(dialog: Element) {
      if (previousFocus.has(dialog)) return;
      previousFocus.set(dialog, document.activeElement);
      const target = dialog.querySelector<HTMLElement>(FOCUSABLE) ?? (dialog as HTMLElement);
      target.focus({ preventScroll: true });
    }

    function restoreFocus(dialog: Element) {
      const previous = previousFocus.get(dialog);
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus({ preventScroll: true });
      previousFocus.delete(dialog);
    }

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.matches('[role="dialog"][aria-modal="true"]')) focusDialog(node);
          node.querySelectorAll('[role="dialog"][aria-modal="true"]').forEach(focusDialog);
        });
        mutation.removedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.matches('[role="dialog"][aria-modal="true"]')) restoreFocus(node);
          node.querySelectorAll('[role="dialog"][aria-modal="true"]').forEach(restoreFocus);
        });
      }
    });

    function trapFocus(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const dialog = (document.activeElement as Element | null)?.closest('[role="dialog"][aria-modal="true"]');
      if (!dialog) return;
      const elements = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (elements.length === 0) {
        event.preventDefault();
        (dialog as HTMLElement).focus();
        return;
      }
      const current = elements.indexOf(document.activeElement as HTMLElement);
      const next = current === -1
        ? elements[0]
        : event.shiftKey
          ? elements[(current <= 0 ? elements.length : current) - 1]
          : elements[(current + 1) % elements.length];
      if (current === -1 || (event.shiftKey && current === 0) || (!event.shiftKey && current === elements.length - 1)) {
        event.preventDefault();
        next.focus({ preventScroll: true });
      }
    }

    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("keydown", trapFocus);
    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", trapFocus);
    };
  }, []);

  return null;
}
