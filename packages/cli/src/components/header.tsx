import { useUITheme } from "../providers/theme";

export function Header() {
  const theme = useUITheme();

  return (
    <box flexDirection="row" gap={1} flexShrink={0}>
      <ascii-font font="tiny" text="Open" color={theme.walnut} />
      <ascii-font font="tiny" text="Chess" color={theme.cream} />
    </box>
  );
}
