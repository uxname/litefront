import {
  type ProfileUpdateInput,
  UpdateProfileDocument,
} from "@generated/graphql";
import { m } from "@generated/paraglide/messages";
import { zodResolver } from "@hookform/resolvers/zod";
import { logError } from "@shared/lib/logger";
import { toast } from "@shared/ui/sonner";
import { useBlocker } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation } from "urql";
import { UploadError, uploadAvatar } from "../api/upload-avatar";
import { type ProfileFormValues, profileFormSchema } from "../model/schema";
import type { ProfileFormProps } from "../ui/ProfileForm";

// Client-side guards mirroring the backend upload allowlist (image/* up to 5 MB).
// They give immediate feedback and avoid a pointless round-trip; the server
// remains the trust boundary.
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
];

const FIELDS = ["displayName", "bio", "avatarUrl"] as const;

/** What the person can do about a refused or failed upload. */
const uploadErrorText = (error: unknown): string => {
  switch (error instanceof UploadError && error.status) {
    case 401:
      return m.auth_session_expired();
    case 413:
      return m.profile_avatar_too_large();
    case 429:
    case 503:
      return m.profile_avatar_upload_busy();
    default:
      return m.profile_avatar_upload_error();
  }
};

/**
 * Form logic for {@link ProfileForm}: react-hook-form setup, the avatar
 * upload handler (with its uploading state) and the dirty-field-diffed submit
 * that calls `updateProfile` and toasts the outcome. Kept separate so the
 * component is a pure render of this hook's return value.
 */
export const useProfileForm = ({ profile, accessToken }: ProfileFormProps) => {
  const [, updateProfile] = useMutation(UpdateProfileDocument);
  const [uploading, setUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    watch,
    reset,
    resetField,
    getFieldState,
    formState: { errors, isDirty, isSubmitting, dirtyFields },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    // Not onBlur: leaving a corrected field for the Save button would remove the
    // error line, move the button from under the pointer and lose the click.
    mode: "onChange",
    defaultValues: {
      displayName: profile.displayName ?? "",
      bio: profile.bio ?? "",
      avatarUrl: profile.avatarUrl ?? "",
    },
  });

  // No input holds it, and resetField ignores a field nobody registered.
  register("avatarUrl");
  const avatarUrl = watch("avatarUrl");

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow re-selecting the same file
    if (!file) return;

    // A rejected file is the user's to fix, so the reason sits under the
    // control instead of in a toast that disappears.
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError(m.profile_avatar_invalid_type());
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarError(m.profile_avatar_too_large());
      return;
    }

    setAvatarError(undefined);
    setUploading(true);
    try {
      const url = await uploadAvatar(file, accessToken);
      setValue("avatarUrl", url, { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      // The upload is a plain fetch, not a urql operation, so nothing else
      // reports it — without this the user got a message and the log nothing.
      logError("avatar_upload_failed", error);
      setAvatarError(uploadErrorText(error));
    } finally {
      setUploading(false);
    }
  };

  // The saved photo is gone; a newly picked, unsaved one stays pending.
  const handleAvatarRemoved = () => {
    const pending = getFieldState("avatarUrl").isDirty
      ? getValues("avatarUrl")
      : undefined;
    resetField("avatarUrl", { defaultValue: "" });
    if (pending !== undefined) {
      setValue("avatarUrl", pending, { shouldDirty: true });
    }
  };

  const save = async (values: ProfileFormValues, sent: ProfileFormValues) => {
    setSaveError(undefined);
    // Only changed fields go out (omitted = unchanged on the backend). A field
    // the user emptied goes out as "" — that is how it gets cleared.
    const input: ProfileUpdateInput = {};
    if (dirtyFields.displayName) {
      input.displayName = values.displayName?.trim() ?? "";
    }
    if (dirtyFields.bio) {
      input.bio = values.bio?.trim() ?? "";
    }
    if (dirtyFields.avatarUrl) {
      input.avatarUrl = values.avatarUrl?.trim() ?? "";
    }

    if (Object.keys(input).length === 0) return;

    const result = await updateProfile({ input });
    if (result.error) {
      setSaveError(m.profile_save_error());
      return;
    }
    toast.success(m.profile_saved());
    // What was saved is the new starting point. A field edited while the request
    // was on its way keeps the newer text and stays unsaved.
    reset(values, { keepValues: true });
    for (const name of FIELDS) {
      const current = getValues(name);
      const edited = current !== sent[name];
      setValue(name, edited ? current : values[name], {
        shouldDirty: true,
        shouldValidate: edited,
      });
    }
  };

  // The button is `aria-disabled`, not `disabled`: a disabled button drops the
  // keyboard focus. So the submit itself is refused here, Enter in a field too.
  const canSave = isDirty && !uploading && !isSubmitting;
  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    const sent = { ...getValues() };
    void handleSubmit((values) => save(values, sent))(event);
  };

  // Leaving with unsaved edits asks first — in-app navigation through the
  // router, a reload or a closed tab through the browser's own prompt.
  useBlocker({
    // The same page with another hash or search (the skip link) loses nothing.
    shouldBlockFn: ({ current, next }) =>
      current.pathname !== next.pathname &&
      !window.confirm(m.profile_unsaved_confirm()),
    enableBeforeUnload: isDirty,
    disabled: !isDirty,
  });

  return {
    register,
    errors,
    canSave,
    isSubmitting,
    uploading,
    avatarError,
    saveError,
    avatarUrl,
    avatarPending: !!dirtyFields.avatarUrl,
    fileInputRef,
    handleFileSelect,
    handleAvatarRemoved,
    onSubmit,
  };
};
