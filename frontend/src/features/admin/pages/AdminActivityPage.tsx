import { useEffect, useState } from "react";
import { errorMessage, getActivity } from "../api";
import { ActivityOverview } from "../components/ActivityOverview";
import { errorBox, muted, secondaryButton } from "../components/styles";
import type { Activity } from "../types";

export function AdminActivityPage() {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const result = await getActivity();
        if (ignore) return;
        setActivity(result);
        setError(null);
      } catch (cause) {
        if (!ignore) setError(errorMessage(cause));
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [attempt]);

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] grid-cols-1 gap-6 px-4 py-7 sm:px-8">
        <h1 className="text-[32px] leading-tight font-bold tracking-tight">Activité</h1>
        {error && (
          <div className="grid justify-items-start gap-2">
            <p role="alert" className={errorBox}>
              {error}
            </p>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => setAttempt((current) => current + 1)}
            >
              Réessayer
            </button>
          </div>
        )}
        {!activity && !error && <p className={muted}>Chargement…</p>}
        {activity && <ActivityOverview activity={activity} />}
      </div>
    </main>
  );
}
