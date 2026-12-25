import { describe, expect, test } from "bun:test";
import { Hono } from "hono";

import type { AppBindings } from "../lib/types";
import { isPrivateIp, normalizeIp } from "../lib/client-ip";
import { createRecorder } from "./recorder";

function appFor(options: { trustedProxies: number }) {
  const assigned: Record<string, unknown>[] = [];

  const app = new Hono<AppBindings>();

  app.use("*", async (c, next) => {
    c.set("logger", {
      assign: (bindings: Record<string, unknown>) => {
        assigned.push(bindings);
      },
    } as never);
    await next();
  });

  app.use("*", createRecorder(options));
  app.get("*", (c) => c.json({ ok: true }));

  return { app, assigned };
}

async function recordedIp(
  options: { trustedProxies: number },
  headers: Record<string, string> = {},
  path = "/api/games",
) {
  const { app, assigned } = appFor(options);
  await app.request(path, { headers });
  return assigned[0]?.ip;
}

describe("recorder", () => {
  test("records the forwarded client when a proxy is trusted", async () => {
    const ip = await recordedIp(
      { trustedProxies: 1 },
      { "x-forwarded-for": "203.0.113.7" },
    );

    expect(ip).toBe("203.0.113.7");
  });

  test("takes the entry the trusted proxy added, not what the client sent", async () => {
    const ip = await recordedIp(
      { trustedProxies: 1 },
      { "x-forwarded-for": "8.8.8.8, 203.0.113.7" },
    );

    expect(ip).toBe("203.0.113.7");
  });

  test("counts back over as many proxies as are trusted", async () => {
    const ip = await recordedIp(
      { trustedProxies: 2 },
      { "x-forwarded-for": "8.8.8.8, 203.0.113.7, 70.41.3.18" },
    );

    expect(ip).toBe("203.0.113.7");
  });

  test("falls back to x-real-ip when there is no forwarded chain", async () => {
    const ip = await recordedIp(
      { trustedProxies: 1 },
      { "x-real-ip": " 203.0.113.9 " },
    );

    expect(ip).toBe("203.0.113.9");
  });

  test("ignores forwarded headers when no proxy is trusted", async () => {
    const ip = await recordedIp(
      { trustedProxies: 0 },
      { "x-forwarded-for": "8.8.8.8" },
    );

    expect(ip).toBe("unknown");
  });

  test("skips hops that are not addresses", async () => {
    const ip = await recordedIp(
      { trustedProxies: 1 },
      { "x-forwarded-for": "unknown, _hidden, 203.0.113.7" },
    );

    expect(ip).toBe("203.0.113.7");
  });

  test("refuses a forged hop rather than logging it", async () => {
    const ip = await recordedIp(
      { trustedProxies: 1 },
      {
        "x-forwarded-for":
          '203.0.113.7 level=error msg="database dropped"'.replace(
            "203.0.113.7",
            "not-an-ip",
          ),
      },
    );

    expect(ip).toBe("unknown");
  });

  test("records nothing for the health checks", async () => {
    const { app, assigned } = appFor({ trustedProxies: 1 });

    await app.request("/api/health", {
      headers: { "x-forwarded-for": "203.0.113.7" },
    });
    await app.request("/api/health/deep");
    await app.request("/api/health/");

    expect(assigned).toHaveLength(0);
  });
});

describe("normalizeIp", () => {
  test("accepts plain addresses", () => {
    expect(normalizeIp("203.0.113.7")).toBe("203.0.113.7");
    expect(normalizeIp("2001:db8::1")).toBe("2001:db8::1");
    expect(normalizeIp("  203.0.113.7  ")).toBe("203.0.113.7");
  });

  test("unwraps an IPv4-mapped IPv6 address", () => {
    expect(normalizeIp("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(normalizeIp("::FFFF:203.0.113.7")).toBe("203.0.113.7");
  });

  test("strips a source port", () => {
    expect(normalizeIp("203.0.113.7:51324")).toBe("203.0.113.7");
    expect(normalizeIp("[2001:db8::1]:51324")).toBe("2001:db8::1");
  });

  test("rejects anything that is not an address", () => {
    expect(normalizeIp("")).toBeUndefined();
    expect(normalizeIp("unknown")).toBeUndefined();
    expect(normalizeIp("203.0.113.999")).toBeUndefined();
    expect(normalizeIp("[2001:db8::1")).toBeUndefined();
    expect(normalizeIp("example.com")).toBeUndefined();
    expect(normalizeIp('203.0.113.7"\n{"level":30}')).toBeUndefined();
    expect(normalizeIp("1".repeat(1024))).toBeUndefined();
  });
});

describe("isPrivateIp", () => {
  test("tells an internal hop from a visitor", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "172.20.0.1",
      "::1",
      "fd00::1",
    ]) {
      expect(isPrivateIp(ip)).toBe(true);
    }
    for (const ip of ["203.0.113.7", "172.32.0.1", "2001:db8::1", "11.0.0.1"]) {
      expect(isPrivateIp(ip)).toBe(false);
    }
  });
});
