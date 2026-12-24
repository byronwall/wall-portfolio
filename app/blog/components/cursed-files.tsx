"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import styles from "./cursed-files.module.css";

// Every result comes from a real run of srcly's scan: b90ed174 before, 0a2aaacd now (planning TASK-0241, evidence/figure-files.txt and merged-main.txt).
type Result = { mark: "ok" | "file" | "scan"; text: string };
// In `source`, «…» marks the part that causes the trouble.
type Specimen = { name: string; label: string; source: string; why: string; before: Result; now: Result };

const ok = (text: string): Result => ({ mark: "ok", text });
const file = (text: string): Result => ({ mark: "file", text });
const scan = (text: string): Result => ({ mark: "scan", text });

const FILES: Specimen[] = [
  {
    name: "deep.ts",
    label: "3,000 parentheses",
    source: "const x = «((((((((((((((((((((((((((((((((((((((((»\n  … 2,960 more …\n1\n  … and 3,000 to close them …\n«))))))))))))))))))))))))))))))))))))))))»;",
    why: "It's a legal way to write 1. A function that calls itself for each level runs out of room.",
    before: file("This file failed. The rest of the scan was fine."),
    now: ok("Reads it."),
  },
  {
    name: "nested.ts",
    label: "254 nested functions",
    source: "«function f(){function f(){function f(){»\n  … 248 more …\n«function f(){function f(){function f(){»\n}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}}",
    why: "It parses fine. The answer was as deep as the file, and the JSON library stops at 255 levels.",
    before: scan("The whole scan stopped. Nothing was written."),
    now: ok("Counts all 254 and lists the first 200 levels."),
  },
  {
    name: "half-emoji.ts",
    label: "Half an emoji",
    // Next's minifier turns the text \\ud800 into a real half emoji, so the backslash goes in at run time.
    source: 'export const s = "«%ud800»";\nfunction g() { if (a) { return 1 } }'.replace("%", "\\"),
    why: "JavaScript stores an emoji as two halves and lets you write only one. You can't save half of one as UTF-8.",
    before: ok("Reads it."),
    now: ok("Reads it."),
  },
  {
    name: 'q"uote/a\\b.py',
    label: "A quote in the path",
    source: 'folder   q«"»uote\nfile     a«\\»b.py\n\nx = 1',
    why: "The code is boring. The path has to get through git's file list and into JSON without coming apart.",
    before: ok("Reads it, with the path intact."),
    now: ok("Reads it, with the path intact."),
  },
  {
    name: "lines.py",
    label: "Fake line breaks",
    source: "a = 1«[form feed]»\nb = '«[U+2028]»'\ndef f():\n    return a",
    why: "Your editor says 4 lines. Python's splitlines() says 6, and then every line number after it is off.",
    before: ok("Counts 4 lines."),
    now: ok("Counts 4 lines."),
  },
  {
    name: "old-mac.py",
    label: "Old Mac line ends",
    source: "a = 1«[CR]»def f():«[CR]»    return a«[CR]»",
    why: "There isn't a single newline character in it. Split on \\n and you get one long line.",
    before: ok("Counts 3 lines and finds f."),
    now: ok("Counts 3 lines and finds f."),
  },
  {
    name: "bom.ts",
    label: "An invisible first letter",
    source: "«[EF BB BF]»export const a = 1;",
    why: "Some Windows programs put three extra bytes at the front of a file. You won't see them in an editor.",
    before: ok("Reads it."),
    now: ok("Reads it."),
  },
  {
    name: "broken.ts",
    label: "Not even code",
    source: "export function «( { if while } => <»\n class {",
    why: "People scan a repo with half-typed files in it. You want an answer for the parts that do make sense.",
    before: ok("Gives an answer. No functions found."),
    now: ok("Gives an answer. No functions found."),
  },
  {
    name: "link.ts",
    label: "A link to nowhere",
    source: "link.ts → «nowhere»",
    why: "The name is in the folder and there's no file behind it.",
    before: file("Left out of a git repo. A failed file in a plain folder."),
    now: file("The same."),
  },
  {
    name: "locked.ts",
    label: "No permission",
    source: "«----------»  locked.ts\n\nconst a = 1",
    why: "The file is there and you aren't allowed to open it.",
    before: file("This file fails. The rest of the scan is fine."),
    now: file("The same."),
  },
];

const MARKS = { ok: "✓", file: "!", scan: "✕" };
const NAMES = { ok: "Fine", file: "One file fails", scan: "Whole scan fails" };

function Source({ text }: { text: string }) {
  return (
    <pre className={styles.source}>
      {text.split(/[«»]/).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}
    </pre>
  );
}

function Outcome({ who, result }: { who: string; result: Result }) {
  return (
    <>
      <dt>{who}</dt>
      <dd>
        <span className={styles.mark} data-mark={result.mark} role="img" aria-label={NAMES[result.mark]}>
          {MARKS[result.mark]}
        </span>
        {result.text}
      </dd>
    </>
  );
}

export function CursedFiles() {
  const [picked, setPicked] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (picked + step + FILES.length) % FILES.length;
    setPicked(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className={styles.shell}>
      <div className={styles.list} role="tablist" aria-label="Strange files" onKeyDown={onKeyDown}>
        {FILES.map((f, i) => (
          <button
            key={f.name}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`cursed-tab-${i}`}
            aria-controls={`cursed-panel-${i}`}
            aria-selected={i === picked}
            tabIndex={i === picked ? 0 : -1}
            className={styles.tab}
            onClick={() => setPicked(i)}
          >
            {f.label}
          </button>
        ))}
      </div>
      {/* All panels share one grid cell, so the box is always as tall as the tallest and nothing moves. */}
      <div className={styles.panels}>
        {FILES.map((f, i) => (
          <div
            key={f.name}
            role="tabpanel"
            id={`cursed-panel-${i}`}
            aria-labelledby={`cursed-tab-${i}`}
            className={styles.panel}
            data-on={i === picked || undefined}
          >
            <div className={styles.name}>{f.name}</div>
            <Source text={f.source} />
            <p>{f.why}</p>
            <dl>
              <Outcome who="Before" result={f.before} />
              <Outcome who="Now" result={f.now} />
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
