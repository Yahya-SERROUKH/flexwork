import { errorBox, muted, secondaryButton } from "./styles";

type Props = { isLoaded: boolean; error: string | null; onRetry: () => void };

/** Message de chargement, ou erreur avec un bouton pour réessayer. */
export function LoadStatus({ isLoaded, error, onRetry }: Props) {
  if (error) {
    return (
      <div className="grid justify-items-start gap-2">
        <p role="alert" className={errorBox}>
          {error}
        </p>
        <button type="button" className={secondaryButton} onClick={onRetry}>
          Réessayer
        </button>
      </div>
    );
  }
  return isLoaded ? null : <p className={muted}>Chargement…</p>;
}
