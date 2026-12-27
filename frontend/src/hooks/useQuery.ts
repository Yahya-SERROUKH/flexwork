import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../api/client";

interface QueryState<T> {
  key: string;
  data?: T;
  error?: string;
}

/**
 * Charge des données et les recharge quand `key` change.
 * `key` doit contenir tout ce dont dépend `load`.
 */
export function useQuery<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<QueryState<T>>({ key });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ key, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
    // `load` est recréée à chaque rendu : c'est `key` qui décrit ses paramètres.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [key, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const setData = useCallback((data: T) => setState({ key, data }), [key]);

  const current = state.key === key ? state : undefined;
  return { data: current?.data, error: current?.error, reload, setData };
}
