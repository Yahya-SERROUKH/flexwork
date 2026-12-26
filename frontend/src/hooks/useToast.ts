import { createContext, use } from "react";

export type ShowToast = (message: string) => void;

export const ToastContext = createContext<ShowToast | null>(null);

/** Renvoie une fonction qui affiche un court message en bas de l'écran. */
export function useToast(): ShowToast {
  const showToast = use(ToastContext);
  if (!showToast) throw new Error("useToast doit être utilisé dans ToastProvider");
  return showToast;
}
