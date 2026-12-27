import type { ReactNode } from "react";

/** The words in rendered content, so a heading with inline code gives the same text as its source. */
export function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return node && typeof node === "object" && "props" in node ? textOf((node.props as { children?: ReactNode }).children) : "";
}

export function headingId(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/&/g, "-and-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-");
}

/** The `##` headings in MDX source, with the ids that the rendered headings get. */
export function getHeadings(content: string) {
  return Array.from(content.matchAll(/^##\s+(.+)$/gm)).map((match) => {
    const title = match[1].replace(/[`*]/g, "");
    return { title, id: headingId(title) };
  });
}
