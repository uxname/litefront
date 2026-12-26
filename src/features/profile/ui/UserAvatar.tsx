import { cn } from "@shared/lib/cn";
import { Avatar, AvatarFallback, AvatarImage } from "@shared/ui/avatar";
import { User } from "lucide-react";
import type { FC } from "react";

/** First letters of the first two words; an email gives one. */
const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();

interface UserAvatarProps {
  src: string | null;
  name: string | undefined;
  /** Empty when the name is written next to the picture. */
  alt?: string;
  className?: string;
}

export const UserAvatar: FC<UserAvatarProps> = ({
  src,
  name,
  alt = "",
  className,
}) => (
  <Avatar className={cn("size-6", className)}>
    <AvatarImage src={src ?? undefined} alt={alt} />
    {/* Hidden: the letters would otherwise be read as part of a button's name. */}
    <AvatarFallback
      aria-hidden="true"
      className="text-[0.625em] font-semibold text-muted-foreground"
    >
      {name?.trim() ? initials(name) : <User className="size-1/2" />}
    </AvatarFallback>
  </Avatar>
);
