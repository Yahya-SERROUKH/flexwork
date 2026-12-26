import type { ReactNode } from "react";
import type { CatalogListState } from "../hooks/useCatalogList";
import { errorBox, input, linkButton, muted, secondaryButton } from "./styles";

type Props<T> = {
  /** Nom au pluriel, par exemple « compétences ». */
  label: string;
  list: CatalogListState<T>;
  renderItem: (item: T) => ReactNode;
};

export function CatalogList<T extends { id: string }>({ label, list, renderItem }: Props<T>) {
  const { data, error, search, changeSearch, changePage, reload } = list;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="grid gap-3">
      <input
        className={input}
        type="search"
        aria-label={`Rechercher dans les ${label}`}
        placeholder="Rechercher…"
        maxLength={150}
        value={search}
        onChange={(event) => changeSearch(event.target.value)}
      />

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
      {data?.total === 0 && (
        <p className={muted}>
          {search ? "Aucun résultat pour cette recherche." : `Aucun élément dans les ${label}.`}
        </p>
      )}

      {data && data.items.length > 0 && (
        <ul className="divide-y divide-[#dfe4ee]">
          {data.items.map((item) => (
            <li key={item.id} className="py-2.5">
              {renderItem(item)}
            </li>
          ))}
        </ul>
      )}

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
