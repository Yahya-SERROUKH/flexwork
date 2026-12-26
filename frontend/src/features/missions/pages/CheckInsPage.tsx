import { ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import LoadMore from "../../../components/LoadMore";
import PageTitle from "../../../components/PageTitle";
import { usePagedList } from "../../../hooks/usePagedList";
import { listMissions } from "../api";
import MissionRow from "../components/MissionRow";

/** Missions dont le début ou la fin reste à valider, la plus proche en premier. */
export default function CheckInsPage() {
  const missions = usePagedList("pointage", (offset, signal) =>
    listMissions({ statuses: ["attribuee", "en_cours"], order: "prochaines", offset }, signal),
  );

  return (
    <>
      <div>
        <PageTitle>Pointage</PageTitle>
        <p className="text-muted">
          Scannez le QR code du talent quand il arrive, puis quand il a terminé.
        </p>
      </div>
      {missions.isLoading && <Loading />}
      {missions.error && <ErrorMessage message={missions.error} onRetry={missions.reload} />}
      {!missions.isLoading && !missions.error && missions.total === 0 && (
        <EmptyState title="Rien à valider pour le moment">
          <p className="text-muted">
            Une mission apparaît ici dès que le talent accepte votre proposition.
          </p>
          <ButtonLink to="/client/recherche">Rechercher un talent</ButtonLink>
        </EmptyState>
      )}
      {missions.items.length > 0 && (
        <Card className="py-2 sm:py-2">
          <ul aria-label="Missions à valider">
            {missions.items.map((mission) => (
              <MissionRow key={mission.id} mission={mission} />
            ))}
          </ul>
        </Card>
      )}
      <LoadMore list={missions} label="Afficher plus de missions" />
    </>
  );
}
