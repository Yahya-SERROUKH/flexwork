export default function Logo({ className = "w-28" }: { className?: string }) {
  return (
    <svg role="img" aria-label="Waggle" className={className} viewBox="0 0 357 106">
      <use href="/waggle-sprite.svg#logo" />
    </svg>
  );
}
