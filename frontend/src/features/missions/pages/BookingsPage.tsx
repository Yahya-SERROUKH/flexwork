import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading, Notice } from "../../../components/Feedback";
import Hero from "../../../components/Hero";
import Icon from "../../../components/Icon";
import LoadMore from "../../../components/LoadMore";
import PageTitle from "../../../components/PageTitle";
import SegmentedControl from "../../../components/SegmentedControl";
import { usePagedList } from "../../../hooks/usePagedList";
import { useQuery } from "../../../hooks/useQuery";
import { useToast } from "../../../hooks/useToast";
import { formatInstantTime, formatTime } from "../../../utils/date";
import { cancelMission, listMissions } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import MissionRow from "../components/MissionRow";
import { checkInUrl } from "../links";
import type { Mission, MissionStatus } from "../types";
import OpenMissionApplications from "../components/OpenMissionApplications";

const FILTERS = [
  { value: "toutes", label: "Toutes", statuses: [] },
  { value: "proposee", label: "Proposées", statuses: ["proposee"] },
  { value: "acceptee", label: "Acceptées", statuses: ["attribuee"] },
  { value: "en_cours", label: "En cours", statuses: ["en_cours"] },
  { value: "terminee", label: "Terminées", statuses: ["terminee"] },
  { value: "fermees", label: "Refusées ou annulées", statuses: ["refusee", "annulee"] },
] as const satisfies readonly { value: string; label: string; statuses: MissionStatus[] }[];

const IN_PROGRESS: MissionStatus[] = ["en_cours"];

export default function BookingsPage() {
  const [params, setParams] = useSearchParams();
  const showToast = useToast();
  const [toCancel, setToCancel] = useState<Mission | null>(null);

  const filter = FILTERS.find((item) => item.value === params.get("statut")) ?? FILTERS[0];
  const missions = usePagedList(filter.value, (offset, signal) =>
    listMissions({ statuses: filter.statuses, offset }, signal),
  );
  const current = useQuery("missions-en-cours", (signal) =>
    listMissions({ statuses: IN_PROGRESS }, signal),
  );

  async function confirmCancel(mission: Mission) {
    await cancelMission(mission.id);
    setToCancel(null);
    showToast("Réservation annulée");
    missions.reload();
  }

  const isFirstLoad = missions.isLoading && missions.items.length === 0;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Vos réservations</PageTitle>
        <div className="flex flex-wrap gap-3">
          <ButtonLink variant="outline" to="/client/flash">
            <Icon name="bolt" className="size-[17px]" />
            Publier un Flash
          </ButtonLink>
          <ButtonLink to="/client/recherche">Nouvelle recherche</ButtonLink>
        </div>
      </div>

      {current.data?.items.map((mission) => (
        <CurrentMission key={mission.id} mission={mission} />
      ))}

      <OpenMissionApplications />

      <SegmentedControl
        label="Filtrer par statut"
        options={FILTERS}
        value={filter.value}
        onChange={(value) => setParams(value === "toutes" ? {} : { statut: value })}
      />

      {isFirstLoad && <Loading />}
      {missions.error && <ErrorMessage message={missions.error} onRetry={missions.reload} />}
      {!missions.isLoading && !missions.error && missions.total === 0 && (
        <EmptyState title="Aucune réservation ici pour le moment">
          <p className="text-muted">Trouvez un talent libre et proposez-lui une mission.</p>
          <ButtonLink to="/client/recherche">Rechercher un talent</ButtonLink>
        </EmptyState>
      )}
      {missions.items.length > 0 && (
        <Card className="py-2 sm:py-2">
          <ul
            aria-label="Réservations"
            aria-busy={missions.isLoading}
            className={missions.isLoading ? "opacity-60" : ""}
          >
            {missions.items.map((mission) => (
              <MissionRow key={mission.id} mission={mission} onCancel={setToCancel} />
            ))}
          </ul>
        </Card>
      )}
      <LoadMore list={missions} label="Afficher plus de réservations" />

      {toCancel && (
        <ConfirmDialog
          title="Annuler cette réservation ?"
          confirmLabel="Annuler la réservation"
          onClose={() => setToCancel(null)}
          onConfirm={() => confirmCancel(toCancel)}
        >
          <p>
            « {toCancel.title} »
            {toCancel.talent && ` : ${toCancel.talent.first_name} sera prévenu par e-mail.`}
          </p>
          {toCancel.status === "attribuee" && toCancel.is_late_cancellation && (
            <Notice>
              La mission commence dans moins de 12 heures : votre annulation sera enregistrée comme
              tardive.
            </Notice>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

function CurrentMission({ mission }: { mission: Mission }) {
  const { talent, check_in_at: startedAt } = mission;
  return (
    <Hero className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-white/85">
          {startedAt ? `En cours depuis ${formatInstantTime(startedAt)}` : "En cours"}
        </p>
        <h2 className="text-xl font-bold">
          {mission.title}
          {talent && `, ${talent.first_name} ${talent.last_name}`}
        </h2>
      </div>
      <ButtonLink variant="cream" to={checkInUrl(mission)}>
        Valider la fin à {formatTime(mission.end_time)}
      </ButtonLink>
    </Hero>
  );
}
