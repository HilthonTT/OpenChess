import { describe, expect, test } from "bun:test";
import { BOARD_ROWS, layoutBoard } from "./board-layout";

describe("fitting the board to the terminal", () => {
  test("a standard 80x24 terminal still gets the full board", () => {
    expect(layoutBoard({ width: 80, height: 24 }, 0).size).toBe("full");
  });

  test("what a screen shows around the board can shrink it", () => {
    expect(layoutBoard({ width: 80, height: 24 }, 5).size).toBe("compact");
  });

  test("a narrow terminal gets the compact board however tall it is", () => {
    expect(layoutBoard({ width: 70, height: 60 }, 0).size).toBe("compact");
  });

  test("it never plans more lines than the terminal has", () => {
    for (let height = 22; height <= 60; height++) {
      for (let reserve = 0; reserve <= 6; reserve++) {
        const layout = layoutBoard({ width: 100, height }, reserve);
        const planned =
          BOARD_ROWS[layout.size] +
          6 +
          reserve +
          (layout.padded ? 3 : 0) +
          (layout.spaced ? 4 : 0);
        expect(planned).toBeLessThanOrEqual(height);
      }
    }
  });
});
