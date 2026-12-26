import { create } from "zustand";

/**
 * Set once the backend says this account is blocked. Never cleared: the way out
 * is a sign-out that reloads the page.
 */
export const useAccountBlocked = create(() => false);

export const blockAccount = (): void => useAccountBlocked.setState(true, true);
