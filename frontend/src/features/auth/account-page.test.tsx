import { expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ToastProvider from "../../components/ToastProvider";
import AuthProvider from "./AuthProvider";
import { AppRoutes } from "../../App";
import { fakeApi } from "../../test/fakeApi";
import { client } from "../../test/fixtures";

it("sends a signed-in client to the client dashboard", async () => {
  fakeApi({ "GET /auth/me": client });
  render(<MemoryRouter initialEntries={["/auth/espace"]}><ToastProvider><AuthProvider><AppRoutes /></AuthProvider></ToastProvider></MemoryRouter>);
  expect(await screen.findByRole("heading", { name: "Qui est libre ?" })).toBeVisible();
});
