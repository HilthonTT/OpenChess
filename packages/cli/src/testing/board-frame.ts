import { BOARD_ROWS } from "../components/board-layout";
import { TEXT_PRESENTATION } from "../components/pieces";

const WHITE_SIDE = /\ba( +)b\1c\1d\1e\1f\1g\1h\b/;
const BLACK_SIDE = /\bh( +)g\1f\1e\1d\1c\1b\1a\b/;

/** Where a square is in a captured frame, read off the file letters under it. */
export function squareOnScreen(
  frame: string,
  name: string,
): { x: number; y: number } {
  const lines = frame.replaceAll(TEXT_PRESENTATION, "").split("\n");

  for (const [y, line] of lines.entries()) {
    const upright = line.match(WHITE_SIDE);
    const match = upright ?? line.match(BLACK_SIDE);
    if (!match) {
      continue;
    }

    const cellWidth = (match[1] as string).length + 1;
    const compact = cellWidth === 3;
    const file = name.charCodeAt(0) - "a".charCodeAt(0);
    const rank = Number(name[1]) - 1;
    const across = upright ? file : 7 - file;
    const down = upright ? 7 - rank : rank;
    const top = y - BOARD_ROWS[compact ? "compact" : "full"];

    return {
      x: (match.index as number) + across * cellWidth,
      y: compact ? top + down : top + 1 + down * 2,
    };
  }

  throw new Error("No board on screen");
}
