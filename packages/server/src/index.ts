import * as Sentry from "@sentry/bun";

import { db } from "@openchess/database/client";

import app from "./app";
import env from "./env";
import { beginShutdown } from "./lib/shutdown";
import { redis } from "./lib/upstash";
import { baseLogger } from "./middlewares/pino-logger";

const SHUTDOWN_GRACE_MS = 8_000;

const SENTRY_FLUSH_MS = 2_000;

// Bun hangs up on a connection that has been quiet for ten seconds unless told
// otherwise, which is shorter than the keepalive on a live-game stream.
const IDLE_TIMEOUT_SECONDS = 30;

// Only Inngest gets near this; the app itself accepts far less from clients.
const MAX_BODY_BYTES = 32 * 1024 * 1024;

const server = Bun.serve({
  fetch: app.fetch,
  port: env.PORT,
  idleTimeout: IDLE_TIMEOUT_SECONDS,
  maxRequestBodySize: MAX_BODY_BYTES,
});

baseLogger.info(
  { port: server.port, env: env.NODE_ENV },
  `Server listening on ${server.url}`,
);

if (env.NODE_ENV === "production" && !redis) {
  baseLogger.warn(
    "UPSTASH_REDIS_REST_URL is not set: running uncached, and matchmaking only pairs players on this instance",
  );
}

let stopping = false;

async function shutdown(reason: string, exitCode: number): Promise<void> {
  if (stopping) {
    baseLogger.warn({ reason }, "Second shutdown request, exiting now");
    process.exit(1);
  }

  stopping = true;
  baseLogger.info({ reason }, "Shutting down");

  beginShutdown();

  const forceExit = setTimeout(() => {
    baseLogger.warn(
      { graceMs: SHUTDOWN_GRACE_MS },
      "Connections still open after the grace period, exiting anyway",
    );
    process.exit(1);
  }, SHUTDOWN_GRACE_MS);

  forceExit.unref();

  try {
    await server.stop(false);
  } catch (error) {
    baseLogger.error({ err: error }, "Error while closing the server");
    exitCode = 1;
  }

  try {
    await db.$disconnect();
  } catch (error) {
    baseLogger.error({ err: error }, "Error disconnecting from the database");
  }

  await flushSentry();

  clearTimeout(forceExit);
  baseLogger.info("Shutdown complete");
  process.exit(exitCode);
}

async function flushSentry(): Promise<void> {
  if (!env.SENTRY_DSN) {
    return;
  }

  try {
    await Sentry.flush(SENTRY_FLUSH_MS);
  } catch {}
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, (received) => {
    void shutdown(received, 0);
  });
}

process.on("unhandledRejection", (reason) => {
  baseLogger.error({ err: reason }, "Unhandled promise rejection");
  Sentry.captureException(reason, { tags: { source: "unhandledRejection" } });
});

process.on("uncaughtException", (error) => {
  baseLogger.fatal({ err: error }, "Uncaught exception, shutting down");
  Sentry.captureException(error, { tags: { source: "uncaughtException" } });

  if (stopping) {
    return;
  }

  void shutdown("uncaughtException", 1);
});
