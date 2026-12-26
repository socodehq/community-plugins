/** Shared inline SVG icons (no runtime icon-font dependency). */

type IconProps = { size?: number };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const FormatIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="7" y1="12" x2="20" y2="12" />
    <line x1="10" y1="18" x2="20" y2="18" />
  </svg>
);

export const MinifyIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="9 4 4 9 9 14" />
    <polyline points="15 10 20 15 15 20" />
    <line x1="4" y1="9" x2="20" y2="9" />
    <line x1="4" y1="15" x2="20" y2="15" />
  </svg>
);

export const SortIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M7 4v16" />
    <polyline points="4 8 7 4 10 8" />
    <line x1="13" y1="7" x2="20" y2="7" />
    <line x1="13" y1="12" x2="18" y2="12" />
    <line x1="13" y1="17" x2="16" y2="17" />
  </svg>
);

export const ExpandIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="8 4 12 8 16 4" />
    <polyline points="8 20 12 16 16 20" />
  </svg>
);

export const CollapseIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="8 9 12 5 16 9" />
    <polyline points="8 15 12 19 16 15" />
  </svg>
);

export const CopyIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 012-2h10" />
  </svg>
);

export const TrashIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
    <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
  </svg>
);

export const SampleIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M4 4h16v4H4z" />
    <path d="M4 12h10" />
    <path d="M4 16h7" />
    <path d="M4 20h12" />
  </svg>
);

export const SunIcon = ({ size = 18 }: IconProps) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const MoonIcon = ({ size = 18 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
  </svg>
);

export const SearchIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

export const CloseIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </svg>
);

export const SaveIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

export const StorageClearIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5v6c0 1.4 2.5 2.6 6 2.9" />
    <path d="M20 5v4" />
    <path d="M4 11v6c0 1.4 2.5 2.6 6 2.9" />
    <line x1="14.5" y1="14.5" x2="20.5" y2="20.5" />
    <line x1="20.5" y1="14.5" x2="14.5" y2="20.5" />
  </svg>
);

export const DiffIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <circle cx="6" cy="6" r="3" />
    <circle cx="18" cy="18" r="3" />
    <path d="M13 6h3a2 2 0 012 2v7" />
    <path d="M11 18H8a2 2 0 01-2-2V9" />
  </svg>
);

export const SwapIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="17 4 21 8 17 12" />
    <line x1="3" y1="8" x2="21" y2="8" />
    <polyline points="7 12 3 16 7 20" />
    <line x1="3" y1="16" x2="21" y2="16" />
  </svg>
);

export const PlusIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

export const ChevronUpIcon = ({ size = 14 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="6 15 12 9 18 15" />
  </svg>
);

export const ChevronDownIcon = ({ size = 14 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

export const AlertIcon = ({ size = 18 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M10.3 3.6L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.6a2 2 0 00-3.4 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

export const FolderOpenIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M3 7V5a2 2 0 012-2h4l2 2h8a2 2 0 012 2v2" />
    <path d="M3 7h16l2 5-2 7H5L3 7z" />
  </svg>
);

export const DownloadIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M12 3v11" />
    <polyline points="7 10 12 15 17 10" />
    <path d="M4 19h16" />
  </svg>
);

export const RepairIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M14.7 6.3a4.5 4.5 0 00-6 5.6L3 17.6V21h3.4l5.7-5.7a4.5 4.5 0 005.6-6L14.5 12l-2.5-2.5 2.7-3.2z" />
  </svg>
);

export const CheckIcon = ({ size = 18 }: IconProps) => (
  <svg {...base(size)}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const ImageIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="M21 16l-5-5L5 20" />
  </svg>
);

export const TextIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M4 6V5a1 1 0 011-1h14a1 1 0 011 1v1" />
    <line x1="12" y1="4" x2="12" y2="20" />
    <line x1="9" y1="20" x2="15" y2="20" />
  </svg>
);

export const BracesIcon = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M8 3H7a2 2 0 00-2 2v5a2 2 0 01-2 2 2 2 0 012 2v5a2 2 0 002 2h1" />
    <path d="M16 21h1a2 2 0 002-2v-5a2 2 0 012-2 2 2 0 01-2-2V5a2 2 0 00-2-2h-1" />
  </svg>
);
