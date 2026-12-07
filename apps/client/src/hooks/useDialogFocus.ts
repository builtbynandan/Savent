import { useEffect, useRef } from 'react';

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function dialogControls(dialog: HTMLElement) {
  const controls = Array.from(
    dialog.querySelectorAll<HTMLElement>(focusableSelector),
  ).filter(
    (control) =>
      control.tabIndex >= 0 &&
      !control.matches(':disabled') &&
      !control.closest('[hidden], [inert]'),
  );

  return controls.filter((control) => {
    if (
      !(control instanceof HTMLInputElement) ||
      control.type !== 'radio' ||
      !control.name
    )
      return true;
    const sameGroup = (candidate: HTMLElement): candidate is HTMLInputElement =>
      candidate instanceof HTMLInputElement &&
      candidate.type === 'radio' &&
      candidate.name === control.name &&
      candidate.form === control.form;
    return (
      (controls.find(
        (candidate) => sameGroup(candidate) && candidate.checked,
      ) ?? controls.find(sameGroup)) === control
    );
  });
}

export function useDialogFocus(active: boolean, onClose: () => void) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!active) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (!dialog) return;

    (dialogControls(dialog)[0] ?? dialog).focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = dialogControls(dialog!);
      const current = controls.findIndex(
        (control) => control === document.activeElement,
      );
      const next =
        current === -1
          ? event.shiftKey
            ? controls.length - 1
            : 0
          : (current + (event.shiftKey ? -1 : 1) + controls.length) %
            controls.length;
      // Browsers with reduced keyboard tabbing can otherwise skip native
      // focus targets and leave a modal while it is still open.
      event.preventDefault();
      (controls[next] ?? dialog!).focus();
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [active]);

  return dialogRef;
}
