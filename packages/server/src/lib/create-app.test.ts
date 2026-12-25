import { describe, expect, test } from "bun:test";
import * as HttpStatusCodes from "stoker/http-status-codes";

import createApp from "./create-app";
import { PROBLEM_JSON_MEDIA_TYPE } from "./problem-details";

function echoApp() {
  const app = createApp();
  app.post("/api/echo", async (c) => c.text(await c.req.text()));
  app.post("/api/inngest", async (c) => c.text(await c.req.text()));
  return app;
}

const post = (path: string, bytes: number) =>
  echoApp().request(path, { method: "POST", body: "x".repeat(bytes) });

describe("request body limit", () => {
  test("lets an ordinary body through", async () => {
    expect((await post("/api/echo", 1_000)).status).toBe(HttpStatusCodes.OK);
  });

  test("answers an oversized one with a 413 problem", async () => {
    const response = await post("/api/echo", 65 * 1024);

    expect(response.status).toBe(HttpStatusCodes.REQUEST_TOO_LONG);
    expect(response.headers.get("content-type")).toBe(PROBLEM_JSON_MEDIA_TYPE);
  });

  test("and one that only declares itself oversized", async () => {
    const response = await echoApp().request("/api/echo", {
      method: "POST",
      body: "x",
      headers: { "content-length": String(65 * 1024) },
    });

    expect(response.status).toBe(HttpStatusCodes.REQUEST_TOO_LONG);
  });

  test("leaves Inngest's job states alone", async () => {
    expect((await post("/api/inngest", 65 * 1024)).status).toBe(
      HttpStatusCodes.OK,
    );
  });
});
