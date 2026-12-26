import type { ComponentProps } from "react";

/** Grand bandeau bleu, décoré par les barres obliques du W de Waggle. */
export default function Hero({ className = "", children, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={`relative isolate overflow-hidden rounded-3xl bg-brand p-[18px] text-white sm:p-7 ${className}`}
      {...props}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 300 200"
        preserveAspectRatio="none"
        className="absolute inset-y-0 right-0 -z-10 h-full w-[300px] opacity-40 sm:opacity-100"
      >
        <path d="M20 0H70L132 200H82Z" className="fill-brand-dark" />
        <path d="M110 0H160L222 200H172Z" className="fill-brand-dark" />
        <path d="M250 0H300L238 200H188Z" className="fill-coral" />
      </svg>
      {children}
    </section>
  );
}
