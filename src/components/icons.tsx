import type { Mode, SourceKind } from "@/lib/types";

/*
 * Satu set ikon digambar pada kisi 20px dengan ujung garis lurus. Setiap ikon
 * menggambarkan benda atau aksi yang diwakilinya, bukan hiasan.
 */
const PATHS = {
  plus: "M10 4v12M4 10h12",
  search: "M13 13l4 4M14.5 8.75a5.75 5.75 0 1 1-11.5 0 5.75 5.75 0 0 1 11.5 0Z",
  sidebar: "M3 4h14v12H3zM8 4v12",
  menu: "M3 6h14M3 10h14M3 14h9",
  close: "M5 5l10 10M15 5L5 15",
  bookmark: "M5.5 3.5h9v13L10 13l-4.5 3.5z",
  file: "M5 2.5h6.5L15 6v11.5H5zM11.5 2.5V6H15M7.5 10h5M7.5 13h5",
  link: "M8.5 11.5l3-3M9 6.5l1.8-1.8a3.2 3.2 0 0 1 4.5 4.5L13.5 11M11 13.5l-1.8 1.8a3.2 3.2 0 0 1-4.5-4.5L6.5 9",
  video: "M2.5 4.5h15v11h-15zM8.5 7.5v5l4-2.5z",
  mic: "M7.5 3h5v8h-5zM4.5 9.5v1A5 5 0 0 0 9.5 15.500h1a5 5 0 0 0 5-5v-1M10 15.500V18",
  check: "M3 3h14v14H3zM6.500 10l2.500 2.500 4.500-5",
  tick: "M4.500 10.500l3.500 3.500 7.500-8",
  folder: "M2.500 4.500h5l1.500 2h8.500v9.500h-15z",
  settings: "M3 6h7M14 6h3M12 4v4M3 14h3M10 14h7M8 12v4",
  up: "M10 16V4.500M5 9.500l5-5 5 5",
  down: "M6 8l4 4 4-4",
  stop: "M6 6h8v8H6z",
  copy: "M7 7h9.500v9.500H7zM13 7V3.500H3.500V13H7",
  shorten: "M3 5h14M3 10h9M3 15h5",
  download: "M10 3v9.500M6 9l4 4 4-4M3.500 16.500h13",
  trash: "M3.500 5.500h13M7.500 5.500V3h5v2.500M5 5.500l.8 11.500h8.400L15 5.500M8.500 8.500v5.500M11.500 8.500v5.500",
  more: "M9 4h2v2H9zM9 9h2v2H9zM9 14h2v2H9z",
  edit: "M12.500 4l3.500 3.500-9 9H3.500V13z",
  tag: "M3 3h7l7 7-7 7-7-7zM6.500 6.500h.01",
  text: "M4 4.500h12M10 4.500v12",
  alert: "M10 3l8 14H2zM10 8v4.500M10 14.500v.5",
  logout: "M12 3.500H4v13h8M8.500 10H17M14 7l3 3-3 3",
  external: "M8 4H4v12h12v-4M11 4h5v5M16 4l-7 7",
  retry: "M15.500 7.500A6 6 0 1 0 16 11M16 4v4h-4",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  const filled = name === "stop" || name === "more";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={`shrink-0 ${className ?? ""}`}
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? "none" : "currentColor"}
      strokeWidth="1.5"
      strokeLinejoin="miter"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export const SOURCE_ICON: Record<SourceKind, IconName> = {
  text: "text",
  file: "file",
  link: "link",
  youtube: "video",
  audio: "mic",
};

/** Logo Ael: huruf A putih di lingkaran hitam, sama di tema gelap maupun terang. */
export function AelMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className={`shrink-0 ${className ?? ""}`}>
      <circle cx="10" cy="10" r="9.5" fill="#000" stroke="#5f6368" />
      <path fill="#fff" transform="translate(4.2 3.700) scale(.58)" d="M8.200 2h3.600l6.900 16h-3.700L10 6.100 5 18H1.300zM8 12.600h4v2.700H8z" />
    </svg>
  );
}

/** Glif garis: bentuknya menunjukkan rupa hasil dari setiap gaya ringkasan. */
export function ModeGlyph({ mode, size = 20, className }: { mode: Mode; size?: number; className?: string }) {
  const shapes: Record<Mode, React.ReactNode> = {
    bullets: (
      <>
        <path d="M3 4h2v2H3zM3 9h2v2H3zM3 14h2v2H3z" />
        <path d="M7.500 4.250H17v1.500H7.500zM7.500 9.250H17v1.500H7.500zM7.500 14.250H14v1.500H7.500z" />
      </>
    ),
    tldr: <path d="M3 7h14v2H3zM3 11h8v2H3z" />,
    actions: (
      <>
        <path d="M3 3.500h4v4H3zm1 1v2h2v-2zM3 12.500h4v4H3zm1 1v2h2v-2z" fillRule="evenodd" />
        <path d="M9 4.750h8v1.500H9zM9 13.750h8v1.500H9z" />
      </>
    ),
    eli5: <path d="M3 3.500h14v3.500H3zM3 9h9v2.500H3zM3 13.500h5V15H3z" />,
    chat: (
      <path
        d="M2.500 3.500h15v10.500H10L6 17v-3H2.500zm1.500 1.500v7.500h3.500V14l2-1.500H16V5zM6 7h8v1.250H6zM6 9.500h5v1.250H6z"
        fillRule="evenodd"
      />
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      className={`shrink-0 ${className ?? ""}`}
    >
      {shapes[mode]}
    </svg>
  );
}
