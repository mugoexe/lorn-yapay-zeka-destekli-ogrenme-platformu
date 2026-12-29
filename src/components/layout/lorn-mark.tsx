// Render the brand in the page so a previously installed PWA cannot replace it
// with the old cached blue icon. Geometry matches public/icons/lorn-icon.svg.
export function LornMark({ size, label }: { size: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="shrink-0"
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
      data-lorn-mark=""
    >
      <rect width="64" height="64" rx="16" fill="#1B242C" />
      <path
        d="M19 15V49H51"
        fill="none"
        stroke="#64D8C5"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="37" y="33" width="16" height="5" rx="2.5" fill="#64D8C5" />
    </svg>
  );
}
