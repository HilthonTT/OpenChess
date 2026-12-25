import type { Piece as PieceCode } from "@openchess/shared";

type Shape = { body: React.ReactNode; detail?: React.ReactNode };

// Drawn for OpenChess on a 100x100 grid: a filled silhouette, then thin
// detail lines. The knight is the one in the logo.
const SHAPES: Record<string, Shape> = {
  p: {
    body: (
      <>
        <path d="M50 20a13 13 0 0 1 8.5 22.8c3 1.2 4.5 2.7 4.5 5.2h-6c.8 13 5 21 13 30H30c8-9 12.2-17 13-30h-6c0-2.5 1.5-4 4.5-5.2A13 13 0 0 1 50 20Z" />
      </>
    ),
  },
  r: {
    body: (
      <>
        <path d="M28 18h11v8h6v-8h10v8h6v-8h11v20l-8 7 3 26 5 7H28l5-7 3-26-8-7Z" />
      </>
    ),
    detail: (
      <>
        <path d="M36 45h28M33 71h34" />
      </>
    ),
  },
  n: {
    body: (
      <>
        <path d="M30 80C30 65 47 59 48 45C43 50 37 51 33 53L28 58C23 61 15 56 16 50C17 45 22 40 25 33C27 27 32 22 38 20L40 9L50 18C70 22 80 44 76 80Z" />
      </>
    ),
    detail: (
      <>
        <path d="M56 27C66 35 70 50 69 68" />
        <circle fill="currentColor" stroke="none" cx="35" cy="33" r="2.6" />
      </>
    ),
  },
  b: {
    body: (
      <>
        <circle cx="50" cy="14" r="5" />
        <path d="M50 19C39 27 32 37 32 46c0 7 4 12 9 15-1 7-5 12-12 17h42c-7-5-11-10-12-17 5-3 9-8 9-15 0-9-7-19-18-27Z" />
      </>
    ),
    detail: (
      <>
        <path d="M50 32v16M42 40h16M41 61h18" />
      </>
    ),
  },
  q: {
    body: (
      <>
        <path d="M20 30l11 30-2 18h42l-2-18 11-30-15 17-4-25-11 22-11-22-4 25Z" />
        <circle cx="19" cy="27" r="4.5" />
        <circle cx="38" cy="19" r="4.5" />
        <circle cx="62" cy="19" r="4.5" />
        <circle cx="81" cy="27" r="4.5" />
      </>
    ),
    detail: (
      <>
        <path d="M32 61c12-3.5 24-3.5 36 0M30.5 70c13-3 26-3 39 0" />
      </>
    ),
  },
  k: {
    body: (
      <>
        <path d="M46.5 7h7v6h6v7h-6v9h-7v-9h-6v-7h6Z" />
        <path d="M50 40c4-11 12-14 19-12 10 3 13 14 7 23l-7 10 1 17H30l1-17-7-10c-6-9-3-20 7-23 7-2 15 1 19 12Z" />
      </>
    ),
    detail: (
      <>
        <path d="M50 40v18M31 61c12-3.5 26-3.5 38 0M30.5 70c13-3 26-3 39 0" />
      </>
    ),
  },
};

export function Piece({ piece }: { piece: PieceCode }) {
  const shape = SHAPES[piece.toLowerCase()];
  return (
    <svg
      viewBox="0 0 100 100"
      className={`piece ${piece === piece.toUpperCase() ? "piece-w" : "piece-b"}`}
      aria-hidden="true"
    >
      <g className="piece-body">
        {shape?.body}
        <rect x="23" y="78" width="54" height="11" rx="3" />
      </g>
      <g className="piece-detail">{shape?.detail}</g>
    </svg>
  );
}
