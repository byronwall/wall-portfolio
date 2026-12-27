import Link from "next/link";
import { formatDate, getBlogPosts, sortPostsNewestFirst } from "app/blog/utils";
import { CodeBlock } from "app/components/code-block";
import { ListHeader } from "app/components/list-page";
import ui from "app/components/list-page.module.css";
import { indexMetadata } from "app/og-image";
import { baseUrl } from "app/sitemap";

export const metadata = indexMetadata("RSS feed", "Follow Byron Wall's blog in a feed reader.", "/subscribe");

/** The feed itself is XML for a feed reader, so links for people come here. */
export default function SubscribePage() {
  const posts = sortPostsNewestFirst(getBlogPosts()).slice(0, 5);
  return (
    <main className={ui.page}>
      <ListHeader title="RSS feed" lede="Copy this address into a feed reader to get new blog posts." />
      <div className="prose" style={{ maxWidth: 640, paddingTop: 24 }}>
        <CodeBlock>
          <code>{`${baseUrl}/rss`}</code>
        </CodeBlock>
        <h2>Latest in the feed</h2>
        <ul>
          {posts.map((post) => (
            <li key={post.slug}>
              <Link href={`/blog/${post.slug}`}>{post.metadata.title}</Link>{" "}
              <span style={{ color: "var(--ink-muted)", whiteSpace: "nowrap" }}>{formatDate(post.metadata.publishedAt)}</span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
