import { m } from "@generated/paraglide/messages";
import { Button } from "@shared/ui/button";
import { Plus } from "lucide-react";
import type { FC } from "react";
import { useCounterStore } from "../model/store";

export const Counter: FC = () => {
  const { counter, increase } = useCounterStore();

  return (
    <div className="flex w-full max-w-[240px] flex-col items-center gap-4">
      <div className="space-y-1 text-center">
        <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
          {m.counter_current_value()}
        </p>
        <p className="text-6xl leading-none font-black tracking-tight tabular-nums select-none">
          {counter}
        </p>
      </div>

      <Button
        onClick={increase}
        className="group w-full shadow-lg hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
      >
        <Plus className="transition-transform group-hover:rotate-90" />
        {m.counter_increment()}
      </Button>
    </div>
  );
};
