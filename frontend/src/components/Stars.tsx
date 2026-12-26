import Icon from "./Icon";

/** Note déjà donnée, en lecture seule. */
export default function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} sur 5`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Icon
          key={star}
          name="star"
          filled
          className={`size-4 ${star <= rating ? "text-coral" : "text-line-strong"}`}
        />
      ))}
    </span>
  );
}
