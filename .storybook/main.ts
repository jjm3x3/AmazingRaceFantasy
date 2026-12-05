import type { StorybookConfig } from "@storybook/nextjs-vite";

// Set by scripts/buildDesignSystem.mjs, which builds Storybook into
// public/design-system for the app to serve at /design-system.
const isAppBuild = process.env.DESIGN_SYSTEM_BUILD === "true";

const config: StorybookConfig = {
    "stories": [
        "../app/components/baseComponents/**/*.mdx",
        "../app/components/baseComponents/**/*.stories.@(js|jsx|mjs|ts|tsx)"
    ],
    "addons": [
        "@chromatic-com/storybook",
        "@storybook/addon-vitest",
        "@storybook/addon-a11y",
        "@storybook/addon-docs"
    ],
    "framework": "@storybook/nextjs-vite",
    // Storybook can't copy public/ into its own subfolder, and the app already
    // serves public/ from the site root, so the app build skips it.
    "staticDirs": isAppBuild ? [] : [
        "../public"
    ],
    typescript: {
        reactDocgen: "react-docgen-typescript",
    },
};
export default config;