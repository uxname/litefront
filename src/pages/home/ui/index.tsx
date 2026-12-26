import { m } from "@generated/paraglide/messages";
import { Button } from "@shared/ui/button";
import { Card, CardContent } from "@shared/ui/card";
import { Link } from "@tanstack/react-router";
import { AppShell } from "@widgets/AppShell";
import type { FC } from "react";

export const HomePage: FC = () => {
  const cards = [
    {
      title: m.home_card_account_title(),
      desc: m.home_card_account_desc(),
    },
    {
      title: m.home_card_profile_title(),
      desc: m.home_card_profile_desc(),
    },
    {
      title: m.home_card_prefs_title(),
      desc: m.home_card_prefs_desc(),
    },
  ];

  return (
    <AppShell>
      <div className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-14 sm:px-6 lg:px-8">
        <section className="mx-auto w-full max-w-2xl text-center">
          <h1
            translate="no"
            className="mb-4 text-4xl font-black tracking-tight sm:text-5xl"
          >
            {m.app_name()}
          </h1>
          <p className="mb-6 text-lg leading-relaxed text-muted-foreground">
            {m.home_intro()}
          </p>
          <Button
            asChild
            size="lg"
            className="h-auto min-h-11 w-full py-2 whitespace-normal sm:w-auto"
          >
            <Link to="/account">{m.home_cta_profile()}</Link>
          </Button>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {cards.map((card) => (
            <Card key={card.title}>
              <CardContent>
                <h2 className="mb-2 text-lg font-bold">{card.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {card.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </AppShell>
  );
};
