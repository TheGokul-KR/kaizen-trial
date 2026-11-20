function Badge({ children, color = "default", className = "", pulse = false }) {
  const base = "inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap relative";

  const colors = {
    default:  "bg-slate-100 text-slate-600 border-slate-200",
    success:  "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning:  "bg-amber-50 text-amber-800 border-amber-200",
    info:     "bg-blue-50 text-blue-700 border-blue-200",
    danger:   "bg-rose-50 text-rose-700 border-rose-200",
    slate:    "bg-slate-100 text-slate-500 border-slate-200",
    emerald:  "bg-emerald-50 text-emerald-700 border-emerald-200",
    violet:   "bg-violet-50 text-violet-700 border-violet-200",
  };

  const pulseColors = {
    warning: "bg-amber-400",
    info:    "bg-blue-400",
    success: "bg-emerald-400",
    danger:  "bg-rose-400",
    default: "bg-slate-400",
    slate:   "bg-slate-400",
  };

  const selectedColor = colors[color] || colors.default;

  return (
    <span className={`${base} ${selectedColor} ${className}`}>
      {pulse && (
        <span className="relative flex h-1.5 w-1.5 mr-0.5">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${pulseColors[color] || "bg-slate-400"}`} />
          <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${pulseColors[color] || "bg-slate-400"}`} />
        </span>
      )}
      {children}
    </span>
  );
}

export default Badge;