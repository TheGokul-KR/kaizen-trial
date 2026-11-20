export function getInitials(name = "User") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"
  );
}

export function SectionHeader({ icon: Icon, title, description, theme }) {
  return (
    <div className="mb-6 flex items-center gap-3.5">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${theme.iconBox}`}
      >
        <Icon size={21} />
      </div>
      <div className="min-w-0">
        <h2 className="text-lg font-extrabold leading-tight text-slate-900 sm:text-xl">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}