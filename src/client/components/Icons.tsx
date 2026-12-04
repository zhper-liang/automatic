import type { ReactNode } from 'react';

interface IconProps {
  size?: number;
}

function Svg({ size = 14, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {children}
    </svg>
  );
}

export function CompassIcon({ size = 15 }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9.5" />
      <polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2" />
    </Svg>
  );
}

export function KanbanIcon({ size = 15 }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
      <line x1="6" y1="8" x2="6" y2="14" />
      <line x1="12" y1="8" x2="12" y2="11" />
      <line x1="18" y1="8" x2="18" y2="16" />
    </Svg>
  );
}

export function SparklesIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
    </Svg>
  );
}

export function PlusIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

export function SendIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M22 2L11 13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </Svg>
  );
}

export function SearchIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="11" cy="11" r="7.5" />
      <path d="M21 21l-4.35-4.35" />
    </Svg>
  );
}

export function RefreshIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <polyline points="21 3 21 9 15 9" />
    </Svg>
  );
}

export function ClockIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9.5" />
      <polyline points="12 7 12 12 15.5 14" />
    </Svg>
  );
}

export function RepeatIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <polyline points="17 1 21 5 17 9" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <polyline points="7 23 3 19 7 15" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </Svg>
  );
}

export function CheckIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <polyline points="20 6 9 17 4 12" />
    </Svg>
  );
}

export function PlayIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <polygon points="6 4 20 12 6 20 6 4" />
    </Svg>
  );
}

export function FolderIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
    </Svg>
  );
}

export function SlidersIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <circle cx="9" cy="6" r="2" fill="currentColor" />
      <circle cx="15" cy="12" r="2" fill="currentColor" />
      <circle cx="11" cy="18" r="2" fill="currentColor" />
    </Svg>
  );
}

export function XIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </Svg>
  );
}

export function ExternalLinkIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </Svg>
  );
}

export function TrashIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </Svg>
  );
}

export function MessageIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </Svg>
  );
}

export function CpuIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3" />
    </Svg>
  );
}

export function LayersIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 12 12 17 22 12" />
      <polyline points="2 17 12 22 22 17" />
    </Svg>
  );
}

export function AlertIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9.5" />
      <line x1="12" y1="8" x2="12" y2="13" />
      <line x1="12" y1="16.5" x2="12.01" y2="16.5" />
    </Svg>
  );
}

export function ChevronDownIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <polyline points="6 9 12 15 18 9" />
    </Svg>
  );
}

export function PauseIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </Svg>
  );
}

export function CalendarIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </Svg>
  );
}

export function GlobeIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M2.5 12h19" />
      <path d="M12 2.5a15 15 0 0 1 0 19 15 15 0 0 1 0-19" />
    </Svg>
  );
}

export function ArrowRightIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </Svg>
  );
}
