// Builds the design system (Storybook) into public/design-system so the Next.js
// app serves it at /design-system. See "Design System" in README.md.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outputDir = join("public", "design-system");

const result = spawnSync(
    join("node_modules", ".bin", "storybook"),
    ["build", "--output-dir", outputDir, "--quiet"],
    {
        stdio: "inherit",
        env: { ...process.env, DESIGN_SYSTEM_BUILD: "true" }
    }
);
if (result.status !== 0) {
    process.exit(result.status ?? 1);
}

// The app serves Storybook's index.html at /design-system, with no trailing
// slash, so its relative URLs (./sb-manager/..., iframe.html) would resolve from
// the site root. A <base> at the top of <head> makes them resolve under
// /design-system/ instead.
const indexPath = join(outputDir, "index.html");
const html = readFileSync(indexPath, "utf8");
if (!html.includes("<head>")) {
    console.error(`Could not find <head> in ${indexPath}`);
    process.exit(1);
}
writeFileSync(indexPath, html.replace("<head>", "<head>\n    <base href=\"/design-system/\" />"));
