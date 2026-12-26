import { useSearchParams } from "react-router-dom";
import Avatar from "../../../components/Avatar";
import { ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import LoadMore from "../../../components/LoadMore";
import PageTitle from "../../../components/PageTitle";
import SegmentedControl from "../../../components/SegmentedControl";
import { usePagedList } from "../../../hooks/usePagedList";
import { formatLongDate } from "../../../utils/date";
import { listMissions } from "../../missions/api";
import type { Mission } from "../../missions/types";
import ReviewSummary from "../components/ReviewSummary";

const VIEWS = [
  { value: "a-donner", label: "À donner" },
  { value: "publies", label: "Publiés" },
] as const;

export default function ReviewsPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get("vue") === "publies" ? "publies" : "a-donner";
  const isPublished = view === "publies";
  const missions = usePagedList(view, (offset, signal) =>
    listMissions({ statuses: ["terminee"], reviewed: isPublished, offset }, signal),
  );

  return (
    <>
      <div>
        <PageTitle>Vos avis</PageTitle>
        <p className="text-muted">Vos notes aident les autres clients à choisir un talent.</p>
      </div>
      <SegmentedControl
        label="Afficher les avis"
        options={VIEWS}
        value={view}
        onChange={(value) => setParams(value === "publies" ? { vue: value } : {})}
      />
      {missions.isLoading && missions.items.length === 0 && <Loading />}
      {missions.error && <ErrorMessage message={missions.error} onRetry={missions.reload} />}
      {!missions.isLoading && !missions.error && missions.total === 0 && (
        <EmptyState title={isPublished ? "Aucun avis publié" : "Aucun avis en attente"}>
          <p className="text-muted">
            Vous pourrez noter un talent dès que la fin de sa mission sera validée.
          </p>
          <ButtonLink to="/client/reservations">Voir vos réservations</ButtonLink>
        </EmptyState>
      )}
      {!missions.isLoading && (
        <ul aria-label="Avis" className="grid gap-4 empty:hidden 2xl:grid-cols-2">
          {missions.items.map((mission) => (
            <ReviewItem key={mission.id} mission={mission} />
          ))}
        </ul>
      )}
      <LoadMore list={missions} label="Afficher plus d’avis" />
    </>
  );
}

function ReviewItem({ mission }: { mission: Mission }) {
  const { talent, review } = mission;
  const name = talent ? `${talent.first_name} ${talent.last_name}` : "";
  return (
    <li aria-label={mission.title}>
      <Card className="flex h-full flex-wrap items-center gap-4">
        <Avatar name={name} picture={talent?.profile_picture} className="size-14 text-lg" />
        <div className="grid min-w-48 flex-1 gap-1">
          <h2 className="font-bold">{name}</h2>
          <p className="text-sm text-muted">
            {mission.title}, {formatLongDate(mission.mission_date)}
          </p>
          {review && <ReviewSummary review={review} />}
        </div>
        {!review && (
          <ButtonLink
            to={`/client/reservations/${mission.id}/avis`}
            aria-label={`Donner mon avis : ${mission.title}`}
          >
            Donner mon avis
          </ButtonLink>
        )}
      </Card>
    </li>
  );
}
