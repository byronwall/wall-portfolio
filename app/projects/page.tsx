import Link from "next/link";
import { ListHeader } from "../components/list-page";
import ui from "../components/list-page.module.css";
import { indexMetadata } from "../og-image";
import type { ProjectItem } from "./all/projects-index";
import styles from "./index.module.css";
import { getProjectItems } from "./items";

export const metadata = indexMetadata(
  "Projects",
  "Selected software, data visualization, developer tooling, and engineering projects by Byron Wall.",
  "/projects",
);

function FeaturedCard({ project }: { project: ProjectItem }) {
  return (
    <article className={styles.card}>
      <div className={styles.cardImage}>{project.image && <img src={project.image} alt="" />}</div>
      <h3 className={styles.cardTitle}>
        <Link href={`/projects/${project.slug}`}>
          {project.logo && <img className={styles.titleLogo} src={project.logo} alt="" />}
          {project.title}
        </Link>
      </h3>
      {project.description && <p className={styles.cardSummary}>{project.description}</p>}
      {project.links.length > 0 && (
        <p className={styles.meta}>
          {project.links.map(([label, url]) => (
            <a key={label} href={url} target="_blank" rel="noreferrer">
              {label} <span aria-hidden="true">↗</span>
            </a>
          ))}
        </p>
      )}
    </article>
  );
}

export default function ProjectsPage() {
  const projects = getProjectItems();
  const featured = projects.filter((project) => project.featured);
  const others = projects.filter((project) => !project.featured);

  return (
    <main>
      <div className={ui.page}>
        <ListHeader
          title="Projects"
          lede="Products, experiments, and developer tools built to make complex work easier to understand."
        />

        <section className={ui.section} aria-labelledby="featured-heading">
          <h2 className={ui.sectionLabel} id="featured-heading">Featured</h2>
          <div className={styles.cards}>
            {featured.map((project) => (
              <FeaturedCard key={project.slug} project={project} />
            ))}
            <Link className={styles.allCard} href="/projects/all">
              <strong>All {projects.length} projects →</strong>
              <span>Search, filter by technology, and sort.</span>
            </Link>
          </div>
        </section>

        <section className={ui.section} aria-labelledby="other-heading">
          <h2 className={ui.sectionLabel} id="other-heading">
            Other projects <span className={styles.otherCount}>{others.length}</span>
          </h2>
          <ul className={styles.compact}>
            {others.map((project) => (
              <li key={project.slug}>
                <Link href={`/projects/${project.slug}`}>
                  <strong>{project.title}</strong>
                  {project.archived && <em>archived</em>}
                  {project.description && <span>{project.description}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
