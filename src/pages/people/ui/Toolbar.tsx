import { roleLabel } from "@features/profile";
import { m } from "@generated/paraglide/messages";
import { Button } from "@shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@shared/ui/dropdown-menu";
import { Input } from "@shared/ui/input";
import { ChevronDown } from "lucide-react";
import { type FC, useEffect, useRef, useState } from "react";
import {
  type PeopleSearch,
  ROLES,
  SEARCH_MAX,
  SORTS,
  type Sort,
} from "../lib/search";

const SEARCH_DELAY_MS = 300;

const SORT_LABELS: Record<Sort, () => string> = {
  newest: m.people_sort_newest,
  oldest: m.people_sort_oldest,
  name: m.people_sort_name,
  "name-desc": m.people_sort_name_desc,
};

/** The typed text, sent once the typing stops; Back and Forward put it back. */
const useSearchText = (q: string, onSearch: (q: string) => void) => {
  const [text, setText] = useState(q);
  const sent = useRef(q);
  useEffect(() => {
    if (q === sent.current) return;
    sent.current = q;
    setText(q);
  }, [q]);
  useEffect(() => {
    if (text === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = text;
      onSearch(text);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, onSearch]);
  return [text, setText] as const;
};

interface ChoiceProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

const Choice: FC<ChoiceProps> = ({ label, value, options, onChange }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" className="justify-between">
        <span className="flex min-w-0 gap-1">
          <span className="text-muted-foreground">{label}:</span>
          <span className="truncate">
            {options.find((o) => o.value === value)?.label}
          </span>
        </span>
        <ChevronDown />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
        {options.map((option) => (
          <DropdownMenuRadioItem key={option.value} value={option.value}>
            {option.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);

interface ToolbarProps {
  search: PeopleSearch;
  /** Changes the address; `replace` keeps typing out of the history. */
  onChange: (
    change: Partial<PeopleSearch>,
    options?: { replace: boolean },
  ) => void;
  onSearch: (q: string) => void;
}

export const Toolbar: FC<ToolbarProps> = ({ search, onChange, onSearch }) => {
  const [text, setText] = useSearchText(search.q ?? "", onSearch);

  return (
    <search className="flex flex-col gap-2 sm:flex-row">
      <Input
        type="search"
        aria-label={m.people_search()}
        placeholder={m.people_search()}
        maxLength={SEARCH_MAX}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="bg-background sm:flex-1"
      />
      <Choice
        label={m.people_role()}
        value={search.role ?? "all"}
        options={[
          { value: "all", label: m.people_role_all() },
          ...ROLES.map((role) => ({ value: role, label: roleLabel(role) })),
        ]}
        onChange={(value) =>
          onChange({ role: ROLES.find((role) => role === value) })
        }
      />
      <Choice
        label={m.people_sort()}
        value={search.sort ?? "newest"}
        options={(Object.keys(SORTS) as Sort[]).map((sort) => ({
          value: sort,
          label: SORT_LABELS[sort](),
        }))}
        onChange={(value) =>
          onChange({
            sort:
              value === "newest"
                ? undefined
                : (value as Exclude<Sort, "newest">),
          })
        }
      />
    </search>
  );
};
