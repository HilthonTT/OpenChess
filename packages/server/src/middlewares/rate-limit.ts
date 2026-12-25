import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import * as HttpStatusCodes from "stoker/http-status-codes";

import { clientIp, isPrivateIp } from "../lib/client-ip";
import { problemFor, problemResponse } from "../lib/problem-details";
import type { AppBindings } from "../lib/types";
import type { AuthenticatedEnv } from "./require-auth";

type Limit = { windowMs: number; max: number };
type Bucket = { count: number; resetAt: number };

const MAX_BUCKETS = 10_000;

const SWEEP_INTERVAL_MS = 1_000;

/**
 * Counts hits per key in a fixed window. Returns how long to wait once a key is
 * over the limit, or null while it is under. Memory is bounded: when full, what
 * has expired goes first, then the oldest window.
 */
export function createLimiter(
  { windowMs, max }: Limit,
  maxBuckets = MAX_BUCKETS,
) {
  const buckets = new Map<string, Bucket>();
  let sweptAt = Number.NEGATIVE_INFINITY;

  const makeRoom = (now: number) => {
    if (now - sweptAt >= SWEEP_INTERVAL_MS) {
      sweptAt = now;
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
          buckets.delete(key);
        }
      }
    }

    if (buckets.size >= maxBuckets) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) {
        buckets.delete(oldest);
      }
    }
  };

  return {
    size: () => buckets.size,
    hit(key: string, now: number = Date.now()): number | null {
      let bucket = buckets.get(key);

      if (!bucket || bucket.resetAt <= now) {
        // Deleted first, so that insertion order stays the order of age.
        buckets.delete(key);
        if (buckets.size >= maxBuckets) {
          makeRoom(now);
        }
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
      }

      bucket.count += 1;
      return bucket.count > max ? bucket.resetAt - now : null;
    },
  };
}

function tooManyRequests(c: Context, retryAfterMs: number) {
  c.header("Retry-After", String(Math.max(1, Math.ceil(retryAfterMs / 1000))));

  return problemResponse(
    c,
    problemFor(c, {
      status: HttpStatusCodes.TOO_MANY_REQUESTS,
      detail: "Too many requests. Wait a moment and try again.",
    }),
  );
}

/** Per account. Goes after `requireAuth`. */
export function rateLimit(limit: Limit) {
  const limiter = createLimiter(limit);

  return createMiddleware<AuthenticatedEnv>(async (c, next) => {
    const userId = c.get("userId");
    const retryAfterMs = limiter.hit(userId);

    if (retryAfterMs !== null) {
      c.var.logger?.warn({ userId }, "Rate limit exceeded");
      return tooManyRequests(c, retryAfterMs);
    }

    await next();
  });
}

/**
 * Per address, before anyone is authenticated: checking a token costs a call to
 * Clerk, and the public routes cost a query, whoever is asking.
 */
export function ipRateLimit({
  trustedProxies,
  ...limit
}: Limit & { trustedProxies: number }) {
  const limiter = createLimiter(limit);

  return createMiddleware<AppBindings>(async (c, next) => {
    const ip = clientIp(c, trustedProxies);

    // A private address is a proxy nobody told us about, or a health probe.
    // Counting it would put every player behind it in one bucket.
    const retryAfterMs =
      ip === undefined || isPrivateIp(ip) ? null : limiter.hit(ip);

    if (retryAfterMs !== null) {
      c.var.logger?.warn({ ip }, "Address rate limit exceeded");
      return tooManyRequests(c, retryAfterMs);
    }

    await next();
  });
}
