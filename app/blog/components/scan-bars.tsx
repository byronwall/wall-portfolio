import styles from "./scan-bars.module.css";

// Medians from planning TASK-0234: evidence/bench.jsonl (onePiece, 14 runs)
// and contest/final.jsonl (memory, 12 runs).
const charts = {
  onePiece: {
    caption: "Replacing only the TypeScript analyzer, median of 14 runs",
    max: 8.5,
    unit: "s",
    digits: 2,
    groups: [
      { name: "The analyzer alone on srcly, CPU time", before: 8.5, python: 3.04, blood: 1.79 },
      { name: "The whole srcly scan", before: 5.68, python: 4.07, blood: 3.99 },
      { name: "The whole explorEDA scan", before: 6.26, python: 5.13, blood: 4.93 },
    ],
  },
  memory: {
    caption: "Peak memory for one full scan, all processes together",
    max: 1743,
    unit: "MB",
    digits: 0,
    groups: [
      { name: "srcly", before: 929, python: 529, blood: 226 },
      { name: "explorEDA", before: 1743, python: 642, blood: 379 },
    ],
  },
};

const rows = [
  { key: "before", label: "Before" },
  { key: "python", label: "Python" },
  { key: "blood", label: "Blood" },
] as const;

export function ScanBars({ id }: { id: keyof typeof charts }) {
  const chart = charts[id];

  return (
    <figure className={styles.figure}>
      <figcaption className={styles.caption}>{chart.caption}</figcaption>
      {chart.groups.map((group) => (
        <div className={styles.group} key={group.name}>
          <h4>{group.name}</h4>
          {rows.map(({ key, label }) => (
            <div className={styles.row} key={key}>
              <span>{label}</span>
              <div
                className={styles.bar}
                style={{ width: `${(group[key] / chart.max) * 100}%`, background: `var(--${key})` }}
              />
              <span className={styles.value}>
                {group[key].toLocaleString("en-US", { minimumFractionDigits: chart.digits })} {chart.unit}
              </span>
            </div>
          ))}
        </div>
      ))}
    </figure>
  );
}
