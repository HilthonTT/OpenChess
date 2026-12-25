"use client";

import {
  PERSONALITY_LIST,
  STARTING_FEN,
  TIME_CONTROLS,
  TIME_CONTROL_KEYS,
  randomChess960Fen,
  type Color,
  type Game,
} from "@openchess/shared";
import { useEffect, useId, useRef, useState } from "react";
import { importGame } from "@/lib/import-game";
import type { Config } from "@/lib/session";
import { Icon } from "./Icon";

type Props = {
  initial: Config;
  onClose: () => void;
  onStart: (config: Config, game?: Game) => void;
};

type Side = Color | "random";

/** Real radio inputs, so arrow keys and screen readers work as they should. */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="segmented">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NewGameDialog({ initial, onClose, onStart }: Props) {
  const [mode, setMode] = useState(initial.mode);
  const [personality, setPersonality] = useState(initial.personality);
  const [side, setSide] = useState<Side>(initial.human);
  const [variant, setVariant] = useState(initial.variant);
  const [time, setTime] = useState(initial.time);
  const [importText, setImportText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const botName = useId();

  // The native modal traps focus, closes on Escape and restores focus after.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function start() {
    const human: Color =
      side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side;

    let startFen = variant === "chess960" ? randomChess960Fen() : STARTING_FEN;
    let game: Game | undefined;

    const text = importText.trim();
    if (text) {
      try {
        ({ startFen, game } = importGame(text));
      } catch (problem) {
        setError(
          problem instanceof Error ? problem.message : "Could not read that.",
        );
        return;
      }
    }

    onStart({ mode, personality, human, startFen, variant, time }, game);
  }

  return (
    // A press on the backdrop lands on the dialog element itself.
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby="new-game-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <form
        className="dialog-body"
        onSubmit={(event) => {
          event.preventDefault();
          start();
        }}
      >
        <header className="dialog-head">
          <h2 id="new-game-title">New game</h2>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close"
          >
            <Icon name="close" />
          </button>
        </header>

        <div className="dialog-scroll">
          <Segmented
            label="Opponent"
            value={mode}
            onChange={setMode}
            options={[
              { value: "ai", label: "Computer" },
              { value: "local", label: "Pass and play" },
            ]}
          />

          {mode === "ai" && (
            <>
              <fieldset className="field">
                <legend>Bot</legend>
                <div className="bots">
                  {PERSONALITY_LIST.map((entry) => (
                    <label key={entry.id} className="bot">
                      <input
                        type="radio"
                        name={botName}
                        checked={entry.id === personality}
                        onChange={() => setPersonality(entry.id)}
                      />
                      <span className="bot-top">
                        <strong>{entry.name}</strong>
                        <span className="rating">{entry.elo}</span>
                      </span>
                      <span className="bot-blurb">{entry.blurb}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <Segmented
                label="Play as"
                value={side}
                onChange={setSide}
                options={[
                  { value: "w", label: "White" },
                  { value: "random", label: "Random" },
                  { value: "b", label: "Black" },
                ]}
              />
            </>
          )}

          <Segmented
            label="Clock"
            value={time}
            onChange={setTime}
            options={[
              { value: "none", label: "None" },
              ...TIME_CONTROL_KEYS.map((key) => ({
                value: key,
                label: TIME_CONTROLS[key].label,
              })),
            ]}
          />

          <Segmented
            label="Starting position"
            value={variant}
            onChange={setVariant}
            options={[
              { value: "standard", label: "Standard" },
              { value: "chess960", label: "Chess960" },
            ]}
          />

          <details className="import">
            <summary>Start from a FEN or PGN</summary>
            <textarea
              aria-label="FEN or PGN"
              value={importText}
              onChange={(event) => {
                setImportText(event.target.value);
                setError(null);
              }}
              placeholder="Paste it here. It replaces the starting position above."
              rows={4}
              spellCheck={false}
            />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </details>
        </div>

        <footer className="dialog-foot">
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary">
            Start game
          </button>
        </footer>
      </form>
    </dialog>
  );
}
