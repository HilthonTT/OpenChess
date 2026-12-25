import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import * as HttpStatusCodes from "stoker/http-status-codes";

import type { AuthenticatedEnv } from "./require-auth";
import { createLimiter, ipRateLimit, rateLimit } from "./rate-limit";

function appFor(options: { windowMs: number; max: number }) {
  const app = new Hono<AuthenticatedEnv>();

  app.use("*", async (c, next) => {
    c.set("userId", c.req.header("x-test-user") ?? "user_1");
    await next();
  });

  app.use("*", rateLimit(options));
  app.get("/", (c) => c.json({ ok: true }));

  return app;
}

function request(app: Hono<AuthenticatedEnv>, user = "user_1") {
  return app.request("/", { headers: { "x-test-user": user } });
}

describe("rateLimit", () => {
  test("passes requests under the limit", async () => {
    const app = appFor({ windowMs: 60_000, max: 2 });

    expect((await request(app)).status).toBe(HttpStatusCodes.OK);
    expect((await request(app)).status).toBe(HttpStatusCodes.OK);
  });

  test("answers the request over the limit with a 429 problem", async () => {
    const app = appFor({ windowMs: 60_000, max: 2 });

    await request(app);
    await request(app);
    const response = await request(app);

    expect(response.status).toBe(HttpStatusCodes.TOO_MANY_REQUESTS);
    expect(response.headers.get("content-type")).toBe(
      "application/problem+json",
    );
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);

    const problem = (await response.json()) as { status: number };
    expect(problem.status).toBe(HttpStatusCodes.TOO_MANY_REQUESTS);
  });

  test("counts each user separately", async () => {
    const app = appFor({ windowMs: 60_000, max: 1 });

    expect((await request(app, "alice")).status).toBe(HttpStatusCodes.OK);
    expect((await request(app, "alice")).status).toBe(
      HttpStatusCodes.TOO_MANY_REQUESTS,
    );

    expect((await request(app, "bob")).status).toBe(HttpStatusCodes.OK);
  });

  test("grants a fresh budget once the window has passed", async () => {
    const app = appFor({ windowMs: 30, max: 1 });

    expect((await request(app)).status).toBe(HttpStatusCodes.OK);
    expect((await request(app)).status).toBe(HttpStatusCodes.TOO_MANY_REQUESTS);

    await Bun.sleep(40);

    expect((await request(app)).status).toBe(HttpStatusCodes.OK);
  });
});

describe("createLimiter", () => {
  test("a flood of new keys cannot grow it past its bound", () => {
    const limiter = createLimiter({ windowMs: 60_000, max: 1 }, 100);

    for (let i = 0; i < 1_000; i++) {
      limiter.hit(`key-${i}`, 0);
    }

    expect(limiter.size()).toBe(100);
    // The newest are the ones it kept.
    expect(limiter.hit("key-999", 1)).not.toBeNull();
    expect(limiter.hit("key-0", 1)).toBeNull();
  });
});

describe("ipRateLimit", () => {
  function ipApp(max: number) {
    const app = new Hono();
    app.use("*", ipRateLimit({ windowMs: 60_000, max, trustedProxies: 1 }));
    app.get("/", (c) => c.json({ ok: true }));

    return async (forwardedFor: string) =>
      (await app.request("/", { headers: { "x-forwarded-for": forwardedFor } }))
        .status;
  }

  test("counts each address on its own", async () => {
    const from = ipApp(1);

    expect(await from("203.0.113.7")).toBe(HttpStatusCodes.OK);
    expect(await from("203.0.113.7")).toBe(HttpStatusCodes.TOO_MANY_REQUESTS);
    expect(await from("203.0.113.8")).toBe(HttpStatusCodes.OK);
  });

  test("a forged entry does not buy a fresh budget", async () => {
    const from = ipApp(1);

    expect(await from("1.1.1.1, 203.0.113.7")).toBe(HttpStatusCodes.OK);
    expect(await from("2.2.2.2, 203.0.113.7")).toBe(
      HttpStatusCodes.TOO_MANY_REQUESTS,
    );
  });

  test("leaves private addresses alone", async () => {
    const from = ipApp(1);

    expect(await from("10.0.0.5")).toBe(HttpStatusCodes.OK);
    expect(await from("10.0.0.5")).toBe(HttpStatusCodes.OK);
  });
});
