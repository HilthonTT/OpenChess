import type { ReactNode } from "react";
import { MouseButton, type MouseEvent } from "@opentui/core";
import {
  FILES,
  fileOf,
  isPiece,
  pieceAt,
  pieceColor,
  rankOf,
  squareAt,
} from "@openchess/shared";
import type { Board as BoardState, Move, Premove } from "@openchess/shared";
import { useBoardTheme } from "../providers/theme";
import { usePieceSet } from "../providers/pieces";
import { useBoardSize, type BoardSize } from "./board-layout";
import { renderPiece } from "./pieces";

interface BoardProps {
  board: BoardState;
  cursor: number;
  selected: number | null;
  targets: Move[];
  lastMove: Move | null;
  checkSquare: number | null;
  flipped: boolean;
  premove?: Premove | null;
  arrows?: readonly Move[];
  onSquareClick?: (square: number) => void;
}

const LABEL_WIDTH = 3;
const CELL_WIDTH: Record<BoardSize, number> = { full: 5, compact: 3 };

export function Board({
  board,
  cursor,
  selected,
  targets,
  lastMove,
  checkSquare,
  flipped,
  premove = null,
  arrows = [],
  onSquareClick,
}: BoardProps) {
  const theme = useBoardTheme();
  const pieceSet = usePieceSet();
  const size = useBoardSize();
  const cellWidth = CELL_WIDTH[size];

  const moveTargets = new Set(targets.map((move) => move.to));
  const captureTargets = new Set(
    targets.filter((move) => move.captured !== null).map((move) => move.to),
  );

  const arrowSquares = new Map<number, { primary: boolean; head: boolean }>();
  for (const [index, move] of [...arrows].reverse().entries()) {
    const primary = index === arrows.length - 1;
    arrowSquares.set(move.from, { primary, head: false });
    arrowSquares.set(move.to, { primary, head: true });
  }

  const ranks = [7, 6, 5, 4, 3, 2, 1, 0];
  const files = [0, 1, 2, 3, 4, 5, 6, 7];
  const orderedRanks = flipped ? [...ranks].reverse() : ranks;
  const orderedFiles = flipped ? [...files].reverse() : files;

  function fill(square: number): string {
    if (square === selected) {
      return theme.selectedBg;
    }
    if (premove && (square === premove.from || square === premove.to)) {
      return theme.premoveBg;
    }
    if (square === checkSquare) {
      return theme.checkBg;
    }
    if (captureTargets.has(square)) {
      return theme.captureBg;
    }
    const arrow = arrowSquares.get(square);
    if (arrow) {
      return arrow.primary ? theme.arrowBg : theme.replyArrowBg;
    }
    if (lastMove && (square === lastMove.from || square === lastMove.to)) {
      return theme.lastMoveBg;
    }
    return (fileOf(square) + rankOf(square)) % 2 === 1
      ? theme.lightSquare
      : theme.darkSquare;
  }

  // The cursor is a frame around the square, so what is on it still shows.
  function edge(square: number): string {
    return square === cursor ? theme.cursor : fill(square);
  }

  function cell(square: number): ReactNode {
    const piece = pieceAt(board, square);
    const bg = fill(square);
    const marked = moveTargets.has(square) || arrowSquares.get(square)?.head;
    const glyph =
      marked && !isPiece(piece) ? "•" : renderPiece(piece, pieceSet);
    const fg = isPiece(piece)
      ? pieceColor(piece) === "w"
        ? theme.whitePiece
        : theme.blackPiece
      : theme.moveHint;
    const pad = " ".repeat((cellWidth - 3) / 2);

    return (
      <span key={`cell-${square}`} bg={bg}>
        <span fg={edge(square)}>{square === cursor ? "▌" : " "}</span>
        <span fg={fg}>{`${pad}${glyph}${pad}`}</span>
        <span fg={edge(square)}>{square === cursor ? "▐" : " "}</span>
      </span>
    );
  }

  function fileUnder(event: MouseEvent): number | null {
    const column = event.x - (event.target?.screenX ?? 0) - LABEL_WIDTH;
    const index = Math.floor(column / cellWidth);
    return column < 0 ? null : (orderedFiles[index] ?? null);
  }

  function clickOn(ranksHere: readonly number[]) {
    if (!onSquareClick) {
      return undefined;
    }

    return (event: MouseEvent) => {
      const x = event.button === MouseButton.LEFT ? fileUnder(event) : null;
      if (x === null) {
        return;
      }

      const squares = ranksHere.map((y) => squareAt(x, y));
      if (squares.length === 1) {
        onSquareClick(squares[0] as number);
        return;
      }

      // A line shared by two squares can't say which was meant. It may pick a
      // piece up when only one is there, but never guesses at a move.
      const occupied = squares.filter((square) =>
        isPiece(pieceAt(board, square)),
      );
      if (
        occupied.length === 1 &&
        !squares.some((square) => moveTargets.has(square))
      ) {
        onSquareClick(occupied[0] as number);
      }
    };
  }

  function rankRow(y: number): ReactNode {
    return (
      <text key={`rank-${y}`} onMouseDown={clickOn([y])}>
        <span fg={theme.coordinate}>{` ${y + 1} `}</span>
        {orderedFiles.map((x) => cell(squareAt(x, y)))}
      </text>
    );
  }

  // Half a line of the rank above and half of the one below. With one of these
  // on either side, a square is two lines tall and its piece sits in the middle.
  function seam(above: number | undefined, below: number | undefined) {
    const ranksHere = [above, below].filter((y) => y !== undefined);

    return (
      <text key={`seam-${above}-${below}`} onMouseDown={clickOn(ranksHere)}>
        {" ".repeat(LABEL_WIDTH)}
        {orderedFiles.map((x) =>
          above === undefined ? (
            <span key={x} fg={edge(squareAt(x, below as number))}>
              {"▄".repeat(cellWidth)}
            </span>
          ) : (
            <span
              key={x}
              fg={edge(squareAt(x, above))}
              bg={below === undefined ? undefined : edge(squareAt(x, below))}
            >
              {"▀".repeat(cellWidth)}
            </span>
          ),
        )}
      </text>
    );
  }

  const side = " ".repeat((cellWidth - 1) / 2);
  const fileLabels = orderedFiles
    .map((x) => `${side}${FILES[x]}${side}`)
    .join("");

  const rows: ReactNode[] =
    size === "compact"
      ? orderedRanks.map(rankRow)
      : [
          seam(undefined, orderedRanks[0]),
          ...orderedRanks.flatMap((y, index) => [
            rankRow(y),
            seam(y, orderedRanks[index + 1]),
          ]),
        ];

  return (
    <box flexDirection="column" flexShrink={0}>
      {rows}
      <text fg={theme.coordinate}>
        {`${" ".repeat(LABEL_WIDTH)}${fileLabels}`}
      </text>
    </box>
  );
}
