import { useState } from "react";

interface AvatarProps {
  name: string;
  picture?: string | null;
  className?: string;
}

const TONES = [
  "bg-ink text-white",
  "bg-peach text-ink",
  "bg-success text-white",
  "bg-sand text-ink",
  "bg-clay text-white",
  "bg-sky text-ink",
];

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

/** Toujours la même couleur pour une même personne, d'un écran à l'autre. */
function toneOf(name: string): string {
  let sum = 0;
  for (const letter of name) sum += letter.charCodeAt(0);
  return TONES[sum % TONES.length];
}

/** Photo ronde, ou monogramme sans photo utilisable. Le nom est toujours écrit à côté. */
export default function Avatar({
  name,
  picture,
  className = "size-[38px] text-[13px]",
}: AvatarProps) {
  const [brokenPicture, setBrokenPicture] = useState<string | null>(null);
  const shape = `shrink-0 rounded-full ${className}`;
  if (picture && picture !== brokenPicture) {
    return (
      <img
        src={picture}
        alt=""
        onError={() => setBrokenPicture(picture)}
        className={`object-cover ${shape}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`grid place-items-center font-bold tracking-tight ${toneOf(name)} ${shape}`}
    >
      {initials(name)}
    </span>
  );
}
