import type { ReactNode } from "react";
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import { useNavigate } from "react-router";
import { useUITheme } from "../providers/theme";
import { useKeyboardLayer, BASE_LAYER_ID } from "../providers/keyboard-layer";
import { BoardSizeProvider, layoutBoard } from "./board-layout";
import { HintBar, type Hint } from "./hint-bar";

const HINTS_WIDTH = 80;

interface GameScreenProps {
  title: string;
  subtitle?: string;
  width?: number;
  /** Set on a screen with a board: the lines it shows besides board and status. */
  boardReserve?: number;
  onEscape?: () => boolean;
  escapeLabel?: string;
  hints?: Hint[];
  children?: ReactNode;
}

export function GameScreen({
  title,
  subtitle,
  width = 48,
  boardReserve,
  onEscape,
  escapeLabel = "menu",
  hints = [],
  children,
}: GameScreenProps) {
  const theme = useUITheme();
  const navigate = useNavigate();
  const terminal = useTerminalDimensions();
  const { isTopLayer } = useKeyboardLayer();

  useKeyboard((key) => {
    if (!isTopLayer(BASE_LAYER_ID)) {
      return;
    }

    if (key.name === "escape" && !onEscape?.()) {
      void navigate("/");
    }
  });

  const board =
    boardReserve === undefined ? null : layoutBoard(terminal, boardReserve);
  const padding = !board || board.padded ? 1 : 0;

  return (
    <box
      alignItems="center"
      justifyContent="center"
      flexDirection="column"
      flexGrow={1}
      gap={padding}
      width="100%"
      height="100%"
    >
      <box
        flexDirection="column"
        alignItems="center"
        flexShrink={0}
        border
        borderStyle="rounded"
        borderColor={theme.faint}
        title={` ${title} `}
        titleColor={theme.gold}
        titleAlignment="center"
        paddingTop={padding}
        paddingBottom={padding}
        paddingLeft={2}
        paddingRight={2}
        gap={!board || board.spaced ? 1 : 0}
        width={board?.width ?? width}
        maxWidth="100%"
      >
        {subtitle ? <text fg={theme.dim}>{subtitle}</text> : null}
        <BoardSizeProvider value={board?.size ?? "full"}>
          {children}
        </BoardSizeProvider>
      </box>
      <box width="100%" maxWidth={Math.max(HINTS_WIDTH, width)} flexShrink={0}>
        <HintBar
          hints={[
            ...hints,
            { key: "?", label: "keys" },
            { key: "esc", label: escapeLabel },
          ]}
        />
      </box>
    </box>
  );
}
