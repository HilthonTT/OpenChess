import { parsePgn, type Game } from "@openchess/shared";

/** Six fields, or at least the board and the side to move. */
const FEN = /^[pnbrqk1-8]+(?:\/[pnbrqk1-8]+){7}\s+[wb](?:\s|$)/i;

export type ImportedGame = { startFen: string; game: Game };

/**
 * Reads a pasted FEN or PGN; throws with a readable message when it is neither.
 * A FEN goes through the PGN reader too, which refuses positions the rules
 * cannot play on from, such as one with a king missing.
 */
export function importGame(text: string): ImportedGame {
  const trimmed = text.trim();
  const isFen = FEN.test(trimmed);
  let parsed: ReturnType<typeof parsePgn>;
  try {
    parsed = parsePgn(isFen ? `[FEN "${trimmed}"]\n\n*` : trimmed);
  } catch (error) {
    if (!isFen || !(error instanceof Error)) {
      throw error;
    }
    // The reader blames a PGN tag the person never wrote; keep the reason only.
    const reason = error.message.split('": ').at(-1);
    throw new Error(`That position cannot be played: ${reason}`);
  }
  return { startFen: parsed.startingFen, game: parsed.game };
}
