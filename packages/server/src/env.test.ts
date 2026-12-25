import { describe, expect, test } from "bun:test";

import { trustedProxies } from "./env";

describe("TRUST_PROXY", () => {
  test("is a yes or no, or a number of proxies", () => {
    expect(trustedProxies.parse("false")).toBe(0);
    expect(trustedProxies.parse("true")).toBe(1);
    expect(trustedProxies.parse("0")).toBe(0);
    expect(trustedProxies.parse("2")).toBe(2);
    expect(trustedProxies.safeParse("maybe").success).toBe(false);
    expect(trustedProxies.safeParse("-1").success).toBe(false);
  });
});
