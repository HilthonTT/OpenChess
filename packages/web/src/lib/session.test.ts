import { beforeEach, describe, expect, test } from "bun:test";
import { STARTING_FEN, findSanMove } from "@openchess/shared";
import { importGame } from "./import-game";
import {
  DEFAULT_CONFIG,
  applyMove,
  checkFlag,
  endingOf,
  load,
  newSession,
  remaining,
  save,
  takeBack,
  type Config,
  type Session,
} from "./session";

const BLITZ: Config = { ...DEFAULT_CONFIG, mode: "local", time: "blitz" };
const KEY = "openchess:web:session";

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  },
});

beforeEach(() => store.clear());

function play(session: Session, san: string, now: number): Session {
  const move = findSanMove(session.game, san);
  if (!move) {
    throw new Error(`${san} is not legal here`);
  }
  return applyMove(session, move, now);
}

describe("applyMove", () => {
  test("ignores a move that arrives after the game has ended", () => {
    const resigned: Session = {
      ...newSession(BLITZ),
      ending: { result: "0-1", reason: "White resigned" },
    };
    expect(play(resigned, "e4", 0)).toBe(resigned);
  });

  test("ignores a move made after the flag has fallen", () => {
    const flagged = checkFlag(play(newSession(BLITZ), "e4", 0), 181_000);
    expect(endingOf(flagged)?.result).toBe("1-0");
    expect(play(flagged, "e5", 181_000).game.history).toHaveLength(1);
  });
});

describe("clocks", () => {
  test("taking back does not refund the time already spent", () => {
    let session = play(newSession(BLITZ), "e4", 0);
    session = play(session, "e5", 10_000);
    session = takeBack(session, 40_000);
    expect(remaining(session, "w", 40_000)).toBe(182_000 - 30_000);
  });

  test("taking back the first move resets both clocks", () => {
    const session = takeBack(play(newSession(BLITZ), "e4", 0), 30_000);
    expect(session.clocks).toEqual({ w: 180_000, b: 180_000 });
    expect(session.turnStartedAt).toBeNull();
  });

  test("a reload keeps the time spent on the current move", () => {
    save(play(newSession(BLITZ), "e4", 0), 60_000);
    expect(load()?.clocks?.b).toBe(120_000);
  });
});

describe("load", () => {
  test("restores the moves", () => {
    save(play(newSession(BLITZ), "e4", 0), 0);
    expect(load()?.game.history.map((entry) => entry.san)).toEqual(["e4"]);
  });

  test("discards a save naming a bot that no longer exists", () => {
    const config = { ...DEFAULT_CONFIG, personality: "retired" };
    store.set(
      KEY,
      JSON.stringify({ config, moves: [], clocks: null, ending: null }),
    );
    expect(load()).toBeNull();
  });
});

describe("importGame", () => {
  test("reads a FEN", () => {
    expect(importGame(STARTING_FEN).startFen).toBe(STARTING_FEN);
  });

  test("reads bare moves without numbers, even with a drawn result", () => {
    const { game } = importGame("e4 e5 Nf3 1/2-1/2");
    expect(game.history).toHaveLength(3);
  });

  test("refuses a FEN with a king missing", () => {
    expect(() => importGame("8/8/8/8/8/8/8/K7 w - - 0 1")).toThrow(/king/);
  });
});
