import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmLeave } from "./confirm-leave";

/** What the router does for a form with unsaved edits. */
const guard = (e: Event) => e.preventDefault();

afterEach(() => {
  window.removeEventListener("beforeunload", guard);
  vi.restoreAllMocks();
});

describe("confirmLeave", () => {
  it("goes on without a question when nothing is unsaved", () => {
    const confirm = vi.spyOn(window, "confirm");
    expect(confirmLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it.each([true, false])("returns the answer %s to unsaved edits", (answer) => {
    window.addEventListener("beforeunload", guard);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(answer);
    expect(confirmLeave()).toBe(answer);
    expect(confirm).toHaveBeenCalledWith("profile_unsaved_confirm");
  });
});
