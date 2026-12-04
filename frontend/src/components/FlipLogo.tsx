type FlipLogoProps = {
  size?: number
}

// Magnifying glass with two opposing flip arrows inside the lens. Drawn on a
// 24px grid with currentColor so it inherits the surrounding text colour.
export function FlipLogo({ size = 24 }: FlipLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10" cy="10" r="8" />
      <path d="m16 16 6 6" />
      <path d="M6.5 7.5h7M11.75 5.75 13.5 7.5l-1.75 1.75" strokeWidth={1.75} />
      <path
        d="M13.5 12.5h-7M8.25 10.75 6.5 12.5l1.75 1.75"
        strokeWidth={1.75}
      />
    </svg>
  )
}
