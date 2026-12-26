export type IconName =
  | "bell"
  | "bolt"
  | "book"
  | "brief"
  | "card"
  | "clock"
  | "cup"
  | "down"
  | "gear"
  | "heart"
  | "help"
  | "lang"
  | "left"
  | "menu"
  | "out"
  | "pen"
  | "pin"
  | "qr"
  | "search"
  | "shield"
  | "star"
  | "users"
  | "video"
  | "warn"
  | "x";

interface IconProps {
  name: IconName;
  className?: string;
  filled?: boolean;
}

export default function Icon({ name, className = "size-5", filled = false }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke={name === "star" ? "none" : "currentColor"}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <use href={`/waggle-sprite.svg#${name}`} />
    </svg>
  );
}
