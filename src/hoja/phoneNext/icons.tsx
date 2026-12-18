import type { AppTab } from './navigation';

export function TabIcon({ tab, active }: { tab: AppTab; active: boolean }) {
  const sw = active ? 2.1 : 1.7;
  switch (tab) {
    case 'inicio':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none">
          <path
            d="M4.5 10.75 12 4.5l7.5 6.25V19.5a1 1 0 0 1-1 1h-4.75v-5.5h-3.5v5.5H5.5a1 1 0 0 1-1-1v-8.75Z"
            fill={active ? 'currentColor' : 'none'}
            fillOpacity={active ? 0.14 : 0}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'perfil':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none">
          <circle
            cx="12"
            cy="8"
            r="3.5"
            fill={active ? 'currentColor' : 'none'}
            fillOpacity={active ? 0.16 : 0}
            stroke="currentColor"
            strokeWidth={sw}
          />
          <path
            d="M5 19.5c.8-3.4 3.5-5.25 7-5.25s6.2 1.85 7 5.25"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
          />
        </svg>
      );
    case 'obra':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none">
          <rect
            x="4"
            y="4"
            width="6.75"
            height="6.75"
            rx="1.5"
            fill={active ? 'currentColor' : 'none'}
            fillOpacity={active ? 0.16 : 0}
            stroke="currentColor"
            strokeWidth={sw}
          />
          <rect
            x="13.25"
            y="4"
            width="6.75"
            height="6.75"
            rx="1.5"
            stroke="currentColor"
            strokeWidth={sw}
          />
          <rect
            x="4"
            y="13.25"
            width="6.75"
            height="6.75"
            rx="1.5"
            stroke="currentColor"
            strokeWidth={sw}
          />
          <rect
            x="13.25"
            y="13.25"
            width="6.75"
            height="6.75"
            rx="1.5"
            fill={active ? 'currentColor' : 'none'}
            fillOpacity={active ? 0.16 : 0}
            stroke="currentColor"
            strokeWidth={sw}
          />
        </svg>
      );
    case 'viajes':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none">
          <circle
            cx="12"
            cy="12"
            r="8.25"
            fill={active ? 'currentColor' : 'none'}
            fillOpacity={active ? 0.12 : 0}
            stroke="currentColor"
            strokeWidth={sw}
          />
          <ellipse cx="12" cy="12" rx="3.7" ry="8.25" stroke="currentColor" strokeWidth={sw - 0.15} />
          <path d="M4.2 9.5h15.6M4.2 14.5h15.6" stroke="currentColor" strokeWidth={sw - 0.15} />
        </svg>
      );
    case 'mas':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none">
          <path
            d="M12 4.5 14.1 9.9 19.5 12l-5.4 2.1L12 19.5l-2.1-5.4L4.5 12l5.4-2.1L12 4.5Z"
            fill={active ? 'currentColor' : 'none'}
            fillOpacity={active ? 0.16 : 0}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function ChevronRight({ size = 16 }: { size?: number }) {
  return (
    <svg className="ma-chevron" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" fill="none">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUpRight({ size = 15 }: { size?: number }) {
  return (
    <svg className="ma-ext" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" fill="none">
      <path d="M5 11 11 5M6 5h5v5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none">
      <circle cx="7.2" cy="7.2" r="4.8" stroke="currentColor" strokeWidth="1.6" />
      <path d="m10.8 10.8 3.2 3.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ClearIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none">
      <path d="M4 4l8 8M12 4 4 12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function UvIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none">
      <path
        d="M11.6 10.2A5 5 0 0 1 5.8 4.4a5 5 0 1 0 5.8 5.8Z"
        fill={on ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ExpandIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none">
      <path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CopyIcon({ done }: { done: boolean }) {
  return done ? (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none">
      <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none">
      <rect x="5.5" y="5.5" width="7.5" height="8" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.5 10.5H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h6.5a1 1 0 0 1 1 1v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
