import type { ProfileRole } from "@generated/graphql";
import { m } from "@generated/paraglide/messages";

/** Map a profile role to its localized label. */
export const roleLabel = (role: ProfileRole | string): string => {
  switch (role) {
    case "ADMIN":
      return m.role_admin();
    case "USER":
      return m.role_user();
    default:
      // Unknown/unhandled roles fall back to the least-privileged label.
      return m.role_user();
  }
};
