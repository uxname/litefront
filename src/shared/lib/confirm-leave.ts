import { m } from "@generated/paraglide/messages";

/**
 * Asks before an action that would drop unsaved edits; true means go on.
 *
 * For actions the router's `useBlocker` cannot stop in time: signing out and
 * switching the language. It finds out whether anything is unsaved by sending the
 * event the browser sends before a page closes: a form that guards itself with
 * `enableBeforeUnload` cancels it, so no form has to register anywhere else.
 */
export const confirmLeave = (): boolean =>
  window.dispatchEvent(new Event("beforeunload", { cancelable: true })) ||
  window.confirm(m.profile_unsaved_confirm());
