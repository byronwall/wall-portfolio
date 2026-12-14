import { CustomMDX } from "app/components/mdx";
import { SKILLS_REPO, type SkillSource } from "../data";
import { CopyTextButton } from "./copy-text-button";
import styles from "./skill.module.css";

type Node = { type: string; value?: string; children?: Node[] };

/** A SKILL.md writes placeholders such as <repo> in prose. Show them; don't parse them as HTML. */
function htmlAsText() {
  const walk = (node: Node) => {
    node.children = node.children?.map((child) => {
      if (child.type !== "html") return walk(child);
      const value = child.value?.startsWith("<!--") ? "" : (child.value ?? "");
      const text = { type: "text", value };
      return ["root", "blockquote", "listItem"].includes(node.type) ? { type: "paragraph", children: [text] } : text;
    });
    return node;
  };
  return (tree: Node) => void walk(tree);
}

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return node && typeof node === "object" && "props" in node ? textOf((node.props as { children?: React.ReactNode }).children) : "";
}

/** Ids for the skill's own "#section" links, prefixed so they can't collide with the page's. */
const headingId = (value: string) => `skill-${value.toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().replace(/ /g, "-")}`;

/** The skill's headings sit under the page's "Read the skill" heading, so each drops two levels. */
function heading(Tag: "h3" | "h4" | "h5") {
  return function SkillHeading({ children }: { children?: React.ReactNode }) {
    return <Tag id={headingId(textOf(children))}>{children}</Tag>;
  };
}

/** Backticks in a front matter value, as inline code. */
function inline(value: string) {
  return value.split("`").map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part));
}

export function SkillDoc({ source }: { source: SkillSource }) {
  const base = `${SKILLS_REPO}/${source.folder}`;
  // Frontmatter descriptions end with their triggers: "… Use for `/10x`, …".
  const at = source.description.search(/(?<=\. )Use (for|to|before|when)\b/);
  const what = at < 0 ? source.description : source.description.slice(0, at).trim();
  const when = at < 0 ? "" : source.description.slice(at);

  function SkillLink({ href = "", children }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
    if (href.startsWith("#")) return <a href={`#${headingId(href.slice(1).replace(/-/g, " "))}`}>{children}</a>;
    const full = /^[a-z]+:/i.test(href) ? href : `${base}/${href}`;
    return <a href={full} target="_blank" rel="noreferrer">{children}</a>;
  }

  return (
    <div className={styles.doc}>
      <dl className={styles.frontMatter}>
        <dt>Name</dt>
        <dd>
          <code>{source.name}</code>
        </dd>
        <dt>What it does</dt>
        <dd>{inline(what)}</dd>
        {when && (
          <>
            <dt>When to use</dt>
            <dd>{inline(when)}</dd>
          </>
        )}
      </dl>
      <div className={styles.docBody}>
        <CustomMDX
          source={source.text}
          options={{ parseFrontmatter: true, mdxOptions: { format: "md", remarkPlugins: [htmlAsText] } }}
          components={{ h1: heading("h3"), h2: heading("h4"), h3: heading("h5"), h4: heading("h5"), a: SkillLink }}
        />
      </div>
      <p className={styles.docFoot}>
        <CopyTextButton text={source.text} label="Copy SKILL.md" />
        <a href={`/skills/${source.folder}/SKILL.md`} download={`${source.name}-SKILL.md`}>Download SKILL.md</a>
        {source.otherFiles > 0 && (
          <a href={base} target="_blank" rel="noreferrer">
            {source.otherFiles} more {source.otherFiles === 1 ? "file" : "files"} on GitHub ↗
          </a>
        )}
      </p>
    </div>
  );
}
