// Couleurs et formes de la maquette (waggle-code.html).
export const card = "grid grid-cols-1 content-start gap-4 rounded-2xl border border-[#dfe4ee] bg-white p-6";
export const input =
  "min-h-11 w-full rounded-[10px] border border-[#c5cee1] bg-white px-3.5 py-2 text-base text-[#1b2a4a]";
export const readOnlyInput =
  "min-h-11 w-full cursor-not-allowed rounded-[10px] border border-[#dfe4ee] bg-[#ebedf2] px-3.5 py-2 text-base text-[#56617b]";
const button =
  "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-sm font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-45";
export const primaryButton = `${button} border-[#2f5190] bg-[#2f5190] text-white hover:bg-[#26447b]`;
export const secondaryButton = `${button} border-[#c5cee1] bg-white text-[#2f5190] hover:bg-[#e6eaf3]`;
export const dangerButton = `${button} border-[#c5cee1] bg-white text-[#a32615] hover:bg-[#fbe1dd]`;
export const linkButton =
  "min-h-11 cursor-pointer rounded-full px-3 text-sm font-bold text-[#2f5190] hover:bg-[#e6eaf3] disabled:cursor-not-allowed disabled:opacity-45";
export const muted = "text-sm text-[#56617b]";
export const errorBox = "rounded-[10px] bg-[#fbe1dd] px-3.5 py-2 text-sm text-[#a32615]";
const tag = "inline-flex rounded-full px-2.5 py-1 text-[13px] font-medium whitespace-nowrap";
export const greenTag = `${tag} bg-[#e2f3ea] text-[#1b7047]`;
export const redTag = `${tag} bg-[#fbe1dd] text-[#a32615]`;
export const grayTag = `${tag} bg-[#ebedf2] text-[#56617b]`;
