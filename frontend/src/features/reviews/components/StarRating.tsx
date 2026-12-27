import { useState } from "react";
import Icon from "../../../components/Icon";
import { RATING_LABELS } from "../labels";

interface StarRatingProps {
  value: number;
  error: string;
  onChange: (rating: number) => void;
}

/** Vrais boutons radio : utilisables au clavier et avec un lecteur d'écran. */
export default function StarRating({ value, error, onChange }: StarRatingProps) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;

  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-[13px] font-medium text-muted">Note</legend>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="-ml-1.5 flex" onPointerLeave={() => setHovered(0)}>
          {[1, 2, 3, 4, 5].map((star) => (
            <label
              key={star}
              onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(star)}
              className="grid size-12 cursor-pointer place-items-center rounded-xl has-focus-visible:outline-3 has-focus-visible:outline-[#86a5dd]"
            >
              <input
                type="radio"
                name="rating"
                value={star}
                checked={value === star}
                onChange={() => onChange(star)}
                aria-label={`${star} sur 5`}
                className="sr-only"
              />
              <Icon
                name="star"
                filled
                className={`size-9 transition-colors ${star <= shown ? "text-coral" : "text-line-strong"}`}
              />
            </label>
          ))}
        </div>
        <b aria-hidden="true">{RATING_LABELS[shown]}</b>
      </div>
      {error && (
        <p role="alert" className="text-[13px] font-medium text-danger-ink">
          {error}
        </p>
      )}
    </fieldset>
  );
}
