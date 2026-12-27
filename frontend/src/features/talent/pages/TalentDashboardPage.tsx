import { Link } from "react-router-dom";
import Card from "../../../components/Card";
import { Loading, ErrorMessage, EmptyState } from "../../../components/Feedback";
import { useQuery } from "../../../hooks/useQuery";
import { listTalentMissions } from "../api";

export default function TalentDashboardPage() {
  const missions = useQuery("talent-missions", listTalentMissions);
  if (missions.error) return <ErrorMessage message={missions.error} onRetry={missions.reload} />;
  if (!missions.data) return <Loading label="Chargement de votre espace talent…" />;
  const pending = missions.data.filter((mission) => mission.status === "proposee");
  const upcoming = missions.data.filter((mission) => ["attribuee", "en_cours"].includes(mission.status));
  const gains = upcoming.reduce((sum, mission) => sum + mission.estimated_amount, 0);
  return <>
    <section className="grid gap-4 rounded-3xl bg-cream p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-9">
      <div><p className="text-sm text-muted">Votre espace talent</p><h1 className="mt-1 text-3xl font-bold">Bonjour, bienvenue sur votre tableau de bord</h1><p className="mt-2 text-muted">Retrouvez vos propositions, missions et disponibilités.</p></div>
      <div className="grid grid-cols-2 gap-3"><Card><b>{pending.length}</b><p className="text-sm text-muted">Propositions à traiter</p></Card><Card><b>{Math.round(gains)} DH</b><p className="text-sm text-muted">Montant des missions à venir</p></Card></div>
    </section>
    <section className="grid gap-4 lg:grid-cols-2">
      <Card><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">Propositions reçues</h2><Link className="text-sm font-semibold text-brand" to="/talent/missions">Toutes les missions</Link></div>
        {pending.length ? pending.slice(0, 3).map((mission) => <div key={mission.id} className="border-t border-line py-3"><b>{mission.title}</b><p className="text-sm text-muted">{mission.client_name} · {mission.mission_date} · {mission.start_time.slice(0,5)}–{mission.end_time.slice(0,5)}</p></div>) : <p className="text-muted">Aucune proposition en attente.</p>}
      </Card>
      <Card><h2 className="text-xl font-bold">À faire aujourd’hui</h2><div className="mt-4 grid gap-2"><Link className="rounded-xl bg-canvas p-3 hover:bg-mist" to="/talent/agenda">Mettre à jour vos disponibilités →</Link><Link className="rounded-xl bg-canvas p-3 hover:bg-mist" to="/talent/profil">Compléter votre profil et vos tarifs →</Link></div></Card>
    </section>
    {upcoming.length === 0 ? <EmptyState title="Aucune mission à venir"><Link to="/talent/agenda" className="font-semibold text-brand">Publier vos disponibilités</Link></EmptyState> : <Card><h2 className="mb-3 text-xl font-bold">Missions à venir</h2>{upcoming.slice(0, 4).map((m) => <p className="border-t border-line py-3" key={m.id}><b>{m.title}</b> · {m.mission_date} · {m.estimated_amount} DH</p>)}</Card>}
  </>;
}
