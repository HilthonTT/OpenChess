import { pinoLogger as logger } from "hono-pino";
import pino from "pino";
import pretty from "pino-pretty";

import env from "../env";
import { isHealthPath } from "../lib/paths";

export const baseLogger = pino(
  {
    level: env.LOG_LEVEL || "info",
    redact: {
      paths: ["req.headers.authorization", "req.headers.cookie"],
      censor: "[redacted]",
    },
  },
  env.NODE_ENV === "production" ? undefined : pretty(),
);

export function pinoLogger() {
  return logger({
    pino: baseLogger,
    http: {
      // A load balancer asks every few seconds; a healthy answer is not news.
      onResLevel: (c) =>
        c.error || c.res.status >= 500
          ? "error"
          : isHealthPath(c.req.path)
            ? "debug"
            : "info",
    },
  });
}
