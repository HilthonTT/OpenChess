import { createContext, useContext } from "react";

export type BoardSize = "full" | "compact";

// Rows the squares take, without the line of file letters under them.
export const BOARD_ROWS: Record<BoardSize, number> = { full: 17, compact: 8 };

export const BOARD_SCREEN_WIDTH = 76;
const COMPACT_SCREEN_WIDTH = 58;

// The panel's border, one status line, and key hints that may wrap once.
const CHROME_ROWS = 5;

const PADDING_ROWS = 3;
const GAP_ROWS = 4;

export type BoardLayout = {
  size: BoardSize;
  width: number;
  padded: boolean;
  spaced: boolean;
};

/**
 * Fits a board screen to the terminal: the full board while it and the
 * `reserve` lines the screen shows around it fit, the compact one below that,
 * and blank lines only from what is left over.
 */
export function layoutBoard(
  terminal: { width: number; height: number },
  reserve: number,
): BoardLayout {
  const around = 1 + CHROME_ROWS + reserve;
  const wide = terminal.width >= BOARD_SCREEN_WIDTH;
  const size: BoardSize =
    wide && terminal.height >= BOARD_ROWS.full + around ? "full" : "compact";
  const spare = terminal.height - BOARD_ROWS[size] - around;

  return {
    size,
    width: wide ? BOARD_SCREEN_WIDTH : COMPACT_SCREEN_WIDTH,
    padded: spare >= PADDING_ROWS,
    spaced: spare >= PADDING_ROWS + GAP_ROWS,
  };
}

const BoardSizeContext = createContext<BoardSize>("full");

export const BoardSizeProvider = BoardSizeContext.Provider;

export function useBoardSize(): BoardSize {
  return useContext(BoardSizeContext);
}
