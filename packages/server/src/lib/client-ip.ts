import { getConnInfo } from "@hono/bun";
import type { Context } from "hono";

const MAX_IP_LENGTH = 45;

const IPV4 =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

const IPV6 = /^[0-9a-f]{0,4}(:[0-9a-f.]{0,4}){2,7}(%[0-9a-z]{1,16})?$/i;

export function normalizeIp(raw: string): string | undefined {
  let value = raw.trim();

  if (!value || value.length > MAX_IP_LENGTH + 8) {
    return undefined;
  }

  if (value.startsWith("[")) {
    const end = value.indexOf("]");
    if (end < 0) {
      return undefined;
    }
    value = value.slice(1, end);
  } else if (value.split(":").length === 2) {
    value = value.slice(0, value.indexOf(":"));
  }

  if (value.toLowerCase().startsWith("::ffff:")) {
    value = value.slice(7);
  }

  if (value.length > MAX_IP_LENGTH) {
    return undefined;
  }

  return IPV4.test(value) || IPV6.test(value) ? value : undefined;
}

function getPeerIp(c: Context): string | undefined {
  try {
    const address = getConnInfo(c).remote.address;
    return address ? normalizeIp(address) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The address the request came from. Each proxy appends the address it was
 * called from to `X-Forwarded-For`, so with `trustedProxies` of them in front,
 * the client is that many entries from the end. Anything further left was sent
 * by the client itself and may say whatever it likes.
 */
export function clientIp(
  c: Context,
  trustedProxies: number,
): string | undefined {
  if (trustedProxies > 0) {
    const hops = c.req.header("x-forwarded-for")?.split(",") ?? [];
    const hop = hops[Math.max(0, hops.length - trustedProxies)];
    const ip = normalizeIp(hop ?? c.req.header("x-real-ip") ?? "");
    if (ip) {
      return ip;
    }
  }

  return getPeerIp(c);
}

const PRIVATE_IP =
  /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i;

export function isPrivateIp(ip: string): boolean {
  return PRIVATE_IP.test(ip);
}
