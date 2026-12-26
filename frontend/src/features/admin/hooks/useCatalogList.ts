import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../api";
import type { Page } from "../types";

const SEARCH_DELAY_MS = 250;

export type CatalogListState<T> = {
  data: Page<T> | null;
  error: string | null;
  search: string;
  changeSearch: (search: string) => void;
  changePage: (page: number) => void;
  reload: () => void;
};

/** Liste paginée avec recherche. `fetchPage` doit être une fonction stable. */
export function useCatalogList<T>(
  fetchPage: (page: number, search: string) => Promise<Page<T>>,
): CatalogListState<T> {
  const [query, setQuery] = useState({ page: 1, search: "" });
  const [data, setData] = useState<Page<T> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Une réponse arrivée après un changement de recherche ou de page est ignorée.
    let ignore = false;
    const load = async () => {
      try {
        const result = await fetchPage(query.page, query.search);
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
    const timer = setTimeout(load, query.search ? SEARCH_DELAY_MS : 0);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [fetchPage, query]);

  return {
    data,
    error,
    search: query.search,
    changeSearch: useCallback((search: string) => setQuery({ page: 1, search }), []),
    changePage: useCallback((page: number) => setQuery((current) => ({ ...current, page })), []),
    reload: useCallback(() => setQuery((current) => ({ ...current })), []),
  };
}
