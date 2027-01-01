# Design — the UI: look, layout, states, copy

This is the design half of the manual. It answers "what should this screen look
like, and what am I allowed to invent?" The code half lives elsewhere:
formatting, types and imports in [CODING_STANDARDS.md](./CODING_STANDARDS.md);
slices, generated files and the locale machinery in
[ARCHITECTURE.md](./ARCHITECTURE.md).

**The mistake this file exists to prevent is inventing your own thing next to
one that already exists.** A second button, a second card, a second way of
showing an empty list. Two of anything means they drift apart, and the drift is
what users see. So read *Sources of truth* and *Guardrails* before you write a
single class name.

## Two characters, one system

The screens are deliberately not all in the same register, and you need to know
which one you are in before choosing how much decoration is allowed.

| | Marketing screens | Applied screens |
|---|---|---|
| Where | `src/pages/home`, `src/pages/404`, `src/pages/playground` | `src/pages/account` |
| Job | make someone want to look | let someone finish a task |
| Register | generous spacing, large type, gradients, decorative blurred orbs, entrance animations | dense, quiet, no decoration that does not carry meaning |
| Reference to copy | `src/pages/home` | `src/pages/account` |

**`src/pages/account` is the reference for every new applied screen.** Copy its
shell, its spacing rhythm, and its use of `Card` before inventing a layout.

This border also decides **local composition versus a new shared component**:

- A marketing flourish that appears once — an orb, a hover animation — is written inline on that page. Do not promote it to
  `src/shared/ui`; it would arrive there as a component with one caller and a
  name nobody can reuse.
- A control that an applied screen needs — anything that takes input, shows
  state, or repeats across screens — belongs in `src/shared/ui` as a
  [*trio*](./TESTING.md#the-trio-rule), and
  the marketing pages then use it too, with `className` for the flourish. The
  landing page's call-to-action buttons are exactly this: shared `Button`,
  marketing skin.
- Rule of thumb: **second occurrence promotes.** The first time, compose it
  locally; the second time you need it, move it to `src/shared/ui` and change
  both call sites.

## Sources of truth

There are no mockups and no design file. **The code is the source of truth**,
and these are the places to look before you write anything:

| Question | Where the answer already is |
|---|---|
| What colours exist? | the two theme blocks in `src/index.css` |
| What controls exist? | the files in `src/shared/ui` (list below) |
| What does a control look like in every state? | its Storybook story — `npm run storybook:serve` |
| How is a page shell built? | `src/pages/account` (applied), `src/pages/home` (marketing) |
| How is a form built? | `src/features/profile` |
| What text exists, and in which languages? | `messages/en.json`, `messages/ru.json` |
| How do I see the real thing? | [OBSERVABILITY.md](./OBSERVABILITY.md) |

### The shared components

The primitives are **shadcn/ui** — source copied into the repo, built on Radix,
styled with Tailwind and the tokens below. They are ours to read, and we leave
them as the registry wrote them: every local change is a commented exception, so
the next `npx shadcn add` or update stays a clean diff. Every file is a
[*trio*](./TESTING.md#the-trio-rule). Use them; do not re-create them.

| Component | What it is for |
|---|---|
| `button` | every clickable action. Shrinks a little while pressed. `aria-disabled` looks like `disabled` but keeps the keyboard focus: for a button that switches itself off, with a handler that refuses the click. `variant` default (filled accent) / outline / secondary / ghost / destructive / link, `size` xs / sm / default / lg / icon…. Icons go in as children, sized by the button. A link that looks like a button is `<Button asChild><Link/></Button>` — never a `<button>` inside an `<a>`. **Local change:** defaults to `type="button"`, so a stray button in a form cannot submit it; the focus ring, the press and the dark destructive hover differ too (comment in the file) |
| `card` | the default container for applied content: `Card` › `CardHeader` (`CardTitle`, `CardDescription`, `CardAction`) › `CardContent` › `CardFooter`. A divided header is `<CardHeader className="border-b">` |
| `field`, `label` | a form row: `Field` › `FieldLabel` + control + `FieldDescription` or `FieldError` (`role="alert"`, renders nothing without a message). `data-invalid` on `Field`, `aria-invalid` on the control |
| `pagination`, `load-more` | ours: numbered page links (the caller supplies the link), and the button under a cursor list. Which one: [ARCHITECTURE.md](./ARCHITECTURE.md#a-list) |
| `input`, `textarea` | text controls. Invalid state is `aria-invalid`, styled from it |
| `dropdown-menu` | every pop-up menu (profile, language, theme). Items, radio groups for a choice, a `destructive` item. Arrow keys, Escape and outside clicks work. **Local change:** items are 44 px tall on a touch screen (`pointer-coarse:min-h-11`) |
| `tooltip` | a hint on hover/focus, replacing `title=`. Needs `TooltipProvider` — mounted once in `AppProviders`; `ErrorFallback` carries its own. **Local change:** opens after 300 ms, so a passing pointer does not flash it |
| `alert-dialog` | a question that must be answered before something is deleted. Focus starts on Cancel. The confirm button is a plain `Button`, so the dialog stays open while the request runs |
| `alert` | a message about something that failed or needs attention, inline in the page. **Local change:** a long title wraps instead of being cut to one line |
| `avatar` | a picture with a fallback (initials or an icon) while it loads or when it is missing |
| `badge` | a small label: a role, a status, a hero pill |
| `separator` | a rule between items; decorative unless told otherwise |
| `collapsible` | show/hide a block, like the error screen's debug details |
| `skeleton` | placeholder while a piece of a page loads; the caller gives the shape (`size-16 rounded-full`, `h-4 w-2/5`) |
| `spinner` | an inline busy mark with a `status` role and a localized label |
| `page-loader` | ours: full-screen spinner while a whole page loads, with an optional visible label |
| `sonner` | the toast host. Mounted once, at the root; the theme is handed to it from there |
| `ErrorFallback/` | ours: the screen a crash lands on — category, message, request id, retry, a way home, copyable debug info |

Need something that is not on this list? Check the list again, then check
whether a combination already does it. Then look in the
[shadcn/ui registry](https://ui.shadcn.com/docs/components) before writing one:

```bash
npx shadcn@latest add <name>
```

The CLI needs two fixes after every run — both are known bugs with this
project's aliases, and both are easy to miss:

1. **Imports.** It writes `import { cn } from "cn"` instead of
   `"@shared/lib/cn"` (whatever `components.json` says). Fix the import.
2. **`package.json`.** It installs a bogus `cn` package (and `next-themes` for
   `sonner`), and rewrites the file — re-sorting dependencies and escaping
   non-ASCII characters in the `gen` script. Restore the file from git and add
   the dependencies the component really needs by hand, then `npm install`.

Then complete the [*trio*](./TESTING.md#the-trio-rule) and run `npm run check` —
Biome reformats the generated code.

## Colour and tokens

The tokens are shadcn/ui's, declared in `src/index.css`: one block for light
(`:root`) and one for dark (`[data-theme="dark"]`), mapped to Tailwind colours in
`@theme inline`. The values are this app's own palette, tuned for WCAG AA and
checked by axe in both themes (`tests/e2e/a11y.spec.ts`, `npm run stories:check`)
— do not "restore" them to the stock shadcn ones.

The theme the user picks is `light`, `dark` or `system` (the default, which
follows the OS); `data-theme` always holds the resolved `light` or `dark`, and
the `dark:` variant keys off it.

The **radii are identical in both themes** on purpose: `--radius` (0.75rem) is
fields and buttons (`rounded-md`), cards are `rounded-xl` (1rem). A control must
not change shape when the theme does.

**Colour comes from a semantic token in the table below; decorative gradients and
orbs are the one exception.** A palette class (`bg-white`, `text-slate-900`,
`bg-red-50`) ignores `data-theme` and stays light in dark mode — this exact mistake
once made the theme look broken.

Which token for what:

| Use | Token |
|---|---|
| page background | `bg-muted` (the `AppShell` sets it) |
| raised surface | `bg-card` / `bg-background`; menus and toasts `bg-popover` |
| hover fill | `bg-accent` (+ `text-accent-foreground`) |
| borders, dividers | `border` alone (the base layer colours it `border-border`), `divide-y` |
| primary text | default (`text-foreground` on `body`) |
| secondary text | `text-muted-foreground` |
| the accent | `primary`; text on it `primary-foreground` |
| meaning | `destructive`, `success`, `warning`, `info` — not for decoration |

Text sitting on a filled colour uses the matching `*-foreground` token, never a
hand-picked white or black. Semi-transparent tints (`bg-primary/10`,
`selection:bg-primary/10`) are how this UI gets tinted surfaces without new
colours. Prefer them over a new token — and know that `text-primary` on
`bg-primary/10` is the lowest-contrast pair in use, which is why `primary` sits
at L 50% in the light theme: white text must keep 4.5:1 on the 90% fill under the
pointer too. Contrast is needed at rest **and** on hover; axe checks only the first.

`secondary` and `accent` are **neutral** in shadcn (a quiet button fill, a
hover), not brand colours.

Switching the theme is not your job on a page: it is wired once, pre-paint, and
the mechanics are described in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Layout and responsiveness

The breakpoints in use are the framework defaults, and in practice only three
appear: `sm`, `md`, `lg`. Do not add custom ones.

Spacing and radius use the framework's steps — a one-off `p-[13px]` is how a UI
stops looking made by one person. The shell numbers are fixed — reuse them rather
than picking new ones:

- every page sits in `AppShell` (`src/widgets/AppShell`), which brings the header, the
  background, `<main>` and the footer; a page renders only its own content, width and
  padding included;
- page container: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`;
- sticky header bar: `sticky top-0 z-50` with a `min-h-16` row inside the container; it wraps
  when the text is enlarged;
- a single-column applied page (the account screen): `max-w-2xl`;
- a centred message card (the error screen): `max-w-lg`.

Mobile first, then widen. The two rearrangements this UI actually uses:

- stacked controls become a row: `flex-col` → `sm:flex-row`;
- card grids step up: `grid-cols-1` → `md:grid-cols-2` → `lg:grid-cols-4`.

Buttons that stack on a phone go full width (`w-full sm:w-auto`) so they are
easy to hit. Anything that can overflow — an email, a name — gets `truncate` and
`min-w-0` on its flex parent, or it will push the layout sideways. A page must fit 320 px, which is also a 1280 px
screen at 400% zoom (`tests/e2e/layout.spec.ts`), and enlarged text. Words break by themselves (`body` in
`src/index.css`) where the box may shrink; a long button label gets `h-auto
whitespace-normal`.

## States and behaviour

Every screen region that can be empty, slow, or broken needs an answer for each
case. The existing answers:

| State | What to render |
|---|---|
| loading a piece of a page | `Skeleton` in the shape of the content it replaces, its container `aria-busy`, with a screen-reader-only `role="status"` line |
| loading a whole page | `PageLoader` (pass `label` when the wait has a reason worth saying) |
| a submit in flight | the same `Button`, `aria-disabled` while in flight with a `Spinner` in front of the label; the submit handler returns early, which is the protection against a double submit. Not `disabled`: that throws the keyboard focus away |
| nothing to show yet | a short line of `text-muted-foreground` explaining what would appear here |
| the request failed | an `Alert variant="destructive"` next to the thing that failed, plus a retry where retrying makes sense |
| waiting on something outside our control (the sign-in callback) | a loader with a timeout — then the failure and a way to start over, never a spinner forever |
| the render crashed | `ErrorFallback` — it already shows the category, the message and the request id |
| an action finished | `toast.success`. One per outcome, never for a state you can see on screen. A failure goes next to what failed, as above; where there is no such place, `toast.error` with an endless `duration`, so it cannot vanish unread |

The form reference is `src/features/profile`, and it settles the questions that
come up every time:

- validation lives in a schema next to the form, not in the markup;
- an invalid field shows its message right under itself, through `FieldError`;
  the control gets `aria-invalid` (border and ring turn red) and points
  `aria-describedby` at the error — only while the error exists;
- a rejected file (wrong type, too big) or a failed upload says why under its
  control, not in a toast that disappears;
- fields validate while typing (`mode: "onChange"`): an error line that goes when the
  field loses the focus moves the submit button away from the click;
- a field the user empties is sent as `""` — that is how a value gets cleared;
- leaving with unsaved changes asks first (`useBlocker`); an action that leaves
  without the router (sign-out, a language switch) calls `confirmLeave()` from
  `@shared/lib/confirm-leave` first;
- submit stays `aria-disabled` until something actually changed, and while an upload
  is in flight;
- a toast reports a success, an `Alert` under the button a failure, scrolled into view
  (Enter in a field submits with the button off screen); the typed values are never thrown away on
  failure, because the form owns them, nor by a success when they are newer than what
  was sent;
- a validation limit changes in the schema, the messages and the tests together —
  see the warning in *Copy* below.

Interaction feedback is uniform: `transition-colors` (or `transition-all` where
more than colour moves), `active:scale-[0.97]` on a pressed button (`Button` has it), and hover states
that change a fill or a border, never the layout. Only what can be pressed reacts to
the pointer: a card that is not a link does not lift. Entrance animations start from
`zoom-in-95`, never from a point, and a delayed one carries `fill-mode-backwards`, or
the server-rendered content shows, vanishes and comes back. A decorative loop ends
after three rounds (`repeat-3`). Motion is decoration, so the
whole app honours the system "reduce motion" setting from one rule in
`src/index.css` — you do not need to repeat it per component.

## Accessibility

Not optional, and cheap if you do it as you go:

- **Focus must always be visible**, and it is one style everywhere:
  `outline-none focus-visible:ring-[3px] focus-visible:ring-ring` (the primitives
  already carry it; copy it onto a hand-written link). Solid, not `ring-ring/50`: at
  half strength the ring falls under the 3:1 contrast WCAG asks of a focus mark. A control filled with a colour adds a gap,
  `focus-visible:ring-offset-2 focus-visible:ring-offset-background`: the ring has the
  accent's own colour, and without the gap it melts into the button. It then needs 5 px
  of room inside a container that clips. Two
  variations belong to the rule rather than breaking it: an invalid field uses
  `ring-destructive`; and a control whose container clips the ring uses
  `focus-visible:ring-inset forced-colors:-outline-offset-2`. Everything else, such as
  a removed ring, a different width or a hand-picked colour, is a bug. Windows high
  contrast drops every ring: `src/index.css` draws an outline there instead.
- Every page starts with a **skip link** to `#content` — the `AppShell` has it.
  One `<header>`, one `<main>`, one `<footer>` per page; the shell provides all
  three.
- Meaning never rides on colour or an icon alone: the "email verified" mark has
  a label (and a tooltip saying it).
- Every icon-only control gets an `aria-label` — UI text like any other, see
  *Copy*.
- Decorative marks are hidden from assistive tech (`aria-hidden`), and
  decorative images get an empty `alt`.
- Contrast is already handled by the tokens — as long as you use the pairs
  above. A hand-picked colour is how contrast regressions get in.
- Anything clickable is a `<button>` or a link, never a `<div>` with a click
  handler: keyboard and screen readers get those for free.
- Use one `<h1>` per screen and do not skip heading levels to get a font size —
  size is a class. `CardTitle` is a plain `div`: put the heading inside it
  (`<CardTitle><h2>…</h2></CardTitle>`).

## Copy

All user-facing text goes through the message files: add the key to **both**
`messages/en.json` and `messages/ru.json`, then call it as `m.<key>()`. This
includes the text nobody sees —
an `aria-label` is read aloud, so it is user-facing too.

Key naming: `snake_case`, prefixed with the screen area or domain it belongs to.
The largest groups today are `home_*`, `profile_*`, `error_*`, `action_*`,
`validation_*`, `auth_*` and `counter_*` — not an exhaustive list, so look at
`messages/en.json` before inventing a prefix.

Tone: short, plain, and about the reader. A button says what it does
("Save changes", not "Submit"). An error says what happened and what to do next,
never a stack trace or an error code the reader cannot use, and never a promise the
app may not keep ("we have been notified" is false without an error tracker). A name
or a command gets `translate="no"`, a word in another language `lang`.

> Numbers inside message text (e.g. "must be 1–100 characters") duplicate a validation
> limit. When you change a limit, update the schema, the messages, and the tests
> together — these three have drifted apart before.

## Guardrails

The short list of things that go wrong here, in the order they go wrong:

1. **Assuming `className` wins.** On a primitive it usually does: `cn` runs
   `tailwind-merge`, which drops the component's own utility when yours sets
   the same property — `className="h-auto px-8"` on a `Button` replaces its
   height and padding. It only knows Tailwind's own scales, though: two
   arbitrary or custom classes for one property both survive, and then the
   winner is whichever the stylesheet lists later — not the order you wrote.
   A caller that "overrides" a class and sees no change is looking at this,
   not at a typo.
2. **A one-off button.** If you are writing an accent fill (`bg-primary`,
   `bg-destructive`) and a corner radius on a clickable thing, you are
   re-implementing `Button`. There is no button left
   in this tree that does that, and the next one should not be the first: use
   the component, pick the variant, and pass `className` only for what the page
   legitimately varies — a width, a shadow, a hover flourish.
3. **A hand-rolled overlay.** Menus, tooltips and anything that floats above
   the page come from shadcn/ui (Radix underneath): focus management, Escape,
   outside clicks and the ARIA roles are already right there, and a
   `<details>` or a `useState` popover gets every one of them wrong. A confirmation is
   `alert-dialog`. Need another dialog or a sheet? `npx shadcn add dialog`.
4. **A rule invented for a pattern this app does not have.** There is no rule
   for a data grid or a side navigation, because neither
   exists in this code. Write the rule when you write the pattern, not before.

## Known deviations

**None right now.** Every deviation this file used to list has been fixed in the
code.

How to keep it that way: when you find something on screen that contradicts this
file and you are not fixing it in the same change, add a line here — what it is,
where it is, and why it is still there. An empty section is a claim that the
code matches the file, so an unrecorded deviation quietly turns this whole
document into fiction.

## Visual review checklist

You cannot see the browser, so look at the screenshots. `npm run test:e2e:screens`
captures the matrix — routes `/`, `/account`, `/playground`, `/people` and `/non-existent-page`, both
themes, at 1280x800 and 390x844 — and [OBSERVABILITY.md](./OBSERVABILITY.md)
explains how to read them and how to capture a state that no route shows.

Before you call a UI change done:

- [ ] both themes: the light and dark shots pass the
      [dark-theme check](./OBSERVABILITY.md#the-dark-theme-check-the-bug-that-keeps-coming-back).
- [ ] both widths: nothing overflows sideways, nothing is clipped, tap targets
      on the phone shot are comfortable.
- [ ] the states you added: loading, empty, error — each one actually reachable
      and each one rendered with the components above.
- [ ] keyboard: in a copy of `tests/e2e/agent-screens.spec.ts`, press `Tab` and take a
      screenshot at every stop of the change; each one must show the focus ring.
- [ ] text: every new string comes from the message files, in both languages.
