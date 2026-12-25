import type { MiddlewareHandler, Schema } from "hono";
import { OpenAPIHono, type Hook } from "@hono/zod-openapi";
import { getBunServer } from "@hono/bun";
import { bodyLimit } from "hono/body-limit";
import { requestId } from "hono/request-id";
import { compress } from "hono/compress";
import { prettyJSON } from "hono/pretty-json";
import { createMiddleware } from "hono/factory";
import { timeout } from "hono/timeout";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { sentry } from "@sentry/hono/bun";
import { pinoLogger } from "../middlewares/pino-logger";
import type { PlayerEnv } from "../middlewares/require-user";
import env from "../env";
import { developmentCORS } from "../security/cors";
import { createEnvironmentBasedCORS } from "../security/cors-patterns";
import { securityHeadersMiddleware } from "../security/headers";
import { ipRateLimit } from "../middlewares/rate-limit";
import { isHealthPath, isStreamingPath } from "./paths";
import {
  defaultHook,
  notFound,
  onError,
  problemFor,
  problemResponse,
} from "./problem-details";
import type { AppBindings, AppOpenAPI } from "./types";
import { recorder } from "../middlewares/recorder";

export function createRouter() {
  return new OpenAPIHono<AppBindings>({
    strict: false,
    defaultHook,
  });
}

export function createPlayerRouter() {
  return new OpenAPIHono<PlayerEnv>({
    strict: false,
    defaultHook: defaultHook as unknown as Hook<
      unknown,
      PlayerEnv,
      string,
      unknown
    >,
  });
}

const INNGEST_PATH = "/api/inngest";

// Everything a client sends is a move, a name or a short form.
const MAX_BODY_BYTES = 64 * 1024;

const limitBody = bodyLimit({
  maxSize: MAX_BODY_BYTES,
  onError: (c) =>
    problemResponse(
      c,
      problemFor(c, {
        status: HttpStatusCodes.REQUEST_TOO_LONG,
        detail: `The request body is over ${MAX_BODY_BYTES / 1024} KB`,
      }),
    ),
});

// Well above what one player at the board needs, so that a shared address
// (a school, a mobile carrier) is not held to one person's budget.
const limitAddress = ipRateLimit({
  windowMs: 60_000,
  max: 600,
  trustedProxies: env.TRUST_PROXY,
});

// Inngest signs its requests, sends whole job states, and calls in bursts.
function exceptInngestAndHealth(
  limit: MiddlewareHandler<AppBindings>,
): MiddlewareHandler<AppBindings> {
  return (c, next) =>
    c.req.path === INNGEST_PATH || isHealthPath(c.req.path)
      ? next()
      : limit(c, next);
}

type BunServer = { timeout(request: Request, seconds: number): void };

const requestTimeout = createMiddleware(async (c, next) => {
  const { pathname } = new URL(c.req.url);
  // Inngest steps (paging every subscription, say) can outlast 5s; cutting them
  // off only makes Inngest retry the same step until it gives up.
  if (isStreamingPath(pathname) || pathname === INNGEST_PATH) {
    // Nor may Bun hang up while a step is still working and nothing is sent. A
    // stream is left to the idle timeout: its keepalive is what holds it open.
    if (pathname === INNGEST_PATH && c.env) {
      getBunServer<BunServer>(c)?.timeout?.(c.req.raw, 0);
    }
    return next();
  }

  return timeout(5_000)(c, next);
});

function createCORS() {
  return env.NODE_ENV === "production"
    ? createEnvironmentBasedCORS()
    : developmentCORS;
}

export default function createApp() {
  const app = createRouter();

  if (env.SENTRY_DSN) {
    app.use(
      sentry(app, {
        dsn: env.SENTRY_DSN,
        environment: env.NODE_ENV,
        tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,
        shouldHandleError: () => false,
      }),
    );
  }

  app
    .use(prettyJSON())
    .use(requestId())
    .use(pinoLogger())
    .use(recorder)
    .use(securityHeadersMiddleware())
    .use(createCORS().middleware())
    .use(compress({ contentTypeFilter: /^application\/json/ }))
    .use(exceptInngestAndHealth(limitAddress))
    .use(exceptInngestAndHealth(limitBody))
    .use(requestTimeout);

  app.notFound(notFound);
  app.onError(onError);
  return app;
}

export function createTestApp<S extends Schema>(router: AppOpenAPI<S>) {
  return createApp().route("/", router);
}
