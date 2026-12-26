import { m } from "@generated/paraglide/messages";
import { getLocale } from "@generated/paraglide/runtime";
import { ErrorFallback } from "@shared/ui/ErrorFallback";
import { type ComponentProps, type FC, useEffect } from "react";

/**
 * {@link ErrorFallback} for a crash that took the whole document down: both
 * boundaries that use it sit above the component that renders <html>, so React
 * has removed its `lang` and the title with it.
 */
export const CrashScreen: FC<ComponentProps<typeof ErrorFallback>> = (
  props,
) => {
  useEffect(() => {
    document.documentElement.lang = getLocale();
    document.title = `${m.error_generic_title()} | ${m.app_name()}`;
  }, []);

  return <ErrorFallback {...props} />;
};
