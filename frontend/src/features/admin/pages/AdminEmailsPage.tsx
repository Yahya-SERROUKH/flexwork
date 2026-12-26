import { useState } from "react";
import { listEmailTemplates } from "../api";
import { EmailBrowser } from "../components/EmailBrowser";
import { LoadStatus } from "../components/LoadStatus";
import { muted } from "../components/styles";
import { useLoad } from "../hooks/useLoad";

export function AdminEmailsPage() {
  const { data, error, reload } = useLoad(listEmailTemplates);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] grid-cols-1 gap-6 px-4 py-7 sm:px-8">
        <div>
          <h1 className="text-[32px] leading-tight font-bold tracking-tight">E-mails</h1>
          <p className={muted}>Aperçu des huit notifications de la version 1.</p>
        </div>
        <LoadStatus isLoaded={data !== null} error={error} onRetry={reload} />
        {data && (
          <EmailBrowser templates={data} selectedKey={selectedKey} onSelect={setSelectedKey} />
        )}
      </div>
    </main>
  );
}
