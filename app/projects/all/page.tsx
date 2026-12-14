import { indexMetadata } from "../../og-image";
import { getProjectItems } from "../items";
import { ProjectsIndex } from "./projects-index";

export const metadata = indexMetadata(
  "All projects",
  "Every project by Byron Wall, with search and filters by technology and status.",
  "/projects/all",
);

export default function AllProjectsPage() {
  return (
    <main>
      <ProjectsIndex projects={getProjectItems()} />
    </main>
  );
}
