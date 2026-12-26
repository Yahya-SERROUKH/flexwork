import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../api";

/** Charge une donnée à l'ouverture de l'écran. `fetchData` doit être une fonction stable. */
export function useLoad<T>(fetchData: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const result = await fetchData();
        if (ignore) return;
        setData(result);
        setError(null);
      } catch (cause) {
        if (!ignore) setError(errorMessage(cause));
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [fetchData, attempt]);

  return { data, error, reload: useCallback(() => setAttempt((current) => current + 1), []) };
}
