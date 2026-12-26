import { getActivity } from "../api";
import { ActivityOverview } from "../components/ActivityOverview";
import { LoadStatus } from "../components/LoadStatus";
import { useLoad } from "../hooks/useLoad";

export function AdminActivityPage() {
  const { data, error, reload } = useLoad(getActivity);

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] grid-cols-1 gap-6 px-4 py-7 sm:px-8">
        <h1 className="text-[32px] leading-tight font-bold tracking-tight">Activité</h1>
        <LoadStatus isLoaded={data !== null} error={error} onRetry={reload} />
        {data && <ActivityOverview activity={data} />}
      </div>
    </main>
  );
}
