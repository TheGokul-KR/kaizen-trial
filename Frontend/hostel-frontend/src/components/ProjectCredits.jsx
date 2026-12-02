import "./ProjectCredits.css";

const team = [
  { name: "Gokul Krishna K.R", initials: "GK" },
  { name: "Nikhil Krishnan B", initials: "NK" },
  { name: "Nidha T.N", initials: "NT" },
  { name: "Muhammed Faris E.M", initials: "MF" },
];

export default function ProjectCredits({ variant = "full", heading: Heading = "h2", className = "" }) {
  const compact = variant === "compact";

  return (
    <section aria-label="KAIZEN project credits" className={`project-credits ${className}`} data-variant={variant}>
      <div className="project-credits-layout">
        <div className="project-credits-heading">
          <span className="project-credits-institute">IIET</span>
          <Heading className="project-credits-title">KAIZEN Development Team</Heading>
          <p className="project-credits-department">Department of Computer Science &amp; Engineering</p>
          {variant === "about" && (
            <p className="project-credits-department">Indira Gandhi Institute of Engineering and Technology</p>
          )}
          {compact && <p className="project-credits-department">2023–2027</p>}
        </div>
        <ul className="project-credits-team" aria-label="Developers">
          {team.map(({ name, initials }) => (
            <li key={name}>
              {!compact && <span className="project-credits-initials" aria-hidden="true">{initials}</span>}
              <span>{name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
