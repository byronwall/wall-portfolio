import Link from 'next/link'
import Image from 'next/image'
import { MDXRemote } from 'next-mdx-remote/rsc'
import { highlight } from 'sugar-high'
import React from 'react'
import remarkGfm from 'remark-gfm'
import { CodeBlock } from 'app/components/code-block'
import { highlightDiff, highlightDraft, highlightEda } from 'app/components/dsl-highlight'
import { SolidResourceExplorer } from 'app/blog/components/solid-resource-explorer'
import {
  CanvasScatterAnimationExplorer,
  CanvasHoverLayerExplorer,
  CanvasInteractivityExplorer,
  CanvasPanMathExplorer,
  CanvasScatterPlotExplorer,
  CanvasSceneModelExplorer,
  CanvasWholeSystemPreview,
} from 'app/blog/components/canvas-interactivity-explorer'
import { GraphLayoutExplorer } from 'app/blog/components/graph-layout-explorer'
import { AgreementWaffle, VariantRanker } from 'app/blog/components/variant-ranker'
import { VaultwardenUpdatePath } from 'app/blog/components/vaultwarden-update-path'
import { DiagramReviewSkillSource } from 'app/blog/components/diagram-review-skill-source'
import { SoccerJourney } from 'app/blog/components/soccer-journey'
import { BeforeAfter } from 'app/blog/components/before-after'
import { CursedFiles } from 'app/blog/components/cursed-files'
import { DateTableEmbed } from 'app/blog/components/date-table-embed'
import { ScanBars } from 'app/blog/components/scan-bars'
import { ScanFigure } from 'app/blog/components/scan-figure'
import { FileField, HiddenCrash, KillTest, SixWaysToBreak } from 'app/blog/components/stress-figures'
import { TweetEmbed } from 'app/blog/components/tweet-embed'
import { RtlPitfall, TruncationExplorer } from 'app/blog/components/middle-truncation-explorer'
import {
  CodeFileBrowser,
  OxAlphaSkillFileBrowser,
} from 'app/components/code-file-browser'

function Table({ data }) {
  let headers = data.headers.map((header, index) => (
    <th key={index}>{header}</th>
  ))
  let rows = data.rows.map((row, index) => (
    <tr key={index}>
      {row.map((cell, cellIndex) => (
        <td key={cellIndex}>{cell}</td>
      ))}
    </tr>
  ))

  return (
    <div className="mdx-table-scroll">
      <table>
        <thead>
          <tr>{headers}</tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  )
}

function MarkdownTable(props) {
  return (
    <div className="mdx-table-scroll">
      <table {...props} />
    </div>
  )
}

function CustomLink(props) {
  let href = props.href

  if (href.startsWith('/')) {
    return (
      <Link href={href} {...props}>
        {props.children}
      </Link>
    )
  }

  if (href.startsWith('#')) {
    return <a {...props} />
  }

  return <a target="_blank" rel="noopener noreferrer" {...props} />
}

function RoundedImage(props) {
  return <Image alt={props.alt} className="rounded-lg" {...props} />
}

function Code({ children, className, ...props }) {
  // Only syntax-highlight fenced code blocks. For inline code, keep a single,
  // consistent text color (no random token coloring like ".yml").
  const isFencedBlock =
    typeof className === 'string' && className.includes('language-')
  const language =
    typeof className === 'string'
      ? className.match(/language-([A-Za-z0-9_-]+)/)?.[1]?.toLowerCase()
      : undefined
  const isPlainText =
    language === 'text' || language === 'plain' || language === 'plaintext'

  if (!isFencedBlock || isPlainText || typeof children !== 'string') {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    )
  }

  let codeHTML =
    language === 'draft'
      ? highlightDraft(children)
      : language === 'eda'
        ? highlightEda(children)
        : language === 'diff'
          ? highlightDiff(children)
          : highlight(children)
  return (
    <code
      className={className}
      dangerouslySetInnerHTML={{ __html: codeHTML }}
      {...props}
    />
  )
}

function slugify(str) {
  return str
    .toString()
    .toLowerCase()
    .trim() // Remove whitespace from both ends of a string
    .replace(/\s+/g, '-') // Replace spaces with -
    .replace(/&/g, '-and-') // Replace & with 'and'
    .replace(/[^\w\-]+/g, '') // Remove all non-word characters except for -
    .replace(/\-\-+/g, '-') // Replace multiple - with single -
}

function createHeading(level) {
  const Heading = ({ children }) => {
    let slug = slugify(children)
    return React.createElement(
      `h${level}`,
      { id: slug },
      [
        React.createElement('a', {
          href: `#${slug}`,
          key: `link-${slug}`,
          className: 'anchor',
        }),
      ],
      children
    )
  }

  Heading.displayName = `Heading${level}`

  return Heading
}

let components = {
  SoccerJourney,
  h1: createHeading(1),
  h2: createHeading(2),
  h3: createHeading(3),
  h4: createHeading(4),
  h5: createHeading(5),
  h6: createHeading(6),
  Image: RoundedImage,
  a: CustomLink,
  code: Code,
  pre: CodeBlock,
  table: MarkdownTable,
  Table,
  CanvasScatterAnimationExplorer,
  CanvasHoverLayerExplorer,
  SolidResourceExplorer,
  CanvasInteractivityExplorer,
  CanvasPanMathExplorer,
  CanvasScatterPlotExplorer,
  CanvasSceneModelExplorer,
  CanvasWholeSystemPreview,
  GraphLayoutExplorer,
  VariantRanker,
  AgreementWaffle,
  VaultwardenUpdatePath,
  DiagramReviewSkillSource,
  BeforeAfter,
  CursedFiles,
  DateTableEmbed,
  ScanBars,
  ScanFigure,
  FileField,
  HiddenCrash,
  KillTest,
  SixWaysToBreak,
  TweetEmbed,
  TruncationExplorer,
  RtlPitfall,
  CodeFileBrowser,
  OxAlphaSkillFileBrowser,
}

export function CustomMDX(props) {
  return (
    <MDXRemote
      {...props}
      options={{
        ...(props.options || {}),
        mdxOptions: {
          ...(props.options?.mdxOptions || {}),
          remarkPlugins: [
            remarkGfm,
            ...(props.options?.mdxOptions?.remarkPlugins || []),
          ],
        },
      }}
      components={{ ...components, ...(props.components || {}) }}
    />
  )
}
