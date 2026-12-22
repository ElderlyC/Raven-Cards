import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the translation form", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { name: "Translate" }),
    ).toBeInTheDocument();
  });
});
