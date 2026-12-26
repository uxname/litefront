import { m } from "@generated/paraglide/messages";
import { getLocale, locales, setLocale } from "@generated/paraglide/runtime";
import { confirmLeave } from "@shared/lib/confirm-leave";
import { Button } from "@shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@shared/ui/dropdown-menu";
import { useRouter } from "@tanstack/react-router";
import { Languages } from "lucide-react";
import { type FC } from "react";

type Locale = (typeof locales)[number];

/**
 * Native language name for a locale code (e.g. "en" → "English", "ru" →
 * "Русский"), derived via Intl so adding a locale to `project.inlang` needs no
 * change here. Falls back to the upper-cased code if the runtime can't name it.
 */
const localeName = (loc: string): string => {
  try {
    const name = new Intl.DisplayNames([loc], { type: "language" }).of(loc);
    return name
      ? name.charAt(0).toUpperCase() + name.slice(1)
      : loc.toUpperCase();
  } catch {
    return loc.toUpperCase();
  }
};

/**
 * Language picker dropdown. Lists every locale from `locales`, so it scales
 * past two languages for free. `setLocale` persists the choice (localStorage
 * strategy), then the page reloads so all messages re-render in the new language.
 */
export const LocaleSwitcher: FC = () => {
  const current = getLocale();
  const router = useRouter();

  const select = (target: string) => {
    // Ask before the choice is stored: a reload cancelled afterwards would leave
    // the page in two languages.
    if (target === current || !confirmLeave()) return;
    void setLocale(target as Locale, { reload: false });
    // A reload that does not ask about unsaved edits a second time.
    router.history.go(0, { ignoreBlocker: true });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* The visible code stays in the accessible name (WCAG 2.5.3, axe
            label-content-name-mismatch); the word "Language" is added for
            screen readers only. */}
        <Button variant="ghost" size="sm">
          <Languages />
          <span className="text-xs font-bold uppercase">{current}</span>
          <span className="sr-only">{m.locale_label()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup value={current} onValueChange={select}>
          {locales.map((loc) => (
            <DropdownMenuRadioItem key={loc} value={loc} lang={loc}>
              {localeName(loc)}
              <span className="ml-auto text-xs uppercase text-muted-foreground">
                {loc}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
