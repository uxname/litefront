import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CombinedError } from "urql";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfileForm } from "./ProfileForm";

const { run, toastSuccess } = vi.hoisted(() => ({
  run: vi.fn(async (): Promise<{ error?: Error }> => ({})),
  toastSuccess: vi.fn(),
}));

vi.mock("urql", async (importOriginal) => ({
  ...(await importOriginal<typeof import("urql")>()),
  useMutation: () => [{ fetching: false }, run],
}));
vi.mock("@shared/ui/sonner", () => ({ toast: { success: toastSuccess } }));
vi.mock("@tanstack/react-router", () => ({ useBlocker: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  vi.clearAllMocks();
});

const profile = {
  avatarUrl: "https://example.com/a.png",
  displayName: "Ada",
  bio: null,
};

const remove = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(
    screen.getByRole("button", { name: "profile_avatar_remove" }),
  );
  expect(run).not.toHaveBeenCalled();
  await user.click(
    screen.getByRole("button", { name: "profile_avatar_remove_confirm" }),
  );
};

describe("Remove photo", () => {
  it("is offered only with an uploaded avatar", () => {
    render(<ProfileForm profile={{ ...profile, avatarUrl: null }} />);
    expect(
      screen.queryByRole("button", { name: "profile_avatar_remove" }),
    ).not.toBeInTheDocument();
  });

  it("asks, removes, keeps unsaved edits and moves the focus", async () => {
    // jsdom never loads images: stand in an already-loaded one.
    vi.stubGlobal(
      "Image",
      class {
        complete = true;
        naturalWidth = 1;
        addEventListener() {}
        removeEventListener() {}
      },
    );
    const user = userEvent.setup();
    const { rerender } = render(<ProfileForm profile={profile} />);
    await user.type(screen.getByLabelText("profile_bio"), "Draft");
    // The cache drops the avatar before the mutation resolves.
    run.mockImplementationOnce(async () => {
      rerender(<ProfileForm profile={{ ...profile, avatarUrl: null }} />);
      return {};
    });
    await remove(user);

    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("profile_bio")).toHaveValue("Draft");
    expect(
      screen.queryByRole("img", { name: "profile_avatar" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "profile_avatar_upload" }),
      ).toHaveFocus(),
    );
    // The draft is still unsaved, the removed avatar is not sent again.
    await user.click(screen.getByRole("button", { name: "profile_save" }));
    await waitFor(() =>
      expect(run).toHaveBeenLastCalledWith({ input: { bio: "Draft" } }),
    );
  });

  it.each([
    [undefined, "profile_avatar_remove_error"],
    ["UNAUTHENTICATED", "auth_session_expired"],
  ])("says why it failed (%s) and stays open", async (code, text) => {
    run.mockResolvedValueOnce({
      error: new CombinedError({
        graphQLErrors: [{ message: "x", extensions: { code } }],
      }),
    });
    const user = userEvent.setup();
    render(<ProfileForm profile={profile} />);
    await remove(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "common_cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
