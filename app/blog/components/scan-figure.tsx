import type { ReactNode } from "react";
import styles from "./scan-figure.module.css";

const dir = "/images/posts/asked-for-blood-got-faster-python";

// Charts from planning TASK-0236, drawn at 720 px and 350 px by TASK-0237/figures/draw.py.
export function ScanFigure({ name, alt, children }: { name: string; alt: string; children: ReactNode }) {
  return (
    <figure className={styles.figure}>
      <picture>
        <source media="(max-width: 560px)" srcSet={`${dir}/${name}-phone.svg`} />
        <img src={`${dir}/${name}.svg`} alt={alt} />
      </picture>
      <figcaption>{children}</figcaption>
    </figure>
  );
}
