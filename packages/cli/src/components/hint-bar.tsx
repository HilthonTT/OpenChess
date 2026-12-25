import { useUITheme } from "../providers/theme";

export type Hint = {
  key: string;
  label: string;
  value?: string;
};

export function HintBar({ hints }: { hints: Hint[] }) {
  const theme = useUITheme();

  return (
    <box
      flexDirection="row"
      flexWrap="wrap"
      justifyContent="center"
      columnGap={2}
      flexShrink={0}
    >
      {hints.map((hint) => (
        <text key={`${hint.key} ${hint.label}`} flexShrink={0}>
          <span bg={theme.selectionBg} fg={theme.cream}>{` ${hint.key} `}</span>
          <span fg={theme.dim}>{` ${hint.label}`}</span>
          {hint.value ? (
            <span fg={theme.walnut}>{` ${hint.value}`}</span>
          ) : null}
        </text>
      ))}
    </box>
  );
}
