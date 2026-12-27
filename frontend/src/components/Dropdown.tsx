import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

interface DropdownProps {
  /** Nom du bouton, inutile si son contenu a déjà un texte. */
  label?: string;
  trigger: ReactNode;
  triggerClassName: string;
  onOpen?: () => void;
  children: (close: () => void) => ReactNode;
}

/** Panneau ouvert par un bouton, fermé par Échap ou un clic à l'extérieur. */
export default function Dropdown(props: DropdownProps) {
  const { label, trigger, triggerClassName, onOpen, children } = props;
  const [isOpen, setIsOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setIsOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  function toggle() {
    if (!isOpen) onOpen?.();
    setIsOpen(!isOpen);
  }

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={toggle}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {isOpen && (
        <div className="absolute top-13 right-0 z-20 max-h-[70vh] w-80 max-w-[86vw] overflow-y-auto rounded-[14px] border border-line bg-white p-2 shadow-xl">
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  );
}
