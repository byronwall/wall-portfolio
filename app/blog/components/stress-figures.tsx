import type { ReactNode } from "react";
import styles from "./stress-figures.module.css";

// Counts and times come from planning TASK-0241/facts.md. KillTest is a sketch, not measured data.

function Figure({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <figure className={styles.figure}>
      <figcaption>{title}</figcaption>
      {children}
      {note && <p className={styles.note}>{note}</p>}
    </figure>
  );
}

// «…» is text that was added, ‹…› is text that was removed.
const DAMAGE = [
  ["Cut a piece out", "def total(c‹art):\n  tax = 0›.07\n  return sum(cart)"],
  ["Add a bad character", 'def total(cart):\n  tax = 0«"».07\n  return sum(cart)'],
  ["Stop in the middle", "def total(cart):\n  tax = 0.07\n  return su‹m(cart)›"],
  ["Repeat another part", "def total(cart):\n  tax = «def to»0.07\n  return sum(cart)"],
  ["Add comments", "def total(cart):\n  tax = 0.07\n«# x = foo(1)\n# the café opens»\n  return sum(cart)"],
  ["Lose one bracket", "def total(cart):\n  tax = 0.07\n  return sum(cart‹)›"],
];

export function SixWaysToBreak() {
  return (
    <Figure
      title="One small function, broken six ways"
      note={<><ins>Highlighted</ins> text was added. <del>Crossed out</del> text is gone.</>}
    >
      <div className={styles.damage}>
        {DAMAGE.map(([name, code]) => (
          <div key={name}>
            <h4>{name}</h4>
            <pre>
              {code.split(/(«[^»]*»|‹[^›]*›)/).map((part, i) =>
                part[0] === "«" ? <ins key={i}>{part.slice(1, -1)}</ins>
                : part[0] === "‹" ? <del key={i}>{part.slice(1, -1)}</del>
                : part,
              )}
            </pre>
          </div>
        ))}
      </div>
    </Figure>
  );
}

const FIELDS = [
  { name: "ordinary files, early version", files: 1214, bad: 1081, result: "1,081 wrong" },
  { name: "library files", files: 7834, bad: 0, result: "no differences" },
  { name: "files broken on purpose", files: 7000, bad: 0, result: "no differences" },
  { name: "weird files from the top", files: 10, bad: 2, result: "2 problems" },
];

/** One path that covers the first `n` cells of a grid, row by row. */
const cells = (n: number, cols: number) => {
  const full = Math.floor(n / cols);
  return `M0 0H${cols}V${full}H${n % cols}V${full + 1}H0Z`;
};

function Dots({ files, bad, cols, className }: { files: number; bad: number; cols: number; className: string }) {
  const rows = Math.ceil(files / cols);
  const id = `dots-${files}-${cols}`;
  return (
    <svg className={className} viewBox={`0 0 ${cols} ${rows}`} aria-hidden="true">
      <pattern id={id} width="1" height="1" patternUnits="userSpaceOnUse"><rect width=".7" height=".7" fill="#fff" /></pattern>
      <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x="0" y="0" width={cols} height={rows}>
        <rect width={cols} height={rows} fill={`url(#${id})`} />
      </mask>
      <g mask={`url(#${id}-m)`}>
        <path className={styles.same} d={cells(files, cols)} />
        {bad > 0 && <path className={styles.bad} d={cells(bad, cols)} />}
      </g>
    </svg>
  );
}

export function FileField() {
  return (
    <Figure title="Every square is one file. Red ones turned up a problem.">
      {FIELDS.map((f) => (
        <div className={styles.field} key={f.name}>
          <p><b>{f.files.toLocaleString("en-US")}</b> {f.name}<span data-bad={f.bad > 0 || undefined}>{f.result}</span></p>
          <Dots {...f} cols={180} className={styles.wide} />
          <Dots {...f} cols={104} className={styles.narrow} />
        </div>
      ))}
    </Figure>
  );
}

const KILLS = [
  { name: "What the test did", at: 43, hit: -1, result: "Nothing was being read, so no file fails." },
  { name: "What it needed to do", at: 63, hit: 2, result: "That file fails and the rest carry on." },
];
const READS = [[0, 17], [19, 20], [47, 30], [80, 20]]; // left and width, in percent

export function KillTest() {
  return (
    <Figure title="One worker, killed at two different moments" note="This is a sketch of the idea, not a recording.">
      {KILLS.map((k) => (
        <div className={styles.kill} key={k.name}>
          <h4>{k.name}</h4>
          <div className={styles.track} aria-hidden="true">
            {READS.map(([left, width], i) => (
              <i key={left} style={{ left: `${left}%`, width: `${width}%` }} data-hit={i === k.hit || undefined} data-after={left > k.at || undefined}>
                {left < k.at && "reading"}
              </i>
            ))}
            <b style={{ left: `${k.at}%` }}><span>kill -9</span></b>
          </div>
          <p>{k.result}</p>
        </div>
      ))}
    </Figure>
  );
}

const RUNS = [
  { name: "Blood works", seconds: 0.5, time: "about 0.5 s expected" },
  { name: "Blood crashes, old scan runs", seconds: 3.4, time: "3.4 s", bad: true },
];

export function HiddenCrash() {
  return (
    <Figure title="The output is right both times. Only the clock is different.">
      <div className={styles.runs}>
        {RUNS.map((r) => (
          <div key={r.name}>
            <h4>{r.name}</h4>
            <span className={styles.right}>✓ Output matches</span>
            <div className={styles.bar}>
              <i style={{ width: `${(r.seconds / 3.4) * 100}%` }} data-bad={r.bad} />
              <b>{r.time}</b>
            </div>
          </div>
        ))}
      </div>
    </Figure>
  );
}
