import { useEffect, useRef } from "react";

/**
 * Browsers restore form values from the back/forward cache when the user
 * navigates back to a credential form. Reset the form whenever that happens
 * (pageshow with persisted=true) so email/password never reappear.
 */
export function useResetOnBfcache(reset: () => void): void {
  const resetRef = useRef(reset);
  resetRef.current = reset;

  useEffect(() => {
    const handler = (event: PageTransitionEvent) => {
      if (event.persisted) {
        resetRef.current();
      }
    };
    window.addEventListener("pageshow", handler);
    return () => window.removeEventListener("pageshow", handler);
  }, []);
}
