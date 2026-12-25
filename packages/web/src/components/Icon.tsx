const PATHS = {
  first: "M7 5v14M19 5l-9 7 9 7z",
  previous: "M15 5l-8 7 8 7",
  next: "M9 5l8 7-8 7",
  last: "M17 5v14M5 5l9 7-9 7z",
  undo: "M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3",
  flip: "M7 20V5M3 9l4-4 4 4M17 4v15M13 15l4 4 4-4",
  copy: "M9 9h11v11H9zM15 9V4H4v11h5",
  rematch: "M20 11a8 8 0 1 0-2 6M20 4v7h-7",
  draw: "M5 9h14M5 15h14",
  flag: "M6 21V4h12l-3 4 3 4H6",
  close: "M6 6l12 12M18 6L6 18",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
