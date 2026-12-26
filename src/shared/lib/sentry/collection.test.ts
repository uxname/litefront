import { createServer, get } from "node:http";
import type { AddressInfo } from "node:net";
import * as Sentry from "@sentry/node";
import { expect, it } from "vitest";
import { dataCollection } from "./tags";

// Against the real SDK: its defaults changed in v11 without a type error here.
it("sends no IP address, cookie or referrer with a server error", async () => {
  const events: Sentry.ErrorEvent[] = [];
  Sentry.init({
    dsn: "http://key@127.0.0.1:9/1",
    dataCollection,
    beforeSend: (event) => {
      events.push(event);
      return null;
    },
  });
  const server = createServer(async (_req, res) => {
    Sentry.captureException(new Error("boom"));
    await Sentry.flush(500);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  await new Promise<void>((resolve) => {
    get(
      {
        port: (server.address() as AddressInfo).port,
        headers: {
          "x-forwarded-for": "203.0.113.7",
          cookie: "crm_visitor=42",
          referer: "http://app.test/callback?code=SECRETCODE",
        },
      },
      (res) => res.resume().on("end", resolve),
    );
  });
  server.close();
  expect(events).toHaveLength(1);
  expect(JSON.stringify(events[0].request)).not.toMatch(
    /203\.0\.113\.7|crm_visitor|SECRETCODE/,
  );
  expect(events[0].user?.ip_address).toBeUndefined();
});
