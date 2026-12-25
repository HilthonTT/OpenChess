import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { GameScreen } from "../components/game-screen";
import { MatchView } from "../components/match-view";
import {
  createGame,
  isGameOver,
  play,
  randomChess960Fen,
  squareAt,
  undo,
} from "@openchess/shared";
import type { PromotionPiece } from "@openchess/shared";
import { describeStatus } from "../components/game-panels";
import { useBoardCursor } from "../hooks/use-board-cursor";
import { useGameKeys } from "../hooks/use-game-keys";
import { useMoveSelection } from "../hooks/use-move-selection";
import { useKeymap, type Keymap } from "../providers/keymap";
import { BOARD_ESCAPE, BOARD_KEYS, COPY_KEYS } from "../lib/keymaps";
import { playedSource } from "./analysis/import-pgn";
import type { PgnDetails } from "../lib/copy-game";

const PGN: PgnDetails = { tags: { event: "OpenChess local game" } };

const KEYMAP: Keymap = {
  title: "Local 1v1",
  escape: BOARD_ESCAPE,
  sections: [
    { title: "At the board", keys: BOARD_KEYS },
    {
      title: "The game",
      keys: [
        { keys: "u", label: "take the last move back" },
        { keys: "r", label: "start a new game in the same array" },
        { keys: "9", label: "switch between the ordinary array and Chess960" },
        {
          keys: "a",
          label: "review the game with the engine, once it is over",
        },
      ],
    },
    { title: "Copy out", keys: COPY_KEYS },
  ],
};

export function LocalGame() {
  const navigate = useNavigate();
  const [startFen, setStartFen] = useState<string | null>(null);
  const [game, setGame] = useState(createGame);

  const cursor = useBoardCursor({ initialSquare: squareAt(4, 1) });

  useKeymap(KEYMAP);

  const { position, status, history } = game;
  const over = isGameOver(status);

  const selection = useMoveSelection({
    game,
    cursor: cursor.cursor,
    over,
    overMessage: "The game is over — press r to play again",
  });
  const { beginCommit, clearSelection, setMessage } = selection;

  const reset = useCallback(() => {
    const fen = startFen === null ? null : randomChess960Fen();
    setStartFen(fen);
    setGame(createGame(fen ?? undefined));
    cursor.resetCursor();
    clearSelection();
    setMessage(null);
  }, [clearSelection, cursor.resetCursor, setMessage, startFen]);

  const toggleVariant = useCallback(() => {
    const fen = startFen === null ? randomChess960Fen() : null;
    setStartFen(fen);
    setGame(createGame(fen ?? undefined));
    cursor.resetCursor();
    clearSelection();
    setMessage(null);
  }, [clearSelection, cursor.resetCursor, setMessage, startFen]);

  const commit = useCallback(
    (from: number, to: number, choice?: PromotionPiece) => {
      const move = beginCommit(from, to, choice);
      if (move) {
        setGame(play(game, move));
      }
    },
    [beginCommit, game],
  );

  const clickSquare = useGameKeys({
    selection,
    cursor,
    commit,
    copy: {
      game,
      pgn: PGN,
      onNote: setMessage,
    },
    onKey: (name) => {
      switch (name) {
        case "u":
          if (history.length > 0) {
            setGame(undo(game));
            clearSelection();
            setMessage(null);
          }
          break;
        case "r":
          reset();
          break;
        case "9":
          toggleVariant();
          break;
        case "a":
          if (over) {
            void navigate("/analysis", {
              state: { source: playedSource(game, "w", PGN) },
            });
          }
          break;
      }
    },
  });

  return (
    <GameScreen
      title={`Local 1v1${startFen === null ? "" : " · Chess960"}`}
      boardReserve={0}
      onEscape={selection.handleEscape}
      hints={[
        { key: "↑↓←→", label: "move" },
        { key: "enter", label: "select" },
        { key: "u", label: "undo" },
        { key: "r", label: "new" },
        { key: "f", label: "flip" },
        { key: "y", label: "copy" },
        ...(over ? [{ key: "a", label: "analyze" }] : []),
        { key: "9", label: startFen === null ? "chess960" : "standard" },
      ]}
    >
      <MatchView
        onSquareClick={clickSquare}
        game={game}
        cursor={cursor.cursor}
        selected={selection.selected}
        targets={selection.targets}
        flipped={cursor.flipped}
        promotion={selection.promotion !== null}
        over={over}
        statusText={selection.message ?? describeStatus(status, position.turn)}
      />
    </GameScreen>
  );
}
