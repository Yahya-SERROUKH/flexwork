import Card from "../../../components/Card";

export default function TalentJobSharePage() {
  return <><header><h1 className="text-3xl font-bold">Binôme</h1><p className="mt-2 text-muted">Le partage de créneaux et les échanges entre talents.</p></header>
    <Card tone="cream"><h2 className="text-xl font-bold">Travail en binôme</h2><p className="mt-2 max-w-2xl text-muted">Le modèle de données du dépôt enregistre les binômes, mais l’API ne gère pas encore les invitations ni les échanges de créneaux. Cette page est prête à accueillir ces actions quand le contrat serveur sera ajouté.</p></Card>
  </>;
}
