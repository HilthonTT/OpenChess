"use client";

import {
  PERSONALITIES,
  STARTING_FEN,
  capturedPieces,
  findKing,
  findLegalMove,
  findUciMove,
  isInCheck,
  materialBalance,
  needsPromotion,
  openingOf,
  randomChess960Fen,
  toFen,
  toPgn,
  type Color,
  type Game,
  type PromotionPiece,
} from "@openchess/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_CONFIG,
  applyMove,
  checkFlag,
  endingOf,
  isComputerTurn,
  load,
  newSession,
  playerName,
  remaining,
  save,
  takeBack,
  type Config,
  type Session,
} from "@/lib/session";
import { useAi } from "@/lib/use-ai";
import { Board } from "./Board";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { MoveList } from "./MoveList";
import { NewGameDialog } from "./NewGameDialog";
import { PlayerBar } from "./PlayerBar";

const REPO = "https://github.com/HilthonTT/OpenChess";

function resultText(result: string, config: Config): string {
  if (result === "1/2-1/2") {
    return "Draw";
  }
  const winner: Color = result === "1-0" ? "w" : "b";
  if (config.mode === "ai") {
    return winner === config.human ? "You won" : "You lost";
  }
  return winner === "w" ? "White wins" : "Black wins";
}

function today(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

export function ChessApp() {
  const [session, setSession] = useState<Session>(() =>
    newSession(DEFAULT_CONFIG),
  );
  const [ready, setReady] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [orientation, setOrientation] = useState<Color>("w");
  const [autoFlip, setAutoFlip] = useState(false);
  const [promotion, setPromotion] = useState<{
    from: number;
    to: number;
  } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const ai = useAi();
  // The finished game whose result card has been put away.
  const [dismissed, setDismissed] = useState<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = useCallback((message: string) => {
    // Restart the countdown, or an earlier toast's timer cuts this one short.
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const { game, config } = session;
  const ending = endingOf(session);
  const turn = game.position.turn;

  // Restore the last game once mounted; the server render always starts fresh.
  useEffect(() => {
    const restored = load();
    if (restored) {
      setSession(restored);
      setOrientation(
        restored.config.mode === "ai" ? restored.config.human : "w",
      );
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      save(session);
    }
  }, [ready, session]);

  // The session only changes when a move is made, so bank the running clock on
  // the way out as well.
  useEffect(() => {
    if (!ready) {
      return;
    }
    const onHide = () => save(session);
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [ready, session]);

  // Tick the clocks, and flag whoever runs out.
  const clockRunning =
    session.clocks !== null && session.turnStartedAt !== null && !ending;
  useEffect(() => {
    if (!clockRunning) {
      return;
    }
    const timer = setInterval(() => {
      const at = Date.now();
      setNow(at);
      setSession((current) => checkFlag(current, at));
    }, 100);
    return () => clearInterval(timer);
  }, [clockRunning]);

  // Let the computer move when it is its turn.
  const computerTurn = ready && isComputerTurn(session);
  const sessionId = session.id;
  const ply = game.history.length;
  // The position for a given ply of a given game never changes, so the
  // session id and ply are all this needs to re-run on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on ply
  useEffect(() => {
    if (!computerTurn) {
      setThinking(false);
      return;
    }
    let cancelled = false;
    setThinking(true);
    const started = Date.now();
    const fen = toFen(game.position);
    const history = game.history.map((entry) => toFen(entry.before));

    const reply = (uci: string | null) => {
      if (cancelled || uci === null) {
        return;
      }
      // A beat of delay so an instant reply still reads as a move being made.
      const wait = Math.max(0, 350 - (Date.now() - started));
      setTimeout(() => {
        if (cancelled) {
          return;
        }
        setSession((current) => {
          if (current.id !== sessionId || current.game.history.length !== ply) {
            return current;
          }
          const move = findUciMove(current.game, uci);
          return move ? applyMove(current, move, Date.now()) : current;
        });
        setThinking(false);
      }, wait);
    };
    ai.think(fen, history, config.personality).then(reply, () => {
      if (!cancelled) {
        setThinking(false);
        flash("The engine stopped. Take back a move to try again.");
      }
    });

    return () => {
      cancelled = true;
      ai.cancel();
    };
  }, [computerTurn, sessionId, ply]);

  // Pass & play: turn the board to whoever is moving.
  useEffect(() => {
    if (autoFlip && config.mode === "local") {
      setOrientation(turn);
    }
  }, [autoFlip, config.mode, turn]);

  const viewing = viewPly !== null && viewPly < ply;
  const shownPly = viewing ? viewPly : ply;
  const shownPosition = viewing
    ? game.history[shownPly]!.before
    : game.position;
  const shownLast = shownPly > 0 ? game.history[shownPly - 1]!.move : null;
  const shownCheck = isInCheck(shownPosition, shownPosition.turn)
    ? findKing(shownPosition.board, shownPosition.turn)
    : null;

  const movable: Color | null =
    viewing || ending || !ready || dialogOpen
      ? null
      : config.mode === "local"
        ? turn
        : turn === config.human
          ? turn
          : null;

  function commit(from: number, to: number, piece?: PromotionPiece) {
    const move = findLegalMove(game, from, to, piece);
    if (!move) {
      return;
    }
    setSession((current) => applyMove(current, move, Date.now()));
  }

  const picking = promotion !== null && movable !== null;

  function handleMove(from: number, to: number) {
    if (needsPromotion(game, from, to)) {
      setPromotion({ from, to });
      return;
    }
    commit(from, to);
  }

  function handlePromote(piece: PromotionPiece | null) {
    if (promotion && piece) {
      commit(promotion.from, promotion.to, piece);
    }
    setPromotion(null);
  }

  function startGame(next: Config, imported?: Game) {
    ai.cancel();
    const created = newSession(next, imported);
    setSession(created);
    setViewPly(null);
    setPromotion(null);
    setOrientation(
      next.mode === "ai"
        ? next.human
        : autoFlip
          ? created.game.position.turn
          : "w",
    );
    setDialogOpen(false);
  }

  /** The same game again: sides swap after a result, not on a restart. */
  function rematch() {
    const swapped: Color = config.human === "w" ? "b" : "w";
    startGame({
      ...config,
      human: ending ? swapped : config.human,
      startFen:
        config.variant === "chess960" ? randomChess960Fen() : config.startFen,
    });
  }

  function handleUndo() {
    ai.cancel();
    setPromotion(null);
    setViewPly(null);
    setSession((current) => takeBack(current, Date.now()));
  }

  function endWith(result: Session["ending"]) {
    ai.cancel();
    setSession((current) => ({
      ...current,
      ending: result,
      turnStartedAt: null,
    }));
  }

  function handleResign() {
    const loser: Color = config.mode === "ai" ? config.human : turn;
    endWith({
      result: loser === "w" ? "0-1" : "1-0",
      reason: `${loser === "w" ? "White" : "Black"} resigned`,
    });
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      flash(`${what} copied`);
    } catch {
      flash("Clipboard is unavailable here");
    }
  }

  function pgn() {
    return toPgn(game, {
      result: ending?.result ?? "*",
      tags: {
        event: "OpenChess local game",
        site: typeof location === "undefined" ? "OpenChess" : location.href,
        date: today(),
        white: playerName(config, "w"),
        black: playerName(config, "b"),
      },
    });
  }

  function showPly(to: number) {
    setPromotion(null);
    setViewPly(to >= ply ? null : Math.max(0, to));
  }

  // Arrow keys step through the game, f flips.
  const keyState = useRef({ ply, shownPly, showPly, dialogOpen });
  keyState.current = { ply, shownPly, showPly, dialogOpen };
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) {
        return;
      }
      const state = keyState.current;
      // Leave Ctrl+F, Alt+Left and friends to the browser.
      if (state.dialogOpen || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const go = state.showPly;
      switch (event.key) {
        case "ArrowLeft":
          go(state.shownPly - 1);
          break;
        case "ArrowRight":
          go(state.shownPly + 1);
          break;
        case "Home":
        case "ArrowUp":
          go(0);
          break;
        case "End":
        case "ArrowDown":
          go(state.ply);
          break;
        case "f":
          setOrientation((current) => (current === "w" ? "b" : "w"));
          break;
        default:
          return;
      }
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Material follows the board, so stepping back shows it as it stood then.
  const captured = useMemo(
    () => capturedPieces({ ...game, history: game.history.slice(0, shownPly) }),
    [game, shownPly],
  );
  const balance = materialBalance(shownPosition);
  const opening = useMemo(() => openingOf(game), [game]);

  const top: Color = orientation === "w" ? "b" : "w";
  const bottom: Color = orientation;
  const bar = (color: Color) => (
    <PlayerBar
      name={playerName(config, color)}
      rating={
        config.mode === "ai" && color !== config.human
          ? PERSONALITIES[config.personality].elo
          : null
      }
      color={color}
      captured={color === "w" ? captured.byWhite : captured.byBlack}
      advantage={color === "w" ? balance : -balance}
      clock={remaining(session, color, now)}
      active={!ending && turn === color}
      thinking={thinking && turn === color}
    />
  );

  const status = ending
    ? `${resultText(ending.result, config)} · ${ending.reason}`
    : thinking
      ? `${playerName(config, turn)} is thinking`
      : config.mode === "ai"
        ? turn === config.human
          ? game.status === "check"
            ? "Your move, you are in check"
            : "Your move"
          : "Waiting…"
        : `${turn === "w" ? "White" : "Black"} to move${game.status === "check" ? ", in check" : ""}`;

  const unnamed =
    config.startFen !== STARTING_FEN
      ? "Custom position"
      : ply === 0
        ? "Starting position"
        : "No named opening";
  const result = ending ? resultText(ending.result, config) : null;
  const showResult = result !== null && !viewing && dismissed !== session.id;

  return (
    <div className="app">
      <header className="topbar">
        <h1 aria-label="OpenChess">
          <Logo />
        </h1>
        <nav className="topbar-actions" aria-label="Site">
          <a className="text-link" href={`${REPO}/releases/latest`}>
            Terminal app
          </a>
          <a className="text-link" href={REPO}>
            GitHub
          </a>
          <button
            type="button"
            className="button primary"
            onClick={() => setDialogOpen(true)}
          >
            New game
          </button>
        </nav>
      </header>

      <main className="layout">
        <section className="board-column" aria-label="Board">
          {bar(top)}
          <div className="board-holder">
            <Board
              position={shownPosition}
              ply={shownPly}
              orientation={orientation}
              movable={movable}
              legalMoves={game.legalMoves}
              lastMove={shownLast}
              check={shownCheck}
              promotion={picking ? { square: promotion.to, color: turn } : null}
              onMove={handleMove}
              onPromote={handlePromote}
            />
            {ending && showResult && (
              <div className="result-card" role="status">
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setDismissed(session.id)}
                  aria-label="Close result"
                >
                  <Icon name="close" />
                </button>
                <span className="result-score">
                  {ending.result.replaceAll("1/2", "½").replace("-", " – ")}
                </span>
                <strong>{result}</strong>
                <span className="muted">{ending.reason}</span>
                <div className="result-actions">
                  <button
                    type="button"
                    className="button primary"
                    onClick={rematch}
                  >
                    Rematch
                  </button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => setDialogOpen(true)}
                  >
                    New game
                  </button>
                </div>
              </div>
            )}
          </div>
          {bar(bottom)}
        </section>

        <aside className="panel" aria-label="Game">
          <div className="status">
            <p className="status-text" aria-live="polite">
              {status}
            </p>
            <p className="status-opening">
              {config.variant === "chess960" && <span>Chess960</span>}
              {opening ? (
                <>
                  <span className="eco">{opening.eco}</span>
                  <span>{opening.name}</span>
                </>
              ) : (
                config.variant === "standard" && <span>{unnamed}</span>
              )}
            </p>
          </div>

          <MoveList game={game} shownPly={shownPly} onShow={showPly} />

          <div className="actions">
            <button
              type="button"
              onClick={handleUndo}
              disabled={ply === 0 || session.ending !== null}
            >
              <Icon name="undo" />
              Take back
            </button>
            <button
              type="button"
              onClick={() =>
                setOrientation((current) => (current === "w" ? "b" : "w"))
              }
            >
              <Icon name="flip" />
              Flip board
            </button>
            <button type="button" onClick={() => copy(pgn(), "PGN")}>
              <Icon name="copy" />
              Copy PGN
            </button>
            <button
              type="button"
              onClick={() => copy(toFen(shownPosition), "FEN")}
            >
              <Icon name="copy" />
              Copy FEN
            </button>
            {config.mode === "local" ? (
              <button
                type="button"
                onClick={() =>
                  endWith({ result: "1/2-1/2", reason: "Draw agreed" })
                }
                disabled={ending !== null || ply === 0}
              >
                <Icon name="draw" />
                Agree draw
              </button>
            ) : (
              <button type="button" onClick={rematch}>
                <Icon name="rematch" />
                {ending ? "Rematch" : "Restart"}
              </button>
            )}
            <button
              type="button"
              className="danger"
              onClick={handleResign}
              disabled={ending !== null || ply === 0}
            >
              <Icon name="flag" />
              Resign
            </button>
          </div>
          {config.mode === "local" && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={autoFlip}
                onChange={(event) => setAutoFlip(event.target.checked)}
              />
              Turn the board to whoever is moving
            </label>
          )}
        </aside>
      </main>

      <footer className="footer">
        <p>
          The engine runs in your browser. Games are saved on this device only.
        </p>
        <p className="shortcuts">
          <kbd>←</kbd> <kbd>→</kbd> step through moves <kbd>F</kbd> flip board
        </p>
      </footer>

      {dialogOpen && (
        <NewGameDialog
          initial={config}
          onClose={() => setDialogOpen(false)}
          onStart={startGame}
        />
      )}

      <div className="toast-region" role="status">
        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  );
}
