import { getProfile, updatePreferences, updateProfile } from "../api";
import { LoadStatus } from "../components/LoadStatus";
import { PreferenceSwitch } from "../components/PreferenceSwitch";
import { ProfileForm } from "../components/ProfileForm";
import { card, muted } from "../components/styles";
import { useLoad } from "../hooks/useLoad";

export function AdminSettingsPage() {
  const { data, error, reload } = useLoad(getProfile);

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] grid-cols-1 gap-6 px-4 py-7 sm:px-8">
        <h1 className="text-[32px] leading-tight font-bold tracking-tight">Paramètres</h1>
        <LoadStatus isLoaded={data !== null} error={error} onRetry={reload} />
        {data && (
          <>
            <section className={card} aria-labelledby="account-title">
              <div>
                <h2 id="account-title" className="text-xl font-bold">
                  Compte administrateur
                </h2>
                <p className={muted}>Votre nom et votre adresse de connexion.</p>
              </div>
              <ProfileForm profile={data} onSave={updateProfile} />
            </section>
            <section className={card} aria-labelledby="notifications-title">
              <div>
                <h2 id="notifications-title" className="text-xl font-bold">
                  Notifications
                </h2>
                <p className={muted}>
                  Ces choix s’appliqueront quand l’envoi des notifications sera en place.
                </p>
              </div>
              <PreferenceSwitch
                label="Demandes de badge"
                description="À chaque nouvelle demande."
                isOn={data.preferences.notify_badges}
                onSave={(isOn) => updatePreferences({ notify_badges: isOn })}
              />
              <PreferenceSwitch
                label="Comptes signalés"
                description="Dès qu’un compte est signalé."
                isOn={data.preferences.notify_reports}
                onSave={(isOn) => updatePreferences({ notify_reports: isOn })}
              />
            </section>
          </>
        )}
      </div>
    </main>
  );
}
