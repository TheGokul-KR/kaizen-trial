function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}) {
  // Added active:scale-[0.97] for tactile click feel, and gap for icons
  const base =
    "inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.97] disabled:opacity-60 disabled:pointer-events-none whitespace-nowrap";

  // Optimized for mobile-first with slight padding increases on larger screens (sm:)
  const sizes = {
    sm: "px-3 py-1.5 text-xs sm:text-sm gap-1.5",
    md: "px-4 py-2 sm:px-5 sm:py-2.5 text-sm gap-2",
    lg: "px-5 py-2.5 sm:px-6 sm:py-3 text-base gap-2.5",
  };

  // Upgraded shadows to include colored glows on hover, replaced standard focus with focus-visible
  const variants = {
    primary:
      "bg-indigo-600 text-white shadow-sm border border-transparent hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-500/30 focus-visible:ring-indigo-600",

    secondary:
      "bg-white text-slate-700 border border-slate-200 shadow-sm hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 hover:shadow focus-visible:ring-slate-500",

    danger:
      "bg-rose-600 text-white shadow-sm border border-transparent hover:bg-rose-700 hover:shadow-md hover:shadow-rose-500/30 focus-visible:ring-rose-600",

    ghost:
      "bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-500",
  };

  return (
    <button
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;