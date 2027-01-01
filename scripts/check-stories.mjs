#!/usr/bin/env node
// Opens every Storybook story in a headless browser, in both themes, and fails
// if any of them throws while rendering or has a serious accessibility
// violation (axe — the same engine as the Storybook Accessibility panel).
//
// `storybook build` is not this check: it only bundles. A story whose module
// throws on import — say a config module that expects values the workshop has no
// way to supply — builds perfectly green and is blank when you open it. That
// failure mode has already shipped once, and nothing in the repo could see it.
//
// Runs against the built output, so `npm run storybook:build` has to come first
// (verify:push does exactly that). No server is started: the browser's requests
// are answered straight from the build directory.
import { existsSync, readFileSync, statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join, normalize, resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

const BUILD_DIR = resolve("storybook-build");
// Never listened on — every request to this origin is fulfilled from disk below.
const BASE = "http://localhost:61234";

if (!existsSync(join(BUILD_DIR, "index.json"))) {
  console.error(
    `✖ ${BUILD_DIR}/index.json not found — run 'npm run storybook:build' first.`,
  );
  process.exit(1);
}

// index.json is Storybook's own list of what it built; docs entries have no canvas.
const { entries } = JSON.parse(
  readFileSync(join(BUILD_DIR, "index.json"), "utf8"),
);
const ids = Object.values(entries)
  .filter((entry) => entry.type === "story")
  .map((entry) => entry.id);

// A build that found no stories renders nothing and would otherwise pass: a
// broken `stories` glob must not look like a clean run.
if (ids.length === 0) {
  console.error("✖ The Storybook build contains no stories.");
  process.exit(1);
}

const browser = await chromium.launch();

// Serious and critical only: the levels that block someone from using the UI.
const BLOCKING = new Set(["serious", "critical"]);
const THEMES = ["light", "dark"];

/** @param {import("@playwright/test").Route} route */
const serve = (route) => {
  const { pathname } = new URL(route.request().url());
  const file = normalize(join(BUILD_DIR, decodeURIComponent(pathname)));
  // Stay inside the build directory, and answer only for real files.
  if (
    !file.startsWith(BUILD_DIR) ||
    !existsSync(file) ||
    !statSync(file).isFile()
  ) {
    return route.fulfill({ status: 404, body: "not found" });
  }
  return route.fulfill({ path: file });
};

const queue = ids.flatMap((i) => THEMES.map((theme) => ({ i, theme })));
const total = queue.length;
/** @type {string[]} */
const broken = [];

// One page per worker, each in its own context (own localStorage).
const worker = async () => {
  // Reduced motion: entrance animations would be measured mid-fade.
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.route(`${BASE}/**`, serve);
  for (let id = queue.shift(); id; id = queue.shift()) {
    const errors = [];
    /** @param {Error} e */
    const onPageError = (e) =>
      errors.push(`pageerror: ${e.message.split("\n")[0]}`);
    /** @param {import("@playwright/test").ConsoleMessage} m */
    const onConsole = (m) => {
      if (m.type() === "error") {
        errors.push(`console: ${m.text().split("\n")[0]}`);
      }
    };
    page.on("pageerror", onPageError);
    page.on("console", onConsole);
    // `globals=theme:…` drives the Theme toolbar decorator in preview.tsx.
    await page.goto(
      `${BASE}/iframe.html?id=${id.i}&viewMode=story&globals=theme:${id.theme};a11y.manual:!true`,
    );
    // Storybook's own "done" signal (render, play and afterEach are over), not
    // network silence: networkidle alone costs 500 ms on every render.
    await page
      .waitForFunction(
        () =>
          ["finished", "errored"].includes(
            /** @type {any} */ (window).__STORYBOOK_PREVIEW__?.currentRender
              ?.phase,
          ) || /sb-show-(errordisplay|nopreview)/.test(document.body.className),
        undefined,
        { timeout: 15_000 },
      )
      .catch(() => errors.push("story did not finish within 15 s"));
    // Lets effects and timers started by the render throw.
    await page.waitForTimeout(100);
    // An empty canvas is a failure too: a story can render nothing without
    // throwing. So is Storybook's own error screen, which it shows INSTEAD of
    // throwing when a story fails — the body class is how it says so.
    const rendered = await page.evaluate(
      () =>
        (document.querySelector("#storybook-root")?.children.length ?? 0) > 0 &&
        !document.body.classList.contains("sb-show-errordisplay"),
    );
    if (rendered) {
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .options({ rules: { "target-size": { enabled: true } } })
        .analyze();
      for (const v of violations.filter((x) => BLOCKING.has(x.impact ?? ""))) {
        errors.push(`a11y ${v.id}: ${v.nodes[0]?.target.join(" ")}`);
      }
    }
    page.off("pageerror", onPageError);
    page.off("console", onConsole);
    if (errors.length > 0 || !rendered) {
      broken.push(
        `${id.i} [${id.theme}] — ${errors[0] ?? "rendered an empty canvas"}`,
      );
    }
  }
  await context.close();
};

await Promise.all(
  Array.from({ length: Math.min(8, availableParallelism()) }, worker),
);

await browser.close();

if (broken.length > 0) {
  console.error(`✖ ${broken.length} of ${total} story renders failed:\n`);
  for (const line of broken) {
    console.error(`  ${line}`);
  }
  console.error(
    "\nOpen it with 'npm run storybook:serve' and read the console or the Accessibility panel.",
  );
  process.exit(1);
}
console.log(
  `✔ Story render + a11y check passed (${ids.length} stories × ${THEMES.length} themes).`,
);
