export function TrackerLogo({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="24" height="24" rx="5.5" fill="var(--text)" />
      <polyline
        points="5,16 9.5,11.5 13.5,14 18.5,7.5"
        stroke="var(--bg)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18.5" cy="7.5" r="2" fill="var(--bg)" />
      <line
        x1="5"
        y1="18.5"
        x2="19"
        y2="18.5"
        stroke="var(--bg)"
        strokeOpacity="0.45"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
