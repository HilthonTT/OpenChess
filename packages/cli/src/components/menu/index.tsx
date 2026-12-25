import { useEffect, useState } from "react";
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import { useUITheme } from "../../providers/theme";
import {
  useKeyboardLayer,
  BASE_LAYER_ID,
} from "../../providers/keyboard-layer";
import { MENU_SECTIONS, type MenuItem } from "./types";
import { TEXT_PRESENTATION } from "../pieces";
import { RuleBorderChars } from "../border";

export const QUICK_PICK_LIMIT = 9;

const WIDE = 74;
const NARROW = 48;

type Section = (typeof MENU_SECTIONS)[number];
type Entry = { item: MenuItem; index: number };

const COLUMNS: Section[][] = [
  ["Play", "Train"],
  ["Community", "Account"],
];

interface MenuProps {
  /** In the order they are shown: section by section. */
  items: MenuItem[];
  onSelect: (item: MenuItem) => void;
  initialSelectedId?: string;
}

export function Menu({ items, onSelect, initialSelectedId }: MenuProps) {
  const theme = useUITheme();
  const { isTopLayer } = useKeyboardLayer();
  const wide = useTerminalDimensions().width >= WIDE;
  const [index, setIndex] = useState(() => {
    const initial = items.findIndex((item) => item.id === initialSelectedId);
    return initial === -1 ? 0 : initial;
  });

  useEffect(() => {
    setIndex((i) => Math.min(i, Math.max(0, items.length - 1)));
  }, [items.length]);

  const entries: Entry[] = items.map((item, i) => ({ item, index: i }));
  const inColumn = (sections: Section[]) =>
    entries.filter(({ item }) => sections.includes(item.section ?? "Account"));
  const columns = wide ? COLUMNS : [[...MENU_SECTIONS]];

  const select = (item: MenuItem | undefined) => {
    if (item && !item.disabled) {
      onSelect(item);
    }
  };

  const crossOver = (direction: -1 | 1) => {
    const lists = columns.map(inColumn);
    const from = lists.findIndex((list) =>
      list.some((entry) => entry.index === index),
    );
    const target = lists[from + direction];
    if (!target) {
      return;
    }
    const row = (lists[from] as Entry[]).findIndex(
      (entry) => entry.index === index,
    );
    setIndex(target[Math.min(row, target.length - 1)]?.index ?? index);
  };

  useKeyboard((key) => {
    if (!isTopLayer(BASE_LAYER_ID) || key.ctrl) {
      return;
    }

    if (key.name === "up" || key.name === "k") {
      setIndex((i) => (i - 1 + items.length) % items.length);
    } else if (key.name === "down" || key.name === "j") {
      setIndex((i) => (i + 1) % items.length);
    } else if (key.name === "left" || key.name === "h") {
      crossOver(-1);
    } else if (key.name === "right" || key.name === "l") {
      crossOver(1);
    } else if (key.name === "return") {
      select(items[index]);
    } else if (/^[1-9]$/.test(key.name)) {
      const position = Number(key.name) - 1;
      const item = items[position];
      if (item) {
        setIndex(position);
        select(item);
      }
    }
  });

  return (
    <box
      flexDirection="column"
      flexShrink={0}
      border
      borderStyle="rounded"
      borderColor={theme.faint}
      title=" Main menu "
      titleColor={theme.gold}
      titleAlignment="center"
      paddingLeft={2}
      paddingRight={2}
      width={wide ? WIDE : NARROW}
    >
      <box flexDirection="row" gap={4}>
        {columns.map((sections) => (
          <box
            key={sections.join()}
            flexDirection="column"
            flexGrow={1}
            flexBasis={0}
            gap={wide ? 1 : 0}
          >
            {sections.map((section) => (
              <box key={section} flexDirection="column">
                <text fg={theme.walnut}>
                  <b>{section}</b>
                </text>
                {inColumn([section]).map((entry) => (
                  <Row
                    key={entry.item.id}
                    item={entry.item}
                    selected={entry.index === index}
                    quickPick={
                      entry.index < QUICK_PICK_LIMIT ? entry.index + 1 : null
                    }
                    onHover={() => setIndex(entry.index)}
                    onPick={() => {
                      setIndex(entry.index);
                      select(entry.item);
                    }}
                  />
                ))}
              </box>
            ))}
          </box>
        ))}
      </box>

      <box
        border={["top"]}
        customBorderChars={RuleBorderChars}
        borderColor={theme.faint}
        alignItems="center"
      >
        <text fg={theme.dim}>{items[index]?.description ?? ""}</text>
      </box>
    </box>
  );
}

function Row({
  item,
  selected,
  quickPick,
  onHover,
  onPick,
}: {
  item: MenuItem;
  selected: boolean;
  quickPick: number | null;
  onHover: () => void;
  onPick: () => void;
}) {
  const theme = useUITheme();
  const active = selected && !item.disabled;

  return (
    <box
      onMouseMove={onHover}
      onMouseDown={onPick}
      flexDirection="row"
      justifyContent="space-between"
      paddingRight={1}
      backgroundColor={active ? theme.selectionBg : undefined}
    >
      <text>
        <span fg={theme.gold}>{active ? "▌ " : "  "}</span>
        <span fg={active ? theme.gold : theme.faint}>
          {`${item.icon}${TEXT_PRESENTATION}  `}
        </span>
        <span
          fg={item.disabled ? theme.dim : active ? theme.cream : theme.text}
        >
          {active ? <b>{item.title}</b> : item.title}
        </span>
      </text>
      <text fg={active ? theme.gold : theme.faint}>
        {item.disabled || quickPick === null ? " " : String(quickPick)}
      </text>
    </box>
  );
}
