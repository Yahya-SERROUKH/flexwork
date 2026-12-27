import Card from "../../../components/Card";
import { ErrorMessage, EmptyState, Loading } from "../../../components/Feedback";
import { useQuery } from "../../../hooks/useQuery";
import { listEmailActivity } from "../api";

export default function AdminEmailsPage(){
  const query=useQuery("admin-email-activity",listEmailActivity);
  if(query.error)return <ErrorMessage message={query.error} onRetry={query.reload}/>; if(!query.data)return <Loading/>;
  return <><header><h1 className="text-4xl font-bold">E-mails et notifications</h1><p className="mt-2 text-muted">Historique des notifications enregistrées et des e-mails déclenchés par la plateforme.</p></header>
    <Card><p className="text-sm text-muted">Cet historique confirme la création d’une notification, pas la remise effective dans la boîte du destinataire.</p></Card>
    {query.data.length===0?<EmptyState title="Aucune notification enregistrée"/>:<div className="grid gap-3">{query.data.map((item)=><Card key={item.id} className="grid gap-2 sm:grid-cols-[1fr_auto]"><div><h2 className="font-bold">{item.title}</h2><p className="text-sm text-muted">À {item.name} · {item.recipient} · {item.type}</p><p className="mt-2">{item.message}</p></div><div className="text-sm text-muted sm:text-right"><p>{new Date(item.created_at).toLocaleString("fr-FR")}</p><p>{item.is_read?"Lue dans l’application":"Non lue"}</p></div></Card>)}</div>}
  </>;
}
