import { m } from "@generated/paraglide/messages";
import { Alert, AlertTitle } from "@shared/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@shared/ui/avatar";
import { Button } from "@shared/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@shared/ui/field";
import { Input } from "@shared/ui/input";
import { Spinner } from "@shared/ui/spinner";
import { Textarea } from "@shared/ui/textarea";
import { AlertCircle, ImageUp, User as UserIcon } from "lucide-react";
import { type FC, useRef } from "react";
import { useProfileForm } from "../lib/useProfileForm";
import { RemoveAvatar } from "./RemoveAvatar";

export interface ProfileFormProps {
  profile: {
    avatarUrl: string | null;
    displayName: string | null;
    bio: string | null;
  };
  /** Access token forwarded to the avatar upload request (optional in dev). */
  accessToken?: string;
}

/** Enter in a field saves with the button off screen: its error must still be seen. */
const showInView = (alert: HTMLElement | null) =>
  alert?.scrollIntoView({ block: "nearest" });

export const ProfileForm: FC<ProfileFormProps> = ({ profile, accessToken }) => {
  const {
    register,
    errors,
    canSave,
    isSubmitting,
    uploading,
    avatarError,
    saveError,
    avatarUrl,
    avatarPending,
    fileInputRef,
    handleFileSelect,
    handleAvatarRemoved,
    onSubmit,
  } = useProfileForm({ profile, accessToken });
  const uploadButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <Field
          orientation="horizontal"
          className="flex-wrap"
          data-invalid={!!avatarError}
        >
          <Avatar className="size-16 border">
            <AvatarImage
              src={avatarUrl || undefined}
              alt={m.profile_avatar()}
            />
            <AvatarFallback>
              <UserIcon className="size-7 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 basis-32 flex-col gap-1.5">
            <input
              ref={fileInputRef}
              id="avatar"
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className="hidden"
              onChange={handleFileSelect}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                ref={uploadButtonRef}
                type="button"
                variant="outline"
                size="sm"
                className="h-auto min-h-8 max-w-full py-1 whitespace-normal"
                aria-disabled={uploading}
                aria-describedby="avatar-hint"
                onClick={() => {
                  if (!uploading) fileInputRef.current?.click();
                }}
              >
                {uploading ? <Spinner /> : <ImageUp />}
                {uploading
                  ? m.profile_avatar_uploading()
                  : m.profile_avatar_upload()}
              </Button>
              <RemoveAvatar
                hasAvatar={!!profile.avatarUrl}
                disabled={uploading || isSubmitting}
                onRemoved={handleAvatarRemoved}
                focusAfter={uploadButtonRef}
              />
            </div>
            {avatarError ? (
              <FieldError id="avatar-hint">{avatarError}</FieldError>
            ) : (
              <FieldDescription id="avatar-hint">
                {avatarPending
                  ? m.profile_avatar_pending()
                  : m.profile_avatar_hint()}
              </FieldDescription>
            )}
          </div>
        </Field>

        <Field data-invalid={!!errors.displayName}>
          <FieldLabel htmlFor="displayName">
            {m.profile_display_name()}
          </FieldLabel>
          <Input
            id="displayName"
            autoComplete="nickname"
            aria-invalid={!!errors.displayName}
            aria-describedby={
              errors.displayName ? "displayName-error" : undefined
            }
            placeholder={m.profile_display_name_placeholder()}
            {...register("displayName")}
          />
          <FieldError id="displayName-error">
            {errors.displayName?.message}
          </FieldError>
        </Field>

        <Field data-invalid={!!errors.bio}>
          <FieldLabel htmlFor="bio">{m.profile_bio()}</FieldLabel>
          <Textarea
            id="bio"
            autoComplete="off"
            aria-invalid={!!errors.bio}
            aria-describedby={errors.bio ? "bio-error" : undefined}
            placeholder={m.profile_bio_placeholder()}
            {...register("bio")}
          />
          <FieldError id="bio-error">{errors.bio?.message}</FieldError>
        </Field>

        <div className="flex justify-end">
          <Button
            type="submit"
            className="h-auto min-h-9 max-w-full whitespace-normal shadow-sm"
            aria-disabled={!canSave}
          >
            {isSubmitting && <Spinner />}
            {m.profile_save()}
          </Button>
        </div>
        {/* Below the button, so its arrival does not move the button away. */}
        {saveError && (
          <Alert ref={showInView} variant="destructive" className="scroll-mb-4">
            <AlertCircle />
            <AlertTitle>{saveError}</AlertTitle>
          </Alert>
        )}
      </FieldGroup>
    </form>
  );
};
