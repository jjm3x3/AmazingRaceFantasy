// Fails when a design system component folder has no Storybook story or docs.mdx.
// See the "Design system components" section of AGENTS.md.
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";

const componentsRoot = "app/components/baseComponents/components";

// Component folders that predate this check. Remove an entry once its story and docs.mdx exist.
const exceptions = new Set([
    "errorMessage",
    "inputs/checkboxToggle",
    "inputs/text",
    "table"
]);

function findComponentFolders(folder) {
    const entries = readdirSync(folder, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
    const hasComponent = files.some((name) => name.endsWith(".tsx") && !name.endsWith(".stories.tsx"));
    const subfolders = entries
        .filter((entry) => entry.isDirectory())
        .flatMap((entry) => findComponentFolders(join(folder, entry.name)));
    return hasComponent ? [{ folder, files }, ...subfolders] : subfolders;
}

const problems = [];
for (const { folder, files } of findComponentFolders(componentsRoot)) {
    const name = relative(componentsRoot, folder);
    if (exceptions.has(name)) {
        continue;
    }
    if (!files.some((file) => file.endsWith(".stories.tsx"))) {
        problems.push(`${folder}: missing a *.stories.tsx file`);
    }
    if (!files.includes("docs.mdx")) {
        problems.push(`${folder}: missing docs.mdx`);
    }
}

if (problems.length > 0) {
    console.error("Design system check failed:");
    problems.forEach((problem) => console.error(`  - ${problem}`));
    console.error("Use the design-system skill (.agents/skills/design-system/SKILL.md) to add them.");
    process.exit(1);
}
console.log("Design system check passed.");
