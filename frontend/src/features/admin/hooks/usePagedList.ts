import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../api";
import type { Page } from "../types";

const SEARCH_DELAY_MS = 250;

export type PagedListState<T, F> = {
  data: Page<T> | null;
  error: string | null;
  filters: F;
  changeFilters: (filters: Partial<F>) => void;
  changePage: (page: number) => void;
  reload: () => void;
};

/** Liste paginée avec filtres. `fetchPage` doit être une fonction stable. */
export function usePagedList<T, F extends object>(
  fetchPage: (page: number, filters: F) => Promise<Page<T>>,
  initialFilters: F,
): PagedListState<T, F> {
  const [query, setQuery] = useState({ page: 1, filters: initialFilters });
  const [data, setData] = useState<Page<T> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Une réponse arrivée après un changement de filtre ou de page est ignorée.
    let ignore = false;
    const load = async () => {
      try {
        const result = await fetchPage(query.page, query.filters);
        if (ignore) return;
        const lastPage = Math.max(1, Math.ceil(result.total / result.page_size));
        if (query.page > lastPage) {
          setQuery({ ...query, page: lastPage });
          return;
        }
        setData(result);
        setError(null);
      } catch (cause) {
        if (!ignore) setError(errorMessage(cause));
      }
    };
    const searching = "search" in query.filters && query.filters.search !== "";
    const timer = setTimeout(load, searching ? SEARCH_DELAY_MS : 0);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [fetchPage, query]);

  return {
    data,
    error,
    filters: query.filters,
    changeFilters: useCallback(
      (filters: Partial<F>) =>
        setQuery((current) => ({ page: 1, filters: { ...current.filters, ...filters } })),
      [],
    ),
    changePage: useCallback((page: number) => setQuery((current) => ({ ...current, page })), []),
    reload: useCallback(() => setQuery((current) => ({ ...current })), []),
  };
}
