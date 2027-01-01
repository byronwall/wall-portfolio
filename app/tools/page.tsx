import { indexMetadata } from "../og-image";
import Link from "next/link";
import { ListHeader } from "../components/list-page";
import ui from "../components/list-page.module.css";
import styles from "./tools.module.css";

export const metadata = indexMetadata(
  "Tools",
  "Small, focused utilities by Byron Wall for planning, inspecting, and making technical work easier.",
  "/tools",
);

const tools: { title: string; description: string; permanentHref?: string; toolHref: string; image: string }[] = [
  {
    title: "Snow Studies",
    description:
      "Grow a snowflake, tap the ice, and choose how it grows back. Or draw one and find the closest snowflake that can grow. Save it as a picture, a cut file or a film.",
    permanentHref: "/blog/snow-studies",
    toolHref: "/tools/snow-studies",
    image: "/images/tools/snow-studies.jpg",
  },
  {
    title: "Pattern Studies",
    description:
      "Start from 53 printed patterns or cut your own block and watch it fill the sheet. Change the inks, pull the layers apart, and save the repeat as SVG or PNG.",
    permanentHref: "/blog/pattern-studies",
    toolHref: "/tools/pattern-studies",
    image: "/images/posts/pattern-studies/tool.jpg",
  },
  {
    title: "Color Studies",
    description:
      "Drop in a picture and get about 30 studies of its colors: a train map, inked rollers, thrown pots, gradients, a full design system. Save any of them as an image.",
    permanentHref: "/blog/color-studies",
    toolHref: "/tools/color-studies",
    image: "/images/posts/color-studies/tool.jpg",
  },
  {
    title: "Date Table",
    description:
      "Build a clean, editable schedule with dates, notes, and flexible columns. Print the finished table when the plan is ready.",
    permanentHref: "/blog/date-table",
    toolHref: "/tools/date-table.html",
    image: "",
  },
];

function TablePreview() {
  return (
    <div className={styles.tablePreview} aria-hidden="true">
      <div className={styles.previewToolbar}>
        <span className={styles.previewDot} />
        <span className={styles.previewLine} />
        <span className={styles.previewButton}>Print</span>
      </div>
      <div className={styles.previewTable}>
        <div className={styles.previewRow}>
          <span>Date</span>
          <span>Focus</span>
          <span>Notes</span>
        </div>
        <div className={styles.previewRow}>
          <span>Mon 12</span>
          <span className={styles.previewFill} />
          <span className={styles.previewFillShort} />
        </div>
        <div className={styles.previewRow}>
          <span>Tue 13</span>
          <span className={styles.previewFill} />
          <span className={styles.previewFillShort} />
        </div>
        <div className={styles.previewRow}>
          <span>Wed 14</span>
          <span className={styles.previewFill} />
          <span className={styles.previewFillShort} />
        </div>
      </div>
    </div>
  );
}

export default function ToolsPage() {
  return (
    <main className={ui.page}>
      <ListHeader
        title="Tools"
        lede="Small, focused utilities for one practical task, for when a simple surface is better than a larger application."
      />
      <div className={ui.section}>
        <ul className={ui.picks}>
          {tools.map((tool) => (
            <li key={tool.title}>
              <article className={styles.pickCard}>
                <a className={ui.pick} href={tool.toolHref}>
                  <span className={`${ui.pickImage} ${styles.pickPreview}`}>
                    {tool.image ? <img src={tool.image} alt="" loading="lazy" /> : <TablePreview />}
                  </span>
                  <span className={ui.pickCopy}>
                    <span className={ui.pickTitle}>{tool.title}</span>
                    <span className={ui.pickWhy}>{tool.description}</span>
                  </span>
                </a>
                <nav className={styles.pickLinks} aria-label={`${tool.title} links`}>
                  <a href={tool.toolHref} target="_blank" rel="noreferrer">
                    Open tool <span aria-hidden="true">↗</span>
                  </a>
                  {tool.permanentHref && <Link href={tool.permanentHref}>Read the story</Link>}
                </nav>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
