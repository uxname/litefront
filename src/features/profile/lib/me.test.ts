import { describe, expect, it } from "vitest";
import { resolveAvatarUrl, resolveDisplayName } from "./me";

describe("resolveAvatarUrl", () => {
  it("prefers the backend avatarUrl", () => {
    expect(
      resolveAvatarUrl({ avatarUrl: "be.png" }, { picture: "claim.png" }),
    ).toBe("be.png");
  });

  it("falls back to a string picture claim", () => {
    expect(
      resolveAvatarUrl({ avatarUrl: null }, { picture: "claim.png" }),
    ).toBe("claim.png");
  });

  it("ignores a non-string picture claim", () => {
    expect(resolveAvatarUrl({ avatarUrl: null }, { picture: 42 })).toBeNull();
  });

  it("returns null when nothing is available", () => {
    expect(resolveAvatarUrl(null, null)).toBeNull();
    expect(resolveAvatarUrl(undefined, undefined)).toBeNull();
    expect(resolveAvatarUrl({ avatarUrl: null }, {})).toBeNull();
  });
});

describe("resolveDisplayName", () => {
  it("prefers the backend displayName", () => {
    expect(
      resolveDisplayName(
        { displayName: "Ada" },
        { name: "Claim Name", email: "a@b.c" },
      ),
    ).toBe("Ada");
  });

  it("falls back to a string name claim", () => {
    expect(
      resolveDisplayName(
        { displayName: null },
        { name: "Claim Name", email: "a@b.c" },
      ),
    ).toBe("Claim Name");
  });

  it("falls back to the email claim when name is absent or non-string", () => {
    expect(
      resolveDisplayName({ displayName: null }, { name: 99, email: "a@b.c" }),
    ).toBe("a@b.c");
    expect(resolveDisplayName({ displayName: null }, { email: "a@b.c" })).toBe(
      "a@b.c",
    );
  });

  it("returns undefined when no source resolves to a string", () => {
    expect(resolveDisplayName(null, null)).toBeUndefined();
    expect(resolveDisplayName({ displayName: null }, {})).toBeUndefined();
    expect(
      resolveDisplayName({ displayName: null }, { name: 1, email: 2 }),
    ).toBeUndefined();
  });
});
