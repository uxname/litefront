import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Pagination } from "./pagination";

afterEach(cleanup);

const show = (page: number, pageCount: number) =>
  render(
    <Pagination
      page={page}
      pageCount={pageCount}
      link={(n, children) => <a href={`?page=${n}`}>{children}</a>}
    />,
  );

const items = () => screen.getAllByRole("listitem", { hidden: true });

describe("Pagination", () => {
  it("shows the ends, the neighbours and marks the current page", () => {
    show(7, 20);
    // Previous, 1, …, 6, 7, 8, …, 20, next.
    expect(items().map((li) => li.textContent)).toEqual([
      "",
      "1",
      "…",
      "6",
      "7",
      "8",
      "…",
      "20",
      "",
    ]);
    expect(screen.getByText("7")).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: "pagination_next" }),
    ).toHaveAttribute("href", "?page=8");
  });

  it("writes a gap of one page as that page", () => {
    show(4, 7);
    expect(items().map((li) => li.textContent)).toEqual([
      "",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "",
    ]);
  });

  it("offers no step past either end", () => {
    show(1, 2);
    expect(
      screen.getByRole("button", { name: "pagination_previous" }),
    ).toBeDisabled();
    cleanup();
    show(2, 2);
    expect(
      screen.getByRole("button", { name: "pagination_next" }),
    ).toBeDisabled();
  });
});
