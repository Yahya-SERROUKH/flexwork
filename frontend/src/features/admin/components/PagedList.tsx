import type { ReactNode } from "react";
import type { PagedListState } from "../hooks/usePagedList";
import { errorBox, linkButton, muted, secondaryButton } from "./styles";

type Props<T> = {
  /** Nom au pluriel, par exemple « compétences ». */
  label: string;
  list: Pick<PagedListState<T, unknown>, "data" | "error" | "changePage" | "reload">;
  emptyText: string;
  children: (items: T[]) => ReactNode;
};

/** Contenu d'une liste paginée : chargement, erreur, liste vide, éléments et pages. */
export function PagedList<T>({ label, list, emptyText, children }: Props<T>) {
  const { data, error, changePage, reload } = list;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="grid grid-cols-1 gap-3">
      {error && (
        <div className="grid justify-items-start gap-2">
          <p role="alert" className={errorBox}>
            {error}
          </p>
          <button type="button" className={secondaryButton} onClick={reload}>
            Réessayer
          </button>
        </div>
      )}
      {!data && !error && <p className={muted}>Chargement…</p>}
      {data?.total === 0 && <p className={muted}>{emptyText}</p>}
      {data && data.items.length > 0 && children(data.items)}

      {data && lastPage > 1 && (
        <nav aria-label={`Pages des ${label}`} className="flex items-center justify-between gap-2">
          <button
            type="button"
            className={linkButton}
            disabled={data.page <= 1}
            onClick={() => changePage(data.page - 1)}
          >
            Précédent
          </button>
          <span className={muted}>
            Page {data.page} sur {lastPage}
          </span>
          <button
            type="button"
            className={linkButton}
            disabled={data.page >= lastPage}
            onClick={() => changePage(data.page + 1)}
          >
            Suivant
          </button>
        </nav>
      )}
    </div>
  );
}
