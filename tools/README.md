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

## Say what people do

Every tool tells Analytics what a person did, so that we know which parts are used. Two parts are needed:

1. The page names the tool: `<script src="/ga.js" data-tool="<name>" async></script>`. This also stops Analytics from counting each address change as a page view.
2. The code calls `track(kind, action, item?)` from [`track.ts`](track.ts).

| Kind | Send it when | Examples |
| --- | --- | --- |
| `action` | One gesture or choice is finished | `turn`, `repeat` + `brick`, `palette_pick` + `Fairground`, `undo` |
| `view` | A panel, page or item opens | `book`, `study` + `gradient` |
| `save` | A file is saved, or something is copied | `png` + `garden`, `link` |
| `error` | A save or a load fails | `save` + `svg` |

- **Hook the few places where state changes,** such as the undo step and the function behind a button. Do not hook each button.
- **One gesture is one event.** A drag, a slider or a wheel sends once, not on each frame.
- **Only a person sends.** Opening the page, a hint, an animation and a restored link send nothing.
- **Say how, when it matters.** Shuffle, a palette and one mixed ink all change the inks, so each has its own name.
- **Send names that the tool owns.** Never send a file name, typed text, a picture or a drawing. Their own thing is `own`. The address goes with each event, without the part after `#`, so keep what a person made out of `?`.
- Use short `snake_case` names, and the same name for the same act in each tool: `undo`, `redo`, `reset`, `link`.

Check it before you publish. This opens the built page as byroni.us, runs the steps in `tools/<name>/tools/events.mjs`, prints what would be sent, and stops it before it leaves:

```bash
node tools/events.mjs <name>
```

Expect one page view, one line for each act in your steps, and no line that you did not cause. Write steps for a drag, an undo, a save, and Back and Forward. While you develop, read `toolEvents` in the console.

## Publish a tool

Run `pnpm publish:blog` in the tool's folder. It builds the tool and replaces `public/tools/<name>`. Commit the source, the built files, the card and the post in one PR.

## Add a tool

Make `tools/<name>` with Vite, SolidJS and TypeScript, and give it a `publish:blog` script like the one in `color-studies`. The base path of the public build is `/tools/<name>/`. Do not commit contact sheets, videos or other generated pictures.
