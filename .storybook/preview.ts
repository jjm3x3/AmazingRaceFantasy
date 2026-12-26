import type { Preview } from "@storybook/nextjs-vite";

const preview: Preview = {
    parameters: {
        controls: {
            matchers: {
                color: /(background|color)$/i,
                date: /Date$/i,
            },
        },

        a11y: {
            // 'todo' - show a11y violations in the test UI only
            // 'error' - fail CI on a11y violations
            // 'off' - skip a11y checks entirely
            test: "todo"
        },

        options: {
            // Show the Introduction landing page first, so Storybook opens on it, then Colors and Typography
            storySort: {
                order: ["Introduction", "Colors", "Typography", "*"]
            }
        }
    },
};

export default preview;
