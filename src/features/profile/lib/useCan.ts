import type { Permission } from "@generated/graphql";
import { useMe } from "./me";

/**
 * May the signed-in person do this? For hiding what the server would refuse;
 * the server is the guard. `known` is false until the answer has arrived.
 */
export const useCan = (
  auth: Parameters<typeof useMe>[0],
  permission: Permission,
) => {
  const { me, fetching, error, refetch } = useMe(auth);
  return {
    allowed: me?.permissions.includes(permission) ?? false,
    known: me !== undefined,
    fetching,
    error,
    refetch,
  };
};
