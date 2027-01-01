import { describe, expect, it } from "vitest";
import { parsePeopleSearch, queryVariables } from "./search";

describe("parsePeopleSearch", () => {
  it("keeps what makes sense", () => {
    const search = { page: 3, q: "ada", role: "ADMIN", sort: "name" };
    expect(parsePeopleSearch(search)).toEqual(search);
  });

  it("drops defaults and nonsense", () => {
    expect(
      parsePeopleSearch({ page: 1, q: "", role: "ROOT", sort: "newest" }),
    ).toEqual({});
    expect(parsePeopleSearch({ page: -2, q: {}, sort: "toString" })).toEqual(
      {},
    );
    expect(parsePeopleSearch({ page: 2.5 })).toEqual({});
  });

  it("bounds what reaches the server", () => {
    expect(
      parsePeopleSearch({ page: 1e12, q: `\0${"a".repeat(200)}` }),
    ).toEqual({ page: 1_000_000, q: "a".repeat(100) });
    expect(parsePeopleSearch({ q: 42 })).toEqual({ q: "42" });
  });
});

describe("queryVariables", () => {
  it("asks for the first page in the server's order by default", () => {
    expect(queryVariables({})).toEqual({
      page: 1,
      filter: undefined,
      orderBy: undefined,
    });
  });

  it("passes search, role and sort", () => {
    expect(
      queryVariables({ page: 2, q: "a", role: "USER", sort: "name-desc" }),
    ).toEqual({
      page: 2,
      filter: { search: "a", role: "USER" },
      orderBy: { field: "DISPLAY_NAME", direction: "DESC" },
    });
  });
});
