import { Link } from "react-router-dom";
import { useState } from "react";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { listFavorites, setFavorite } from "../api";

export default function FavoritesPage() {
  const query = useQuery("client-favorites", listFavorites);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function remove(id: string) {
    setBusy(id); setError(null);
    try { await setFavorite(id, false); query.reload(); } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(null); }
  }
  if (query.error) return <ErrorMessage message={query.error} onRetry={query.reload} />;
  if (!query.data) return <Loading />;
  return <><header><h1 className="text-3xl font-bold">Vos favoris</h1><p className="mt-2 text-muted">Les talents que vous souhaitez retrouver rapidement.</p></header>
    {error && <p role="alert" className="text-danger">{error}</p>}
    {query.data.items.length === 0 ? <EmptyState title="Aucun talent enregistré"><Link to="/client/recherche" className="font-semibold text-brand">Trouver un talent</Link></EmptyState> : query.data.items.map((talent) => <Card key={talent.id} className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-lg font-bold">{talent.first_name} {talent.last_name}</h2><p className="text-sm text-muted">{talent.skills.map((skill) => skill.name).join(", ")} · {talent.zone ?? "Zone non renseignée"}</p><p className="mt-1 text-sm">Fiabilité {talent.reliability.score ?? "—"}/5 · {talent.hourly_rate ?? "Tarif à définir"} DH/h</p></div><div className="flex gap-2"><Button variant="outline" disabled={busy === talent.id} onClick={() => void remove(talent.id)}>Retirer</Button><Link className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-bold text-white" to={`/client/talents/${talent.id}`}>Voir le profil</Link></div></Card>)}
  </>;
}
