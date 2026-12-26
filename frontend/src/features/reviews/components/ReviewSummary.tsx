import Badge from "../../../components/Badge";
import Stars from "../../../components/Stars";
import { formatInstantDate } from "../../../utils/date";
import { PUNCTUALITY_LABELS } from "../labels";
import type { MissionReview } from "../types";

export default function ReviewSummary({ review }: { review: MissionReview }) {
  return (
    <div className="grid gap-1.5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars rating={review.rating} />
        {review.punctuality !== null && (
          <Badge tone={review.punctuality === 3 ? "green" : "peach"}>
            {PUNCTUALITY_LABELS[review.punctuality]}
          </Badge>
        )}
        <span className="text-[13px] text-muted">
          Publié le {formatInstantDate(review.created_at)}
        </span>
      </p>
      {review.comment && <p className="break-words whitespace-pre-line">{review.comment}</p>}
    </div>
  );
}
