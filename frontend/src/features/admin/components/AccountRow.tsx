import { useState } from "react";
import { updateAccount } from "../api";
import { useAction } from "../hooks/useAction";
import { ACCOUNT_STATUS_LABELS, formatDate, ROLE_LABELS } from "../labels";
import type { Account } from "../types";
import { dangerButton, errorBox, grayTag, greenTag, redTag, secondaryButton } from "./styles";

const STATUS_TAGS = { actif: greenTag, signale: redTag, suspendu: grayTag };

type Props = { account: Account; onChange: () => void };

export function AccountRow({ account, onChange }: Props) {
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useAction();
  const suspended = account.status === "suspendu";

  const setActive = async (isActive: boolean) => {
    if (await run(() => updateAccount(account.id, isActive))) onChange();
    setConfirming(false);
  };

  return (
    <tr className="border-t border-[#dfe4ee]">
      <td className="py-3 pr-4 font-bold wrap-anywhere">{account.name}</td>
      <td className="py-3 pr-4">{ROLE_LABELS[account.role]}</td>
      <td className="py-3 pr-4">{formatDate(account.created_at)}</td>
      <td className="py-3 pr-4">
        <span className={STATUS_TAGS[account.status]}>{ACCOUNT_STATUS_LABELS[account.status]}</span>
      </td>
      <td className="py-3">
        {/* L'API refuse toute action sur un compte administrateur. */}
        {account.role !== "admin" && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {confirming ? (
              <>
                <span className="text-sm">Suspendre ce compte ?</span>
                <button
                  type="button"
                  className={dangerButton}
                  disabled={busy}
                  onClick={() => setActive(false)}
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => setConfirming(false)}
                >
                  Annuler
                </button>
              </>
            ) : (
              <button
                type="button"
                className={secondaryButton}
                aria-label={`${suspended ? "Réactiver" : "Suspendre"} ${account.name}`}
                disabled={busy}
                onClick={() => (suspended ? setActive(true) : setConfirming(true))}
              >
                {suspended ? "Réactiver" : "Suspendre"}
              </button>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className={`${errorBox} mt-2`}>
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}
