# Tools

Each folder is one small app that the site serves at `https://byroni.us/tools/<name>`.

| Place | What it holds |
| --- | --- |
| `tools/<name>` | The source. It has its own `package.json`, lockfile and README |
| `public/tools/<name>` | The built files that the site serves. Never edit them by hand |
| `app/tools/page.tsx` | The card on the Tools page |
| `app/blog/posts/<name>.mdx` | The post, when there is one |

The site never installs, checks or builds a tool. A broken tool cannot stop a deploy, and a change to the source changes nothing on the site until you publish it.

## Work on a tool

```bash
git worktree add -b claude/<name> ../wall-portfolio-worktrees/<name> origin/main
cd ../wall-portfolio-worktrees/<name>/tools/<name>
pnpm install
pnpm dev
```

## Publish a tool

Run `pnpm publish:blog` in the tool's folder. It builds the tool and replaces `public/tools/<name>`. Commit the source, the built files, the card and the post in one PR.

## Add a tool

Make `tools/<name>` with Vite, SolidJS and TypeScript, and give it a `publish:blog` script like the one in `color-studies`. The base path of the public build is `/tools/<name>/`. Do not commit contact sheets, videos or other generated pictures.
