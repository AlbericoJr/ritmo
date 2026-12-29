'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
export function Modal({
  title,
  description,
  children,
  onClose,
  wide = false,
  dismissible = true,
  initialFocus = 'top',
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  dismissible?: boolean;
  initialFocus?: 'top' | 'input';
}) {
  const ref = useRef<HTMLDialogElement>(null),
    headingRef = useRef<HTMLHeadingElement>(null),
    titleId = useId(),
    descId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    if (initialFocus === 'input') {
      dialog?.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus();
    } else if (dialog) {
      dialog.scrollTop = 0;
      headingRef.current?.focus({ preventScroll: true });
    }
    return () => {
      if (dialog?.open) dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [initialFocus]);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'modal-wide' : ''}`}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-inner">
        {dismissible && (
          <button
            type="button"
            className="icon-button modal-close"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        )}
        <div className="modal-heading">
          <h2 id={titleId} ref={headingRef} tabIndex={-1}>
            {title}
          </h2>
          {description && <p id={descId}>{description}</p>}
        </div>
        {children}
      </div>
    </dialog>
  );
}
