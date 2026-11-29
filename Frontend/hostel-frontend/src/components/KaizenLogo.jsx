import { useId } from "react";

export const TAGLINE = "Small fixes. Better campus.";

export function KaizenMarkSvg({ size = 40, variant = "badge", className = "", title = "KAIZEN", decorative = false }) {
  const gradient = useId();
  const tile = variant !== "plain";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : title}
      aria-hidden={decorative || undefined}
      focusable="false"
    >
      {tile && <>
        <defs>
          <linearGradient id={gradient} x1="64" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#287153" />
            <stop offset=".78" stopColor="#092f25" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${gradient})`} />
      </>}
      <g className="kaizen-logo-pieces">
        <path className="kaizen-piece-arch" d="M47 24V46Q47 51 42 51H22Q17 51 17 46V29C17 20 23 14 32 14C37 14 41 16 44 19"
          stroke="#9bd9ac" strokeWidth="3.3" strokeLinecap="round" />
        <path className="kaizen-piece-stem" d="M26 25V43" stroke="#d9f876" strokeWidth="5.2" strokeLinecap="round" />
        <path className="kaizen-piece-lower" d="M28 34L40 43" stroke="#d9f876" strokeWidth="5.2" strokeLinecap="round" />
        <path className="kaizen-piece-wrench" d="M25 34L35 25L35 21L39 17L41 19L38 23L41 25L45 22L47 24L43 28L39 29L29 38Z"
          fill="#d9f876" stroke="#d9f876" strokeWidth="1.1" strokeLinejoin="round" />
        <circle className="kaizen-piece-stud" cx="49" cy="15" r="2.8" fill="#ffe1a3" />
      </g>
    </svg>
  );
}

export default function KaizenLogo({
  size = 40, withText = false, tagline = false, variant = "badge", tone = "dark", className = "",
}) {
  if (!withText) return <KaizenMarkSvg size={size} variant={variant} className={`shrink-0 ${className}`} />;

  return (
    <span className={`inline-flex min-w-0 items-center gap-3 ${className}`}>
      <KaizenMarkSvg size={size} variant={variant} className="shrink-0" decorative />
      <span className="flex min-w-0 flex-col gap-1 leading-tight">
        <span
          className={`font-extrabold tracking-[0.12em] ${tone === "light" ? "text-[#153c2e]" : "text-[#fafbf5]"}`}
          style={{ fontSize: Math.round(size * .53) }}
        >
          KAIZEN
        </span>
        {tagline && (
          <span className={`text-xs font-semibold sm:text-sm ${tone === "light" ? "text-[#486357]" : "text-[#cde4d4]"}`}>
            {typeof tagline === "string" ? tagline : TAGLINE}
          </span>
        )}
      </span>
    </span>
  );
}
