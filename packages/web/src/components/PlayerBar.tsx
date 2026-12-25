import {
  formatClock,
  type Color,
  type Piece as PieceCode,
} from "@openchess/shared";
import { Piece } from "./Piece";

const LOW_MS = 20_000;

export function PlayerBar({
  name,
  rating,
  color,
  captured,
  advantage,
  clock,
  active,
  thinking,
}: {
  name: string;
  rating: number | null;
  color: Color;
  captured: PieceCode[];
  advantage: number;
  clock: number | null;
  active: boolean;
  thinking: boolean;
}) {
  const clockClasses = ["clock"];
  if (active) {
    clockClasses.push("clock-running");
  }
  if (clock !== null && clock < LOW_MS) {
    clockClasses.push("clock-low");
  }

  return (
    <div className={`player${active ? " player-active" : ""}`}>
      <span className={`avatar avatar-${color}`}>
        <Piece piece={color === "w" ? "K" : "k"} />
      </span>
      <span className="player-name">{name}</span>
      {rating !== null && <span className="rating">{rating}</span>}
      {thinking && <span className="thinking">Thinking…</span>}
      <span className="captured">
        {captured.map((piece, index) => (
          // Captured pieces repeat and never reorder, so position is identity.
          // biome-ignore lint/suspicious/noArrayIndexKey: stable list
          <span key={index} className="captured-piece">
            <Piece piece={piece} />
          </span>
        ))}
        {advantage > 0 && <span className="advantage">+{advantage}</span>}
      </span>
      {clock !== null && (
        <span className={clockClasses.join(" ")}>{formatClock(clock)}</span>
      )}
    </div>
  );
}
