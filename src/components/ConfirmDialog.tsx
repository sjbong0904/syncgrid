import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

type ConfirmDialogProps = {
  title: string;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
  checkboxLabel?: string;
  onCancel: () => void;
  onConfirm: (isChecked: boolean) => void;
};

export function ConfirmDialog({
  title,
  message,
  cancelLabel,
  confirmLabel,
  checkboxLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [isChecked, setIsChecked] = useState(false);

  useEffect(() => {
    cancelRef.current?.setAttribute("autofocus", "");
    dialogRef.current?.showModal();
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      onKeyDown={(event) => event.stopPropagation()}
      onClose={(event) => {
        const { returnValue } = event.currentTarget;
        event.currentTarget.returnValue = "";
        if (returnValue === "confirm") onConfirm(isChecked);
        else onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm overscroll-contain rounded-xl border border-zinc-700 bg-zinc-900 p-5 text-zinc-100 shadow-xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/65"
    >
      <h1 id={`${id}-title`} className="text-lg font-semibold">{title}</h1>
      <p id={`${id}-message`} className="mt-2 text-sm text-zinc-300">{message}</p>
      <form method="dialog">
        {checkboxLabel ? (
          <label className="mt-4 flex w-fit items-center gap-2 text-sm text-zinc-200">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={(event) => setIsChecked(event.target.checked)}
              className="size-4 accent-rose-500"
            />
            {checkboxLabel}
          </label>
        ) : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button ref={cancelRef} type="submit" value="cancel" className="rounded-md bg-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-700">
            {cancelLabel}
          </button>
          <button type="submit" value="confirm" className="rounded-md bg-rose-700 px-3 py-2 text-sm font-medium text-white hover:bg-rose-600">
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
