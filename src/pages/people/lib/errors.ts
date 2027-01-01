import { m } from "@generated/paraglide/messages";
import type { CombinedError } from "urql";

export const errorCode = (error: CombinedError): unknown =>
  error.graphQLErrors[0]?.extensions?.code;

const MESSAGES: Record<string, () => string> = {
  FORBIDDEN: m.people_error_forbidden,
  LAST_ADMIN: m.people_error_last_admin,
  SELF_BLOCK: m.people_error_self_block,
  NOT_FOUND: m.people_error_not_found,
  UNAUTHENTICATED: m.auth_session_expired,
};

/** What happened to a change, in words; anything unknown may be tried again. */
export const changeErrorMessage = (error: CombinedError): string =>
  (MESSAGES[String(errorCode(error))] ?? m.people_change_error)();
