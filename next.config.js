const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

/** The same files give the same build ID, so CI can tell when the live site serves its commit. */
function sourceId() {
  const hash = crypto.createHash("sha256");
  const files = ["app", "content", "public"].flatMap((dir) =>
    fs.readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name)),
  );
  for (const file of [...files, "next.config.js", "pnpm-lock.yaml"].sort()) {
    hash.update(`${file}\0`).update(fs.readFileSync(file));
  }
  return hash.digest("hex").slice(0, 20);
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  generateBuildId: sourceId,
  /** Color Studies is a static build with its own page, so it needs a clean address and long-lived files. */
  async rewrites() {
    return [{ source: "/tools/color-studies", destination: "/tools/color-studies/index.html" }];
  },
  async headers() {
    return [{ source: "/tools/color-studies/assets/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
  async redirects() {
    return [
      { source: "/resume", destination: "/resume_byron_wall.pdf", permanent: false },
      { source: "/skills/solid-ssr", destination: "/skills", permanent: true },
      { source: "/projects/plan-viewer", destination: "/projects/planboard", permanent: true },
      { source: "/projects/product-grid-management", destination: "/projects/boxtown", permanent: true },
      // Sites that byroni.us served from GitHub Pages before this portfolio. They still live there.
      {
        source: "/:site(excel-vba-book|bUTL|project|decision-helper)/:path*",
        destination: "https://byronwall.github.io/:site/:path*",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
