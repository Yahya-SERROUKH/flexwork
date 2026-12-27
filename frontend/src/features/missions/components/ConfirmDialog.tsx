import { useState } from "react";
import type { ReactNode } from "react";
import { errorMessage } from "../../../api/client";
import { Button } from "../../../components/Button";
import Modal from "../../../components/Modal";

interface ConfirmDialogProps {
  title: string;
  confirmLabel: string;
  children: ReactNode;
  /** L'erreur éventuelle est affichée dans la fenêtre, qui reste ouverte. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export default function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, confirmLabel, children, onConfirm, onClose } = props;
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function confirm() {
    setError("");
    setIsBusy(true);
    try {
      await onConfirm();
    } catch (failure) {
      setError(errorMessage(failure));
      setIsBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      {children}
      {error && (
        <p role="alert" className="text-danger-ink">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Retour
        </Button>
        <Button variant="danger" disabled={isBusy} onClick={() => void confirm()}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
