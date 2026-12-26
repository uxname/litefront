import { UpdateProfileDocument } from "@generated/graphql";
import { useBlocker } from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UploadError, uploadAvatar } from "../api/upload-avatar";
import { ProfileForm } from "./ProfileForm";

// vi.mock factories run before this file's own statements, so the spies they
// hand out have to be created in vi.hoisted.
const { executeMutation, useMutation, toastSuccess, toastError } = vi.hoisted(
  () => {
    const executeMutation = vi.fn(
      async (): Promise<{ error?: Error; data?: unknown }> => ({
        error: undefined,
        data: {},
      }),
    );
    return {
      executeMutation,
      // urql's hook returns the tuple [result, executeMutation].
      useMutation: vi.fn(() => [{ fetching: false }, executeMutation]),
      toastSuccess: vi.fn(),
      toastError: vi.fn(),
    };
  },
);

// The form runs its mutation through urql's `useMutation`; replace just that
// hook so the test needs no urql provider. The generated module stays real, so
// the document the form hands to urql is the one the codegen produced.
vi.mock("urql", async (importOriginal) => ({
  ...(await importOriginal<typeof import("urql")>()),
  useMutation,
}));

vi.mock("@shared/ui/sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

// The unsaved-changes guard needs a router; the form is tested without one.
vi.mock("@tanstack/react-router", () => ({ useBlocker: vi.fn() }));

// Avatar upload talks to a REST endpoint; stub it so nothing hits the network.
vi.mock("../api/upload-avatar", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/upload-avatar")>()),
  uploadAvatar: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const sampleProfile = {
  avatarUrl: "https://example.com/avatar.png",
  displayName: "Ada Lovelace",
  bio: "Mathematician and writer.",
};

describe("ProfileForm", () => {
  it("renders the form with its fields and save button", () => {
    render(<ProfileForm profile={sampleProfile} />);

    // displayName + bio inputs and the submit button are present.
    expect(screen.getByLabelText("profile_display_name")).toBeInTheDocument();
    expect(screen.getByLabelText("profile_bio")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "profile_save" }),
    ).toBeInTheDocument();
  });

  it("populates the inputs from the supplied profile", () => {
    render(<ProfileForm profile={sampleProfile} />);

    expect(screen.getByLabelText("profile_display_name")).toHaveValue(
      "Ada Lovelace",
    );
    expect(screen.getByLabelText("profile_bio")).toHaveValue(
      "Mathematician and writer.",
    );
  });

  it("renders the avatar image when the profile has an avatarUrl", () => {
    // Radix shows the <img> only once the browser reports it loaded; jsdom
    // never loads images, so stand in an already-loaded one.
    vi.stubGlobal(
      "Image",
      class {
        complete = true;
        naturalWidth = 1;
        addEventListener() {}
        removeEventListener() {}
      },
    );
    render(<ProfileForm profile={sampleProfile} />);

    const img = screen.getByRole("img", { name: "profile_avatar" });
    expect(img).toHaveAttribute("src", "https://example.com/avatar.png");
  });

  it("falls back to the placeholder icon when there is no avatarUrl", () => {
    render(<ProfileForm profile={{ ...sampleProfile, avatarUrl: null }} />);

    expect(
      screen.queryByRole("img", { name: "profile_avatar" }),
    ).not.toBeInTheDocument();
  });

  it("refuses to save when the form is pristine", () => {
    render(<ProfileForm profile={sampleProfile} />);

    // aria-disabled keeps the button focusable; the submit itself is refused.
    const save = screen.getByRole("button", { name: "profile_save" });
    expect(save).toHaveAttribute("aria-disabled", "true");
    fireEvent.submit(save.closest("form") as HTMLFormElement);
    expect(executeMutation).not.toHaveBeenCalled();
  });

  it("renders empty inputs when profile fields are null", () => {
    render(
      <ProfileForm
        profile={{ avatarUrl: null, displayName: null, bio: null }}
      />,
    );

    expect(screen.getByLabelText("profile_display_name")).toHaveValue("");
    expect(screen.getByLabelText("profile_bio")).toHaveValue("");
  });

  const emptyProfile = { avatarUrl: null, displayName: null, bio: null };

  it("submits only changed fields via updateProfile", async () => {
    const user = userEvent.setup();
    render(<ProfileForm profile={emptyProfile} />);

    await user.type(screen.getByLabelText("profile_display_name"), "Ann");
    await user.click(screen.getByRole("button", { name: "profile_save" }));

    await waitFor(() => expect(executeMutation).toHaveBeenCalledTimes(1));
    expect(executeMutation).toHaveBeenCalledWith({
      input: { displayName: "Ann" },
    });
    // The operation is the generated document, not a hand-written query string.
    expect(useMutation).toHaveBeenCalledWith(UpdateProfileDocument);
    expect(toastSuccess).toHaveBeenCalled();
  });

  it("sends an emptied field as an empty string so it gets cleared", async () => {
    const user = userEvent.setup();
    render(<ProfileForm profile={sampleProfile} />);

    await user.clear(screen.getByLabelText("profile_display_name"));
    await user.click(screen.getByRole("button", { name: "profile_save" }));

    await waitFor(() =>
      expect(executeMutation).toHaveBeenCalledWith({
        input: { displayName: "" },
      }),
    );
  });

  it("explains under the control why a picked file was rejected", async () => {
    const { container } = render(<ProfileForm profile={sampleProfile} />);
    const fileInput = container.querySelector('input[type="file"]')!;

    fireEvent.change(fileInput, {
      target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] },
    });
    expect(
      await screen.findByText("profile_avatar_invalid_type"),
    ).toBeInTheDocument();

    const huge = new File(["x"], "big.png", { type: "image/png" });
    Object.defineProperty(huge, "size", { value: 6 * 1024 * 1024 });
    fireEvent.change(fileInput, { target: { files: [huge] } });
    expect(
      await screen.findByText("profile_avatar_too_large"),
    ).toBeInTheDocument();
  });

  it("keeps the focus on the save button through a save", async () => {
    const user = userEvent.setup();
    render(<ProfileForm profile={emptyProfile} />);
    await user.type(screen.getByLabelText("profile_display_name"), "Ann");
    const save = screen.getByRole("button", { name: "profile_save" });
    save.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(save).toHaveFocus();
  });

  it("sends one request however often the button is pressed", async () => {
    let finish: (result: object) => void = () => {};
    executeMutation.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<ProfileForm profile={emptyProfile} />);
    fireEvent.change(screen.getByLabelText("profile_display_name"), {
      target: { value: "Ann" },
    });
    const save = screen.getByRole("button", { name: "profile_save" });
    await waitFor(() => expect(save).toHaveAttribute("aria-disabled", "false"));
    fireEvent.click(save);
    fireEvent.click(save);
    finish({ data: {} });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(executeMutation).toHaveBeenCalledTimes(1);
  });

  // The error line used to go only when the field lost the focus: pressing Save
  // did that, the button moved up from under the pointer and the click was lost.
  it("drops a field's error while it is being corrected", async () => {
    render(<ProfileForm profile={emptyProfile} />);
    const bio = screen.getByLabelText("profile_bio");
    fireEvent.change(bio, { target: { value: "x".repeat(1001) } });
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.change(bio, { target: { value: "x".repeat(1000) } });
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });

  it.each([
    [new Error("offline"), "profile_avatar_upload_error"],
    [new UploadError(400, ""), "profile_avatar_upload_error"],
    [new UploadError(401, ""), "auth_session_expired"],
    [new UploadError(413, ""), "profile_avatar_too_large"],
    [new UploadError(429, ""), "profile_avatar_upload_busy"],
    [new UploadError(503, ""), "profile_avatar_upload_busy"],
  ])("says under the control what to do about %s", async (error, text) => {
    vi.mocked(uploadAvatar).mockRejectedValueOnce(error);
    const { container } = render(<ProfileForm profile={emptyProfile} />);
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    });
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("keeps what is typed while a save is on its way, as unsaved", async () => {
    let finish: (result: object) => void = () => {};
    executeMutation.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    render(<ProfileForm profile={emptyProfile} />);
    const name = screen.getByLabelText("profile_display_name");
    const bio = screen.getByLabelText("profile_bio");
    await user.type(name, " Ann ");
    await user.type(bio, "One");
    const save = screen.getByRole("button", { name: "profile_save" });
    await user.click(save);
    await user.type(bio, " two");
    finish({ data: {} });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());

    expect(bio).toHaveValue("One two");
    // Untouched since: shown as the server keeps it, and no longer unsaved.
    expect(name).toHaveValue("Ann");
    await waitFor(() => expect(save).toHaveAttribute("aria-disabled", "false"));
    await user.click(save);
    await waitFor(() =>
      expect(executeMutation).toHaveBeenLastCalledWith({
        input: { bio: "One two" },
      }),
    );
    await waitFor(() => expect(save).toHaveAttribute("aria-disabled", "true"));
  });

  it("asks before leaving the page, not before a jump inside it", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<ProfileForm profile={emptyProfile} />);
    const options: unknown = vi.mocked(useBlocker).mock.lastCall?.[0];
    const { shouldBlockFn } = options as {
      shouldBlockFn: (args: object) => boolean;
    };
    const current = { pathname: "/account" };
    expect(shouldBlockFn({ current, next: current })).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    expect(shouldBlockFn({ current, next: { pathname: "/" } })).toBe(true);
  });

  it("keeps the reason next to the button when saving fails", async () => {
    executeMutation.mockResolvedValueOnce({ error: new Error("boom") });
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    const user = userEvent.setup();
    render(<ProfileForm profile={emptyProfile} />);

    await user.type(screen.getByLabelText("profile_display_name"), "Bob");
    await user.click(screen.getByRole("button", { name: "profile_save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "profile_save_error",
    );
    expect(screen.getByLabelText("profile_display_name")).toHaveValue("Bob");
    // Enter in a field submits with the button, and this message, off screen.
    expect(scrolled).toHaveBeenCalledWith({ block: "nearest" });

    // The next attempt takes the old message away.
    await user.click(screen.getByRole("button", { name: "profile_save" }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
