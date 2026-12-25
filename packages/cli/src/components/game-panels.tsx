import { useUITheme } from "../providers/theme";
import {
  capturedPieces,
  materialBalance,
  movePairs,
  opposite,
} from "@openchess/shared";
import type {
  Color,
  Game,
  GameStatus,
  Piece,
  PromotionPiece,
} from "@openchess/shared";
import { usePieceSet } from "../providers/pieces";
import { BOARD_ROWS, useBoardSize } from "./board-layout";
import { renderPiece } from "./pieces";

export const PROMOTION_CHOICES: Array<[PromotionPiece, string]> = [
  ["q", "Queen"],
  ["r", "Rook"],
  ["b", "Bishop"],
  ["n", "Knight"],
];

export const SIDE_WIDTH = 22;

export function colorName(color: Color): string {
  return color === "w" ? "White" : "Black";
}

export function describeStatus(status: GameStatus, turn: Color): string {
  switch (status) {
    case "checkmate":
      return `${colorName(opposite(turn))} wins by checkmate`;
    case "stalemate":
      return "Draw by stalemate";
    case "draw-fifty-move":
      return "Draw by the fifty-move rule";
    case "draw-repetition":
      return "Draw by threefold repetition";
    case "draw-insufficient-material":
      return "Draw by insufficient material";
    case "check":
      return `${colorName(turn)} to move — check!`;
    case "playing":
      return `${colorName(turn)} to move`;
  }
}

export function MoveList({
  game,
  marks,
  taken = 0,
}: {
  game: Game;
  marks?: ReadonlyMap<number, string>;
  /** Lines beside the board that something else is using. */
  taken?: number;
}) {
  const theme = useUITheme();
  const visiblePairs = BOARD_ROWS[useBoardSize()] - 1 - taken;
  const pairs = movePairs(game);

  let ply = 1;
  const annotated = pairs.map((pair) => {
    const whitePly = pair.white === "…" ? null : ply++;
    const blackPly = pair.black === null ? null : ply++;
    return {
      ...pair,
      whitePly,
      blackPly,
      whiteMark: whitePly === null ? "" : (marks?.get(whitePly) ?? ""),
      blackMark: blackPly === null ? "" : (marks?.get(blackPly) ?? ""),
    };
  });
  const latest = ply - 1;
  const visible = annotated.slice(Math.max(0, annotated.length - visiblePairs));

  return (
    <box flexDirection="column" width={SIDE_WIDTH} flexShrink={0}>
      <text fg={theme.walnut}>Moves</text>
      {visible.length === 0 ? (
        <text fg={theme.faint}>None yet</text>
      ) : (
        visible.map((pair) => (
          <text key={pair.number}>
            <span fg={theme.faint}>{`${pair.number}.`.padEnd(4)}</span>
            <span
              fg={theme.cream}
              bg={pair.whitePly === latest ? theme.selectionBg : undefined}
            >
              {pair.white}
            </span>
            <span fg={theme.gold}>
              {pair.whiteMark.padEnd(7 - Math.min(6, pair.white.length))}
            </span>
            <span
              fg={theme.walnut}
              bg={
                pair.black !== null && pair.blackPly === latest
                  ? theme.selectionBg
                  : undefined
              }
            >
              {pair.black ?? ""}
            </span>
            <span fg={theme.gold}>{pair.blackMark}</span>
          </text>
        ))
      )}
    </box>
  );
}

function tally(pieces: Piece[]): Array<[Piece, number]> {
  const counts = new Map<Piece, number>();
  for (const piece of pieces) {
    counts.set(piece, (counts.get(piece) ?? 0) + 1);
  }
  return [...counts];
}

function CapturedRow({
  label,
  pieces,
  advantage,
  pieceFg,
}: {
  label: string;
  pieces: Piece[];
  advantage: number;
  pieceFg: string;
}) {
  const theme = useUITheme();
  const pieceSet = usePieceSet();

  return (
    <text>
      <span fg={theme.faint}>{label.padEnd(7)}</span>
      {pieces.length === 0 ? (
        <span fg={theme.faint}>—</span>
      ) : (
        <span fg={pieceFg}>
          {tally(pieces)
            .map(
              ([piece, count]) =>
                `${renderPiece(piece, pieceSet)}${count > 1 ? count : ""}`,
            )
            .join("")}
        </span>
      )}
      {advantage > 0 ? <span fg={theme.gold}>{` +${advantage}`}</span> : null}
    </text>
  );
}

export function CapturedSummary({ game }: { game: Game }) {
  const theme = useUITheme();
  const captures = capturedPieces(game);
  const balance = materialBalance(game.position);

  return (
    <box flexDirection="column" flexShrink={0}>
      <CapturedRow
        label="White"
        pieces={captures.byWhite}
        advantage={balance}
        pieceFg={theme.walnut}
      />
      <CapturedRow
        label="Black"
        pieces={captures.byBlack}
        advantage={-balance}
        pieceFg={theme.cream}
      />
    </box>
  );
}

export function PromotionPrompt() {
  const theme = useUITheme();

  return (
    <text>
      <span fg={theme.gold}>Promote to: </span>
      {PROMOTION_CHOICES.map(([piece, label]) => (
        <span key={piece}>
          <span fg={theme.cream}>{piece.toUpperCase()}</span>
          <span fg={theme.faint}>{` ${label}  `}</span>
        </span>
      ))}
    </text>
  );
}
