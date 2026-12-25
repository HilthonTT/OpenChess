import { useUITheme } from "../providers/theme";
import { HintBar, type Hint } from "./hint-bar";

const RETRY_HINT: Hint[] = [{ key: "r", label: "retry" }];

export function ErrorNotice({
  title,
  message,
  hints = RETRY_HINT,
}: {
  title: string;
  message: string;
  hints?: Hint[] | null;
}) {
  const theme = useUITheme();

  return (
    <box flexDirection="column" alignItems="center" gap={1}>
      <text fg={theme.gold}>{title}</text>
      <text fg={theme.dim} wrapMode="word">
        {message}
      </text>
      {hints && hints.length > 0 ? <HintBar hints={hints} /> : null}
    </box>
  );
}
