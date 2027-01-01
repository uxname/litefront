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

/**
 * Did the server say no? Without an answer, or after its own failure, nobody
 * knows whether the change was saved.
 */
export const isRefusal = (error: CombinedError): boolean => {
  const code = errorCode(error);
  if (code !== undefined) return code !== "INTERNAL_SERVER_ERROR";
  // From in front of GraphQL: a 429 is a no, a lost connection or a 502 is not.
  const status = error.response?.status;
  return status >= 400 && status < 500;
};

/** What happened to a change, in words. */
export const changeErrorMessage = (error: CombinedError): string => {
  if (!isRefusal(error)) return m.people_change_unknown();
  return (MESSAGES[String(errorCode(error))] ?? m.people_change_error)();
};
