function Card({ children, className = "", onClick, clickable, priority }) {
  const base = "bg-white rounded-3xl border border-slate-100 transition-all duration-300";
  const interactive = clickable
    ? "cursor-pointer hover:shadow-xl hover:shadow-slate-200/60 hover:-translate-y-0.5 active:scale-[0.99]"
    : "shadow-sm";

  const priorityBorder = {
    High:   "border-l-4 border-l-rose-400",
    Medium: "border-l-4 border-l-amber-400",
    Low:    "border-l-4 border-l-emerald-400",
  };

  const priorityClass = priority ? priorityBorder[priority] || "" : "";

  return (
    <div
      className={`${base} ${interactive} ${priorityClass} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

export default Card;