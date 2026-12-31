# Repository guidance

## Tools

- The source of a hosted tool is in `tools/<name>`, and the built files that the site serves are in `public/tools/<name>`. Read `tools/README.md` before you change either one.
- Work on a tool in a branch and a worktree. A push to `main` deploys the site.

## Verification

- Never run `pnpm build`, `next build`, or another production build as proof that the site is working. Building disrupts the local development server and is not a valid substitute for checking the running site.
- Verify site changes against the existing development server, normally at `http://localhost:3010/`, using focused browser checks and the narrowest relevant static checks.
- Run a production build only when the user explicitly asks for one.
