import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Fenêtre modale native : le navigateur gère le focus et la touche Échap. */
export default function Modal({ title, onClose, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
      className="m-auto w-[min(460px,calc(100vw-32px))] rounded-2xl text-ink backdrop:bg-ink/55"
    >
      <div className="grid gap-4 p-6">
        <h2 className="text-xl font-bold">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
