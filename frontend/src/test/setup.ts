import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);
// Le premier affichage peut dépasser la seconde par défaut sur une machine chargée.
configure({ asyncUtilTimeout: 10_000 });

// jsdom n'implémente ni les fenêtres modales natives ni le défilement.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.open = false;
};
window.scrollTo = () => {};
