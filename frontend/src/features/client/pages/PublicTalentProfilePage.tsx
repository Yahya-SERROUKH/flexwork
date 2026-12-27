import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { errorMessage } from "../../../api/client";
import Avatar from "../../../components/Avatar";
import BackLink from "../../../components/BackLink";
import Badge from "../../../components/Badge";
import { Button, ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { ErrorMessage, Loading, Notice } from "../../../components/Feedback";
import Hero from "../../../components/Hero";
import Icon from "../../../components/Icon";
import KeyValue from "../../../components/KeyValue";
import PageTitle from "../../../components/PageTitle";
import Stars from "../../../components/Stars";
import { useQuery } from "../../../hooks/useQuery";
import { useToast } from "../../../hooks/useToast";
import { formatDirhams } from "../../../utils/currency";
import { formatInstantDate } from "../../../utils/date";
import { readSlot } from "../../search/criteria";
import { getTalent, setFavorite } from "../api";
import ReliabilityPanel from "../components/ReliabilityPanel";
import WeeklySchedule from "../components/WeeklySchedule";
import { LEVEL_LABELS, badgeLabel, workModesLabel } from "../labels";
import type { TalentProfile, TalentReview } from "../types";

const SECTION_TITLE = "text-xl font-bold";

export default function PublicTalentProfilePage() {
  const { talentId = "" } = useParams();
  const { search } = useLocation();
  const talent = useQuery(`talent:${talentId}`, (signal) => getTalent(talentId, signal));

  return (
    <>
      <BackLink to={{ pathname: "/client/recherche", search }}>Résultats</BackLink>
      {talent.error && <ErrorMessage message={talent.error} onRetry={talent.reload} />}
      {!talent.data && !talent.error && <Loading />}
      {talent.data && <Profile talent={talent.data} search={search} onChange={talent.setData} />}
    </>
  );
}

interface ProfileProps {
  talent: TalentProfile;
  search: string;
  onChange: (talent: TalentProfile) => void;
}

function Profile({ talent, search, onChange }: ProfileProps) {
  return (
    <>
      <ProfileHeader talent={talent} />
      {talent.is_paused && (
        <Notice>
          {talent.first_name} est en pause en ce moment. Certaines dates peuvent être indisponibles.
        </Notice>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-[18px]">
          <Card className="grid gap-[18px]">
            <div>
              <h2 className={SECTION_TITLE}>À propos</h2>
              <p className="whitespace-pre-line">
                {talent.bio ?? `${talent.first_name} n’a pas encore écrit sa présentation.`}
              </p>
            </div>
            <div>
              <h2 className={SECTION_TITLE}>Compétences</h2>
              <dl>
                {talent.skills.map((skill) => (
                  <KeyValue key={skill.id} label={skill.name}>
                    {LEVEL_LABELS[skill.level]}
                  </KeyValue>
                ))}
              </dl>
            </div>
          </Card>
          <Card className="grid gap-[18px]">
            <h2 className={SECTION_TITLE}>Semaine habituelle</h2>
            <WeeklySchedule
              slots={talent.weekly_slots}
              searched={readSlot(new URLSearchParams(search))}
            />
          </Card>
          <Card className="grid gap-[18px]">
            <h2 className={SECTION_TITLE}>Avis</h2>
            {talent.reviews.length === 0 && (
              <p className="text-muted">Aucun avis pour le moment.</p>
            )}
            {talent.reviews.map((review) => (
              <Review key={review.author + review.created_at} review={review} />
            ))}
          </Card>
        </div>
        <Card className="grid gap-[18px]">
          <ReliabilityPanel
            reliability={talent.reliability}
            completedMissions={talent.completed_missions}
          />
          {talent.hourly_rate !== null && (
            <dl className="border-t border-line">
              <KeyValue label="Tarif horaire">
                <span className="text-xl">{formatDirhams(talent.hourly_rate)}</span>
              </KeyValue>
            </dl>
          )}
          <ButtonLink to={{ pathname: `/client/talents/${talent.id}/proposer`, search }}>
            Proposer une mission
          </ButtonLink>
          <FavoriteButton talent={talent} onChange={onChange} />
        </Card>
      </div>
    </>
  );
}

function ProfileHeader({ talent }: { talent: TalentProfile }) {
  const name = `${talent.first_name} ${talent.last_name}`;
  return (
    <Hero className="flex flex-wrap items-center gap-[22px]">
      <Avatar
        name={name}
        picture={talent.profile_picture}
        className="size-[120px] text-[40px] ring-4 ring-white/25"
      />
      <div className="grid grow gap-2">
        <PageTitle>{name}</PageTitle>
        <p className="flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-white/85">
          <span className="first-letter:uppercase">{talent.status_label}</span>
          {talent.zone && (
            <span className="inline-flex items-center gap-1">
              <Icon name="pin" className="size-[15px]" />
              {talent.zone}
            </span>
          )}
          {talent.skills.length > 0 && (
            <span>{workModesLabel(talent.skills.map((skill) => skill.work_mode))}</span>
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          {talent.badges.map((badge) => (
            <Badge key={badge} tone="green">
              <Icon name="shield" className="size-3.5" />
              {badgeLabel(badge)}
            </Badge>
          ))}
        </div>
      </div>
    </Hero>
  );
}

function Review({ review }: { review: TalentReview }) {
  return (
    <article>
      <Stars rating={review.rating} />
      {review.comment && <p className="break-words">{review.comment}</p>}
      <p className="text-[13px] text-muted">
        {review.author}, {formatInstantDate(review.created_at)}
      </p>
    </article>
  );
}

function FavoriteButton({ talent, onChange }: Omit<ProfileProps, "search">) {
  const showToast = useToast();
  const [isSaving, setIsSaving] = useState(false);

  async function toggle() {
    setIsSaving(true);
    try {
      await setFavorite(talent.id, !talent.is_favorite);
      onChange({ ...talent, is_favorite: !talent.is_favorite });
    } catch (error) {
      showToast(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Button
      variant="outline"
      aria-pressed={talent.is_favorite}
      disabled={isSaving}
      onClick={() => void toggle()}
    >
      <Icon
        name="heart"
        filled={talent.is_favorite}
        className={`size-[17px] ${talent.is_favorite ? "text-coral" : ""}`}
      />
      {talent.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
    </Button>
  );
}
