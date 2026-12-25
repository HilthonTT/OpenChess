import { describe, expect, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { RouterProvider } from "react-router";
import { parseArgs } from "../lib/cli-args";
import { createAppRouter } from "../router";
import { squareOnScreen } from "../testing/board-frame";

async function launch(argv: string[], width: number, height: number) {
  const parsed = parseArgs(argv);
  if (parsed.kind !== "launch") {
    throw new Error("expected a launch");
  }

  const app = await testRender(
    <RouterProvider router={createAppRouter(parsed.options)} />,
    { width, height },
  );
  const settle = async (action: () => void | Promise<void>) => {
    await act(async () => {
      await action();
      await Bun.sleep(30);
    });
    await app.flush();
  };
  await settle(() => {});

  return { ...app, frame: () => app.captureCharFrame(), settle };
}

describe("the menu", () => {
  test("fits a standard 80x24 terminal, from logo to last hint", async () => {
    const app = await launch([], 80, 24);
    const frame = app.frame();

    expect(frame).toContain("█▀█ █▀█ █▀▀ █▄ █");
    for (const text of ["Play", "Train", "Community", "Account", "quit"]) {
      expect(frame).toContain(text);
    }
  });

  test("the sideways arrows cross between the columns", async () => {
    const app = await launch([], 80, 24);
    const here = () => app.frame().match(/▌ \S+ +(\S+)/)?.[1];

    const start = here();
    await app.settle(() => app.mockInput.pressArrow("right"));
    expect(here()).toBe("Friends");
    await app.settle(() => app.mockInput.pressArrow("left"));
    expect(here()).toBe(start as string);
  });

  test("a narrow terminal stacks the sections in one column", async () => {
    const app = await launch([], 60, 40);
    const line = app
      .frame()
      .split("\n")
      .find((row) => row.includes("Community"));

    expect(line).toBeDefined();
    expect(line).not.toContain("Play");
  });
});

describe("the board at small sizes", () => {
  for (const [width, height] of [
    [80, 24],
    [60, 24],
  ] as const) {
    test(`a game can be clicked through at ${width}x${height}`, async () => {
      const app = await launch(["local"], width, height);
      for (const name of ["e2", "e4"]) {
        const { x, y } = squareOnScreen(app.frame(), name);
        await app.settle(() => app.mockMouse.click(x, y));
      }

      const frame = app.frame();
      expect(frame).toMatch(/1\.\s+e4/);
      expect(frame).toContain("Local 1v1");
      expect(frame).toContain("Black to move");
      expect(frame).toContain("menu");
    });
  }

  test("the line between two squares picks up a piece but never plays", async () => {
    const app = await launch(["local"], 80, 24);

    const pawn = squareOnScreen(app.frame(), "e2");
    await app.settle(() => app.mockMouse.click(pawn.x, pawn.y - 1));
    expect(app.frame().match(/•/g)?.length).toBe(2);

    const target = squareOnScreen(app.frame(), "e4");
    await app.settle(() => app.mockMouse.click(target.x, target.y - 1));
    expect(app.frame()).toContain("White to move");
  });
});
