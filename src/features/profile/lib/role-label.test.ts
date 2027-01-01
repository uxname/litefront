import { describe, expect, it } from "vitest";
import { roleLabel } from "./role-label";

describe("roleLabel", () => {
  it("names each role, an unknown one as the least privileged", () => {
    expect(roleLabel("ADMIN")).toBe("role_admin");
    expect(roleLabel("USER")).toBe("role_user");
    expect(roleLabel("SOMETHING_ELSE")).toBe("role_user");
  });
});
