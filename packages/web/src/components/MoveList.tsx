import { movePairs, type Game } from "@openchess/shared";
import { useEffect, useRef } from "react";
import { Icon, type IconName } from "./Icon";

export function MoveList({
  game,
  shownPly,
  onShow,
}: {
  game: Game;
  shownPly: number;
  onShow: (ply: number) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const ply = game.history.length;
  const pairs = movePairs(game);
  const firstIsBlack = game.history[0]?.before.turn === "b";

  // Keep the move on the board in view. Only the list scrolls, never the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run per move shown
  useEffect(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }
    const current = list.querySelector<HTMLElement>(".san.on");
    if (!current) {
      list.scrollTop = 0;
      return;
    }
    const box = list.getBoundingClientRect();
    const move = current.getBoundingClientRect();
    if (move.top < box.top) {
      list.scrollTop -= box.top - move.top;
    } else if (move.bottom > box.bottom) {
      list.scrollTop += move.bottom - box.bottom;
    }
  }, [shownPly, ply]);

  const cell = (san: string | null, at: number) =>
    san === null || san === "…" ? (
      <span className="san">{san}</span>
    ) : (
      <button
        type="button"
        className={`san${shownPly === at ? " on" : ""}`}
        aria-current={shownPly === at ? "true" : undefined}
        onClick={() => onShow(at)}
      >
        {san}
      </button>
    );

  const step = (
    name: IconName,
    label: string,
    to: number,
    disabled: boolean,
  ) => (
    <button
      type="button"
      onClick={() => onShow(to)}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      <Icon name={name} />
    </button>
  );

  const atStart = shownPly === 0;
  const atEnd = shownPly === ply;

  return (
    <>
      {pairs.length === 0 ? (
        <div className="moves-empty">
          <strong>No moves yet</strong>
          <span>Drag a piece, or click it and then its destination.</span>
        </div>
      ) : (
        <ol className="moves" ref={listRef} aria-label="Moves">
          {pairs.map((pair, row) => {
            const whitePly = (firstIsBlack ? row * 2 - 1 : row * 2) + 1;
            return (
              <li key={pair.number}>
                <span className="num">{pair.number}</span>
                {cell(pair.white, whitePly)}
                {cell(pair.black, whitePly + 1)}
              </li>
            );
          })}
        </ol>
      )}
      <div className="nav">
        {step("first", "First move", 0, atStart)}
        {step("previous", "Previous move", shownPly - 1, atStart)}
        {step("next", "Next move", shownPly + 1, atEnd)}
        {step("last", "Latest move", ply, atEnd)}
      </div>
    </>
  );
}
