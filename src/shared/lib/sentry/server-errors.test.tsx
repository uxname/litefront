import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from "@tanstack/react-router";
import {
  createRequestHandler,
  defaultStreamHandler,
} from "@tanstack/react-router/ssr/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { captureServerException, getRequest } = vi.hoisted(() => ({
  captureServerException: vi.fn(),
  getRequest: vi.fn(),
}));
vi.mock("./server", () => ({ captureServerException }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest }));

import { logServerError, takeOverConsoleErrors } from "./server-errors";

const error = new Error("component exploded");
const Boom = () => {
  throw error;
};

// The shape of the app: a document around a page, which crashes.
const root = createRootRoute({
  component: () => (
    <html lang="en">
      <body>
        <Outlet />
      </body>
    </html>
  ),
});
const page = createRoute({
  getParentRoute: () => root,
  path: "/",
  component: Boom,
});

const print = vi.fn();
const original = console.error;
beforeEach(() => {
  print.mockClear();
  console.error = print;
  takeOverConsoleErrors();
});
afterEach(() => {
  console.error = original;
});

const lines = () => print.mock.calls.map(([line]) => JSON.parse(line));

// The real renderer on purpose: TanStack has no hook for this crash, so the day
// it stops writing it to console.error, only this test will notice.
it("reports a component that throws during the server render, once", async () => {
  const request = new Request("http://localhost/?token=secret");
  getRequest.mockReturnValue(request);

  const response = await createRequestHandler({
    request,
    createRouter: () =>
      createRouter({
        history: createMemoryHistory(),
        isServer: true,
        routeTree: root.addChildren([page]),
      }),
  })(defaultStreamHandler);
  await response.text();

  // The answer itself says nothing about it.
  expect(response.status).toBe(200);
  expect(lines()).toEqual([
    {
      level: "ERROR",
      msg: "ssr_render_failed",
      method: "GET",
      path: "/",
      error: error.stack,
    },
  ]);
  expect(captureServerException).toHaveBeenCalledExactlyOnceWith(error);

  // React reports a crash of the whole document, then the render rejects with it.
  await logServerError(error, request);
  expect(lines()).toHaveLength(1);
});

it("keeps an error outside a request, and a plain text, as one JSON line", () => {
  getRequest.mockImplementation(() => {
    throw new Error("no request");
  });
  console.error("two\nlines", 5);
  expect(lines()).toEqual([
    { level: "ERROR", msg: "server_error", error: "two\nlines 5" },
  ]);
});
