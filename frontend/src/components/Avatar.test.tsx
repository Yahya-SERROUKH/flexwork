import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import Avatar from "./Avatar";

it("affiche les initiales sans photo", () => {
  render(<Avatar name="Nadia El Fassi" />);
  expect(screen.getByText("NE")).toBeVisible();
});

it("revient aux initiales quand la photo ne se charge pas", () => {
  const { container } = render(<Avatar name="Omar Tazi" picture="/absente.jpg" />);
  const image = container.querySelector("img");
  expect(image).toHaveAttribute("src", "/absente.jpg");
  if (image) fireEvent.error(image);
  expect(screen.getByText("OT")).toBeVisible();
});
