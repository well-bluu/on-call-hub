"use client";

import { useEffect, useRef, useState } from "react";

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = "Go back",
  danger = false,
  textLabel,
  textRequired = false,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  textLabel?: string;
  textRequired?: boolean;
  onConfirm: (text: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  const blocked = busy || (textRequired && !text.trim());

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto w-96 max-w-[95vw] rounded-xl p-6 backdrop:bg-black/40"
    >
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (blocked) return;
          setBusy(true);
          await onConfirm(text.trim());
          setBusy(false);
          onClose();
        }}
      >
        <h2
          id="confirm-dialog-title"
          className="text-lg font-bold text-[hsl(var(--dark-blue))]"
        >
          {title}
        </h2>
        <p className="text-sm text-slate-700">{message}</p>
        {textLabel && (
          <label className="grid gap-1 text-sm font-semibold text-slate-800">
            {textLabel}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              className="rounded-lg border border-slate-300 p-2 font-normal"
            />
          </label>
        )}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-11 rounded-lg px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={blocked}
            className={`min-h-11 rounded-lg px-4 text-sm font-bold text-white disabled:opacity-50 ${
              danger
                ? "bg-red-700 hover:bg-red-800"
                : "bg-[#0050D3] hover:bg-[#0043b0]"
            }`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
