import { describe, expect, test } from "bun:test";
import { contrast, THEMES, toBoardTheme, toUITheme } from "./theme";

test("faint text can be read in every theme", () => {
  for (const { colors } of THEMES) {
    expect(
      contrast(toUITheme(colors).faint, colors.background),
    ).toBeGreaterThan(2.9);
  }
});

describe("the board in every theme", () => {
  for (const theme of THEMES) {
    test(`${theme.name} keeps both armies readable on every square`, () => {
      const board = toBoardTheme(theme.colors);
      const squares = [
        board.lightSquare,
        board.darkSquare,
        board.selectedBg,
        board.lastMoveBg,
        board.captureBg,
        board.checkBg,
        board.arrowBg,
        board.replyArrowBg,
        board.premoveBg,
      ];

      for (const square of squares) {
        expect(contrast(board.whitePiece, square)).toBeGreaterThan(3);
        expect(contrast(board.blackPiece, square)).toBeGreaterThan(3);
      }
      expect(contrast(board.lightSquare, board.darkSquare)).toBeGreaterThan(
        1.5,
      );
    });
  }
});
