import KaizenLogo from "./KaizenLogo";

// Mark size in px for each BrandBar size (wordmark and tagline scale from it).
const MARK = { sm: 44, md: 60, lg: 84, xl: 108 };

/**
 * Drop-in replacement. Same props as before, plus an optional `tagline`:
 *  tone: "dark" = for dark / teal surfaces (white text); "light" = for white surfaces (teal text)
 *  size: "sm" | "md" | "lg" | "xl"
 *  org:  "below" always shows the tagline under the wordmark
 *  tagline: shown by default; pass tagline={false} to hide it.
 *  className: passed to the wrapper
 */
export default function BrandBar({ tone = "dark", size = "md", tagline, className = "" }) {
  const showTagline = tagline ?? true;
  return (
    <KaizenLogo
      size={MARK[size] || MARK.md}
      withText
      tagline={showTagline}
      tone={tone}
      className={className}
    />
  );
}