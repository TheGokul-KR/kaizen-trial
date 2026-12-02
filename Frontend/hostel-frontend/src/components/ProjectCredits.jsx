import "./ProjectCredits.css";

const team = [
  { name: "Gokul Krishna K.R", initials: "GK" },
  { name: "Nikhil Krishnan B", initials: "NK" },
  { name: "Nidha T.N", initials: "NT" },
  { name: "Muhammed Faris E.M", initials: "MF" },
];

export default function ProjectCredits({ variant = "welcome", heading: Heading = "h2" }) {
  if (variant === "footer") {
    return (
      <footer className="project-credits-footer" aria-label="KAIZEN project credits">
        <div>
          <p className="project-credits-footer-label">IIET</p>
          <p className="project-credits-footer-department">Department of Computer Science &amp; Engineering</p>
        </div>
        <div className="project-credits-footer-team">
          <p className="project-credits-footer-label">Developed by</p>
          <ul className="project-credits-footer-names" aria-label="Developers">
            {team.map(({ name }) => <li key={name}>{name}</li>)}
          </ul>
        </div>
      </footer>
    );
  }

  const compact = variant === "compact";

  return (
    <section aria-label="KAIZEN project credits" className="project-credits" data-variant={variant}>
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
