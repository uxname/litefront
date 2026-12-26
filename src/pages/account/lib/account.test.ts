import { CombinedError } from "urql";
import { describe, expect, it } from "vitest";
import {
  accountChangeMessage,
  buildSecurityActions,
  formatMemberSince,
  isSessionExpired,
  resolveAvatarUrl,
  resolveDisplayName,
  resolveEmail,
  resolveEmailVerified,
  roleLabel,
} from "./account";

// The global setup mocks m.* to return the literal message key.
describe("accountChangeMessage", () => {
  it("says nothing without Logto's success mark", () => {
    expect(accountChangeMessage(undefined, "email")).toBeNull();
  });

  it("names the action Logto reports", () => {
    expect(accountChangeMessage("email")).toBe("account_changed_email");
    expect(accountChangeMessage("password")).toBe("account_changed_password");
  });

  it("falls back to the action our return address names", () => {
    expect(accountChangeMessage("true", "authenticator-app")).toBe(
      "account_changed_mfa",
    );
    expect(accountChangeMessage("true", "passkey/add")).toBe(
      "account_changed_passkey",
    );
  });

  it("gives the general message for an action it cannot name", () => {
    expect(accountChangeMessage("true")).toBe("account_changed");
    expect(accountChangeMessage("phone", "phone")).toBe("account_changed");
  });

  it("reads no inherited object key from the URL as an action", () => {
    for (const key of ["__proto__", "constructor", "toString", "valueOf"]) {
      expect(accountChangeMessage(key)).toBe("account_changed");
      expect(accountChangeMessage("true", key)).toBe("account_changed");
    }
  });

  it('takes show_success="false" as no success', () => {
    expect(accountChangeMessage("false", "email")).toBeNull();
  });
});

describe("isSessionExpired", () => {
  const withCode = (code: string) =>
    new CombinedError({
      graphQLErrors: [{ message: "x", extensions: { code } }],
    });

  it("is true only for a refused token, not for an outage", () => {
    expect(isSessionExpired(withCode("UNAUTHENTICATED"))).toBe(true);
    expect(isSessionExpired(withCode("SERVICE_UNAVAILABLE"))).toBe(false);
    expect(
      isSessionExpired(new CombinedError({ networkError: new Error("down") })),
    ).toBe(false);
  });
});

describe("buildSecurityActions", () => {
  it("lists the four self-service actions in order", () => {
    const actions = buildSecurityActions();
    expect(actions.map((a) => a.action)).toEqual([
      "email",
      "password",
      "authenticator-app",
      "passkey/add",
    ]);
  });

  it("resolves each title through paraglide", () => {
    // The global setup mocks m.* to return the literal message key.
    const titles = buildSecurityActions().map((a) => a.title);
    expect(titles).toEqual([
      "change_email",
      "change_password",
      "manage_mfa",
      "manage_passkey",
    ]);
  });

  it("attaches a lucide icon component to every action", () => {
    for (const { icon } of buildSecurityActions()) {
      expect(icon).toBeTypeOf("object");
    }
  });
});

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

describe("resolveEmail", () => {
  it("returns a string email claim", () => {
    expect(resolveEmail({ email: "a@b.c" })).toBe("a@b.c");
  });

  it("returns undefined for a missing or non-string email", () => {
    expect(resolveEmail(null)).toBeUndefined();
    expect(resolveEmail(undefined)).toBeUndefined();
    expect(resolveEmail({})).toBeUndefined();
    expect(resolveEmail({ email: 123 })).toBeUndefined();
  });
});

describe("resolveEmailVerified", () => {
  it("returns the boolean email_verified claim", () => {
    expect(resolveEmailVerified({ email_verified: true })).toBe(true);
    expect(resolveEmailVerified({ email_verified: false })).toBe(false);
  });

  it("returns undefined for a missing or non-boolean value", () => {
    expect(resolveEmailVerified(null)).toBeUndefined();
    expect(resolveEmailVerified(undefined)).toBeUndefined();
    expect(resolveEmailVerified({})).toBeUndefined();
    expect(resolveEmailVerified({ email_verified: "true" })).toBeUndefined();
  });
});

describe("formatMemberSince", () => {
  it("formats a timestamp as the UTC calendar day in the current locale", () => {
    // No locale is set in jsdom, so paraglide falls back to its base locale, "en".
    expect(formatMemberSince("2024-01-15T00:00:00.000Z")).toBe("Jan 15, 2024");
    // A late-evening UTC instant still maps to the same UTC calendar day,
    // whatever the runner's timezone.
    expect(formatMemberSince("2024-01-15T23:30:00.000Z")).toBe("Jan 15, 2024");
  });

  it("returns undefined for an empty, missing or invalid value", () => {
    expect(formatMemberSince(undefined)).toBeUndefined();
    expect(formatMemberSince(null)).toBeUndefined();
    expect(formatMemberSince("")).toBeUndefined();
    expect(formatMemberSince("not-a-date")).toBeUndefined();
  });
});

describe("roleLabel", () => {
  it("labels ADMIN with the admin message", () => {
    expect(roleLabel("ADMIN")).toBe("role_admin");
  });

  it("labels any non-admin role with the user message", () => {
    expect(roleLabel("USER")).toBe("role_user");
    expect(roleLabel("SOMETHING_ELSE")).toBe("role_user");
  });
});
