import { MeDocument, type MeQuery } from "@generated/graphql";
import { useQuery } from "urql";

/**
 * Subset of OIDC ID-token claims read about the user. Each field is `unknown`
 * because the provider gives no static guarantee of its presence or type, so
 * every read is runtime-narrowed before use.
 */
export interface ProfileClaims {
  picture?: unknown;
  name?: unknown;
  email?: unknown;
  email_verified?: unknown;
}

/** The auth state, handed in: a feature may not import `@features/auth`. */
interface MeAuth {
  isAuthenticated: boolean;
  user?: { profile: ProfileClaims } | null;
}

/** Uploaded avatar, else the provider's `picture` claim, else `null`. */
export const resolveAvatarUrl = (
  me: Pick<MeQuery["me"], "avatarUrl"> | null | undefined,
  claims: ProfileClaims | null | undefined,
): string | null =>
  me?.avatarUrl ??
  (typeof claims?.picture === "string" ? claims.picture : null);

/** Backend `displayName`, else the `name` claim, else `email`, else `undefined`. */
export const resolveDisplayName = (
  me: Pick<MeQuery["me"], "displayName"> | null | undefined,
  claims: ProfileClaims | null | undefined,
): string | undefined =>
  me?.displayName ??
  (typeof claims?.name === "string" ? claims.name : undefined) ??
  (typeof claims?.email === "string" ? claims.email : undefined);

/**
 * Who the user is, for the header and the account page. A guest sends no request.
 * A mutation returning the Profile updates it through the normalized cache.
 */
export const useMe = (auth: MeAuth) => {
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MeDocument,
    pause: !auth.isAuthenticated,
  });
  const me = auth.isAuthenticated ? data?.me : undefined;
  const claims = auth.user?.profile;
  return {
    me,
    fetching,
    error,
    refetch,
    avatarUrl: resolveAvatarUrl(me, claims),
    displayName: resolveDisplayName(me, claims),
  };
};
