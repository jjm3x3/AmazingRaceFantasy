import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import Button from "./button";

const meta: Meta<typeof Button> = {
    title: "Button",
    component: Button,
    argTypes: {
        text: {
            control: "text",
            description: "The visible label shown on the button",
        },
        kind: {
            control: "select",
            options: ["primary", "secondary"],
            description: "The style variant of the button. Value can only be `primary` or `secondary`",
            table: {
                defaultValue: {
                    summary: "primary"
                }
            }
        },
        id: {
            control: "text",
            description: "Unique identifier for the button element",
        },
        type: {
            control: "select",
            options: ["button", "submit", "reset"],
            description: "The HTML button type, such as `button`, `submit`, or `reset`",
            table: {
                defaultValue: {
                    summary: "button"
                }
            }
        },
        disabled: {
            control: "boolean",
            description: "Whether the button is disabled",
            table: {
                defaultValue: {
                    summary: "false"
                }
            }
        },
        clickHandler: {
            description: "Function called when the button is clicked",
        },
    },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    args: {
        text: "Test Button",
        kind: "primary",
        id: "test-btn",
        type: "button",
        disabled: false,
        clickHandler: () => {}
    },
};

export const Secondary: Story = {
    args: {
        ...Default.args,
        kind: "secondary",
    },
};
