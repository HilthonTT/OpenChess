const KNIGHT =
  "M30 78C30 65 47 59 48 45C43 50 37 51 33 53L28 58C23 61 15 56 16 50C17 45 22 40 25 33C27 27 32 22 38 20L40 9L50 18C70 22 80 44 76 78Z";

/** The OpenChess mark from assets/logo.svg, plus the wordmark. */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 128 128" className="logo-mark" aria-hidden="true">
        <rect width="128" height="128" rx="28" fill="#1C1A17" />
        <g transform="translate(9.5 7) scale(1.12)">
          <path fill="#F4E9D6" d={KNIGHT} />
          <circle cx="35" cy="33" r="3.2" fill="#1C1A17" />
          <rect x="22" y="85" width="56" height="9" rx="2" fill="#E2B45A" />
        </g>
      </svg>
      <span className="logo-word">
        Open<span className="accent">Chess</span>
      </span>
    </span>
  );
}
