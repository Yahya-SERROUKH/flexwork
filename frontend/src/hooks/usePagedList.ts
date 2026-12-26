import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../api/client";

export interface Page<T> {
  items: T[];
  total: number;
}

interface ListState<T> extends Page<T> {
  /** Requête à laquelle correspondent les éléments affichés. */
  key: string | null;
  error?: string;
}

/**
 * Liste paginée, rechargée depuis le début quand `key` change.
 * Pendant ce rechargement, les éléments précédents restent affichés.
 */
export function usePagedList<T extends { id: string }>(
  key: string,
  loadPage: (offset: number, signal?: AbortSignal) => Promise<Page<T>>,
) {
  const [state, setState] = useState<ListState<T>>({ key: null, items: [], total: 0 });
  const [version, setVersion] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const requestKey = `${version}|${key}`;

  useEffect(() => {
    const controller = new AbortController();
    loadPage(0, controller.signal).then(
      (page) => {
        if (!controller.signal.aborted) setState({ ...page, key: requestKey });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ key: requestKey, items: [], total: 0, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
    // `loadPage` est recréée à chaque rendu : c'est `key` qui décrit ses paramètres.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [requestKey]);

  async function loadMore(): Promise<void> {
    setIsLoadingMore(true);
    try {
      const page = await loadPage(state.items.length);
      setState((current) => {
        // La recherche a changé entre-temps : cette page ne la concerne plus.
        if (current.key !== requestKey) return current;
        const known = new Set(current.items.map((item) => item.id));
        const added = page.items.filter((item) => !known.has(item.id));
        return { ...current, items: [...current.items, ...added], total: page.total };
      });
    } finally {
      setIsLoadingMore(false);
    }
  }

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  const updateItem = useCallback((id: string, changes: Partial<T>) => {
    setState((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }));
  }, []);

  return {
    items: state.items,
    total: state.total,
    error: state.error,
    isLoading: state.key !== requestKey,
    isLoadingMore,
    loadMore,
    reload,
    updateItem,
  };
}
