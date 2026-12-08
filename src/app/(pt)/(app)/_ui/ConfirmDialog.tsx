"use client";

/**
 * A small "are you sure?" (07/12/2026, interview: "Desfazer alterações" undid every edit with no question).
 * A native <dialog> with showModal(): focus trap, Esc and the backdrop come from the browser. A bottom sheet on
 * the phone and a small centred box on wider screens, the same look as the stop menu. Focus starts on the safe
 * choice (cancel) and goes back to the button that opened it.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import s from "../prototipo.module.css";

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** The confirmed action is running: a spinner on the confirm button, both buttons wait. */
  busy?: boolean;
};

export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel, onConfirm, onCancel, busy = false }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement as HTMLElement | null;
      d.showModal();
      cancel.current?.focus();
    } else if (!open && d.open) {
      d.close();
      opener.current?.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={s.confirmDialog}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        // Esc: let React close it, so the state and the focus return stay in one place.
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className={s.confirmBox}>
        <h2 id={titleId} className={s.confirmTitle}>
          {title}
        </h2>
        <div id={bodyId} className={`${s.small} ${s.muted}`}>
          {body}
        </div>
        <div className={s.confirmActions}>
          <button ref={cancel} type="button" className={`${s.btn} ${s.btnGhost}`} onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`${s.btn} ${busy ? s.btnBusy : ""}`}
            onClick={() => !busy && onConfirm()}
            aria-busy={busy || undefined}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
