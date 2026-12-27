import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../../api/client";
import Avatar from "../../../components/Avatar";
import BackLink from "../../../components/BackLink";
import { Button, ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import { Select, TextArea } from "../../../components/Input";
import KeyValue from "../../../components/KeyValue";
import PageTitle from "../../../components/PageTitle";
import { useQuery } from "../../../hooks/useQuery";
import { useToast } from "../../../hooks/useToast";
import { formatDirhams } from "../../../utils/currency";
import { formatLongDate, formatTimeRange } from "../../../utils/date";
import { getMission } from "../../missions/api";
import type { Mission } from "../../missions/types";
import { publishReview } from "../api";
import ReviewSummary from "../components/ReviewSummary";
import StarRating from "../components/StarRating";
import { PUNCTUALITY_LABELS } from "../labels";
import type { Punctuality } from "../types";

const MAX_COMMENT_LENGTH = 1000;

export default function WriteReviewPage() {
  const { missionId = "" } = useParams();
  const mission = useQuery(`mission:${missionId}`, (signal) => getMission(missionId, signal));

  return (
    <>
      <BackLink to="/client/avis">Avis</BackLink>
      <PageTitle>Votre avis</PageTitle>
      {mission.error && <ErrorMessage message={mission.error} onRetry={mission.reload} />}
      {!mission.data && !mission.error && <Loading />}
      {mission.data && <Content mission={mission.data} />}
    </>
  );
}

function Content({ mission }: { mission: Mission }) {
  if (mission.review) {
    return (
      <Card className="grid gap-4">
        <h2 className="text-xl font-bold">{mission.title}</h2>
        <ReviewSummary review={mission.review} />
        <div>
          <ButtonLink variant="outline" to="/client/avis">
            Voir tous mes avis
          </ButtonLink>
        </div>
      </Card>
    );
  }
  if (mission.status !== "terminee" || !mission.talent) {
    return (
      <EmptyState title="Il est trop tôt pour donner un avis">
        <p className="text-muted">Vous pourrez le faire quand la fin de la mission sera validée.</p>
        <ButtonLink to="/client/pointage">Voir les pointages</ButtonLink>
      </EmptyState>
    );
  }
  return <ReviewForm mission={mission} firstName={mission.talent.first_name} />;
}

function ReviewForm({ mission, firstName }: { mission: Mission; firstName: string }) {
  const navigate = useNavigate();
  const showToast = useToast();
  const [rating, setRating] = useState(0);
  const [punctuality, setPunctuality] = useState<Punctuality>(3);
  const [comment, setComment] = useState("");
  const [ratingError, setRatingError] = useState("");
  const [failure, setFailure] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (rating === 0) {
      setRatingError("Choisissez une note de 1 à 5 étoiles.");
      return;
    }
    setFailure("");
    setIsSending(true);
    try {
      await publishReview(mission.id, { rating, punctuality, comment });
      showToast(`Merci ! Votre avis sur ${firstName} est publié`);
      await navigate("/client/avis?vue=publies");
    } catch (error) {
      setFailure(errorMessage(error));
      setIsSending(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <form noValidate onSubmit={(event) => void handleSubmit(event)} className="grid gap-[18px]">
          <StarRating
            value={rating}
            error={ratingError}
            onChange={(value) => {
              setRating(value);
              setRatingError("");
            }}
          />
          <Select
            label="Ponctualité"
            value={punctuality}
            onChange={(event) => setPunctuality(Number(event.target.value) as Punctuality)}
          >
            {([3, 2, 1] as const).map((value) => (
              <option key={value} value={value}>
                {PUNCTUALITY_LABELS[value]}
              </option>
            ))}
          </Select>
          <TextArea
            label="Commentaire (facultatif)"
            placeholder={`Comment s’est passée la mission avec ${firstName} ?`}
            maxLength={MAX_COMMENT_LENGTH}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
          <p className="-mt-3 text-right text-[13px] text-muted">
            {comment.length} / {MAX_COMMENT_LENGTH}
          </p>
          {failure && (
            <p role="alert" className="text-danger-ink">
              {failure}
            </p>
          )}
          <p className="text-[13px] text-muted">
            Votre avis sera visible sur le profil de {firstName}. Il ne pourra plus être modifié.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={isSending}>
              {isSending ? "Publication…" : "Publier l’avis"}
            </Button>
            <ButtonLink variant="outline" to="/client/avis">
              Plus tard
            </ButtonLink>
          </div>
        </form>
      </Card>
      <MissionReminder mission={mission} />
    </div>
  );
}

function MissionReminder({ mission }: { mission: Mission }) {
  const { talent } = mission;
  const name = talent ? `${talent.first_name} ${talent.last_name}` : "";
  return (
    <Card tone="cream" className="grid gap-[18px]" aria-label="Mission évaluée">
      <div className="flex items-center gap-3">
        <Avatar name={name} picture={talent?.profile_picture} className="size-14 text-lg" />
        <div>
          <h2 className="font-bold">{name}</h2>
          <p className="text-muted">{mission.title}</p>
        </div>
      </div>
      <dl>
        <KeyValue label="Date">
          <span className="inline-block first-letter:uppercase">
            {formatLongDate(mission.mission_date)}
          </span>
        </KeyValue>
        <KeyValue label="Horaire">{formatTimeRange(mission.start_time, mission.end_time)}</KeyValue>
        <KeyValue label="Montant estimé">{formatDirhams(mission.estimated_amount)}</KeyValue>
      </dl>
    </Card>
  );
}
