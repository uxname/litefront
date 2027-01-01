import { Counter } from "@entities/counter";
import { useAuth } from "@features/auth";
import { PeopleFeed } from "@features/profile";
import { m } from "@generated/paraglide/messages";
import { Badge } from "@shared/ui/badge";
import { Card } from "@shared/ui/card";
import { AppShell } from "@widgets/AppShell";
import { Box } from "lucide-react";
import type { FC } from "react";
import { ErrorSimulator } from "./ErrorSimulator";

export const PlaygroundPage: FC = () => {
  const auth = useAuth();
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-3xl font-black tracking-tight">
          {m.playground_title()}
        </h1>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="relative min-h-[300px] items-center justify-center overflow-hidden px-8 py-8">
            <div
              aria-hidden="true"
              className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-info to-primary"
            />
            <Badge className="bg-primary/10 font-bold whitespace-normal text-primary uppercase">
              <Box /> {m.playground_client_state_badge()}
            </Badge>
            <Counter />
            <p className="max-w-[200px] text-center text-xs text-muted-foreground">
              {m.playground_counter_hint()}
            </p>
          </Card>

          <ErrorSimulator />
        </div>

        <div className="mt-6">
          <PeopleFeed auth={auth} />
        </div>
      </div>
    </AppShell>
  );
};
