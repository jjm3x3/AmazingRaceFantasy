import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import CheckboxToggle from "./checkboxToggle";

const meta: Meta<typeof CheckboxToggle> = {
    title: "CheckboxToggle",
    component: CheckboxToggle,
    argTypes: {
        labelText: {
            control: "text",
            description: "Text shown in the label next to the checkbox. Clicking the label also toggles the checkbox",
        },
        toggleHandler: {
            action: "toggled",
            description: "Called every time the checkbox is checked or unchecked. It receives no arguments, so keep track of the on/off state in the parent",
            table: {
                type: {
                    summary: "() => void"
                }
            }
        },
        checkboxPosition: {
            control: "inline-radio",
            options: ["left", "right"],
            description: "Which side of the label the checkbox is shown on. Value can only be `left` or `right`",
            table: {
                type: {
                    summary: "\"left\" | \"right\""
                }
            }
        },
        id: {
            control: "text",
            description: "Used as the checkbox's `id` (which links the label to it) and to build its `data-testid` values. Must be unique on the page",
        },
    },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    args: {
        labelText: "Show Elimination Status",
        checkboxPosition: "left",
        id: "default-checkbox-toggle",
    },
};

export const CheckboxOnRight: Story = {
    args: {
        labelText: "Show Elimination Status",
        checkboxPosition: "right",
        id: "right-checkbox-toggle",
    },
};
