import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ToastContext } from "../hooks/useToast";

const DURATION_MS = 5000;

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const showToast = useCallback((message: string) => setToast({ message }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={showToast}>
      {children}
      <div role="status" className="fixed bottom-20 lg:bottom-6 left-1/2 z-50 -translate-x-1/2">
        {toast && (
          <p className="w-max max-w-[92vw] rounded-3xl bg-ink px-5 py-3 font-semibold text-white shadow-xl">
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
