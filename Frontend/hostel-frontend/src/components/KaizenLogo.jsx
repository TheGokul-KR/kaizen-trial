import { useId } from "react";

export const TAGLINE = "Small fixes. Lasting change.";

const HEX = "M32 4L56.2 18V46L32 60L7.8 46V18Z";
const HEX_INNER = "M32 9.5L51.4 20.7V43.3L32 54.5L12.6 43.3V20.7Z";
const K_STROKES = ["M23 19V45", "M25 33L46 16", "M30 32L44 47"];

/**
 * The hex-nut mark. Option A: a K inside a bolt-head hexagon with a yellow
 * point breaking out of the top-right corner.
 * variant "badge" = full hexagon (default), "plain" = K and dot only.
 * tone "dark"  = the mark sits on a dark / teal surface (white K)
 * tone "light" = the mark sits on a light / white surface (teal K)
 * (only affects the plain variant, whose K must contrast with its surface).
 */
export function KaizenMarkSvg({
  size = 40,
  variant = "badge",
  tone = "dark",
  className = "",
  title = "Kaizen",
  decorative = false,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const hexId = `kzh${uid}`;
  const kId = `kzk${uid}`;
  const plain = variant === "plain";
  const kStroke = plain && tone === "light" ? `url(#${kId})` : "#fff";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : title}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <defs>
        <linearGradient id={hexId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2BD9DE" />
          <stop offset="1" stopColor="#0B7F8C" />
        </linearGradient>
        {/* userSpaceOnUse so the straight K stem (zero-width bbox) still gets a gradient */}
        <linearGradient id={kId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="64" y2="64">
          <stop offset="0" stopColor="#17A9B8" />
          <stop offset="1" stopColor="#0B7F8C" />
        </linearGradient>
      </defs>

      {!plain && (
        <>
          <path
            d={HEX}
            fill={`url(#${hexId})`}
            stroke={`url(#${hexId})`}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d={HEX_INNER}
            fill="none"
            stroke="#fff"
            strokeOpacity=".3"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </>
      )}

      {K_STROKES.map((d) => (
        <path key={d} d={d} stroke={kStroke} strokeWidth="6" strokeLinecap="round" />
      ))}

      <circle cx="50" cy="12" r="5.5" fill="#ffd166" />
    </svg>
  );
}

/**
 * Logo lockup.
 * size    = mark height in px (wordmark and tagline scale from it)
 * tagline = true (default text) or a custom string, shown under the wordmark;
 *           "Lasting change." is highlighted
 * tone    = "dark"  -> the surface is dark / teal: white text, yellow highlight
 *           "light" -> the surface is white / light: teal text, teal highlight
 */
export default function KaizenLogo({
  size = 40,
  withText = false,
  tagline = false,
  variant = "badge",
  tone = "dark",
  className = "",
}) {
  const lightText = tone !== "light"; // true = white text (dark / teal surface)
  const tagText = typeof tagline === "string" ? tagline : TAGLINE;
  const wordSize = Math.round(size * 0.72);
  const tagSize = Math.max(13, Math.round(size * 0.34));
  const FONT = '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

  // Highlight the second half of the default tagline.
  const split = tagText.indexOf("Lasting");
  const tagFirst = split > 0 ? tagText.slice(0, split).trimEnd() : tagText;
  const tagSecond = split > 0 ? tagText.slice(split) : "";

  if (!withText) {
    return (
      <KaizenMarkSvg size={size} variant={variant} tone={tone} className={`shrink-0 ${className}`} />
    );
  }

  return (
    <span
      className={`inline-flex items-center ${className}`}
      style={{ gap: Math.max(10, Math.round(size * 0.3)) }}
    >
      <span
        className="shrink-0"
        style={{
          display: "inline-flex",
          filter: lightText
            ? "drop-shadow(0 6px 16px rgba(4,34,42,.35)) drop-shadow(0 0 10px rgba(43,217,222,.35))"
            : "drop-shadow(0 6px 12px rgba(11,127,140,.3))",
        }}
      >
        <KaizenMarkSvg size={size} variant={variant} tone={tone} decorative />
      </span>
      <span className="flex flex-col justify-center leading-none">
        <span
          style={{
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: wordSize,
            letterSpacing: "0.3em",
            marginRight: "-0.3em", // cancel trailing tracking so the block hugs the letters
            lineHeight: 1,
            color: lightText ? "#fff" : "#0B7F8C",
            textShadow: lightText ? "0 2px 14px rgba(4,34,42,.35)" : "none",
          }}
        >
          KAIZEN
        </span>
        {size >= 40 && (
          <span
            aria-hidden="true"
            style={{
              display: "block",
              height: 3,
              width: "62%",
              marginTop: Math.max(6, Math.round(size * 0.12)),
              borderRadius: 3,
              background: "linear-gradient(90deg, #ffd166, rgba(255,209,102,0))",
            }}
          />
        )}
        {tagline && (
          <span
            style={{
              marginTop: Math.max(5, Math.round(size * 0.14)),
              fontFamily: FONT,
              fontWeight: 600,
              fontSize: tagSize,
              letterSpacing: "0.02em",
              lineHeight: 1.2,
              whiteSpace: "nowrap",
              color: lightText ? "#fff" : "#5B6B76",
            }}
          >
            {tagFirst}
            {tagSecond && (
              <>
                {" "}
                <span style={{ color: lightText ? "#ffd166" : "#0E8F9A", fontWeight: 700 }}>
                  {tagSecond}
                </span>
              </>
            )}
          </span>
        )}
      </span>
    </span>
  );
}
