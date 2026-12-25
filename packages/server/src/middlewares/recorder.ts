import { createMiddleware } from "hono/factory";

import env from "../env";
import { clientIp } from "../lib/client-ip";
import { isHealthPath } from "../lib/paths";
import type { AppBindings } from "../lib/types";

export function createRecorder(options: { trustedProxies: number }) {
  return createMiddleware<AppBindings>(async (c, next) => {
    if (isHealthPath(c.req.path)) {
      return next();
    }

    c.var.logger?.assign({
      ip: clientIp(c, options.trustedProxies) ?? "unknown",
    });

    await next();
  });
}

export const recorder = createRecorder({
  trustedProxies: env.TRUST_PROXY,
});
