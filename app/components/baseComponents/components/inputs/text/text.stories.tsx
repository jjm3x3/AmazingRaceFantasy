import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import TextInput from "./text";

const meta: Meta<typeof TextInput> = {
    title: "TextInput",
    component: TextInput,
    argTypes: {
        label: {
            control: "text",
            description: "Text shown in the label above the input",
        },
        placeholder: {
            control: "text",
            description: "Hint text shown in the input while it is empty",
        },
        id: {
            control: "text",
            description: "Used as the input's `id` and `name`, and to build its `data-testid` values",
        },
        isRequired: {
            control: "boolean",
            description: "Marks the input as required for native form validation",
        },
        validationPattern: {
            control: "text",
            description: "Regular expression a non-empty value must match; an empty value is never shown as an error. Defaults to letters, digits, underscores and parentheses",
        },
        defaultValue: {
            control: "text",
            description: "Starting value; it is validated on first render so stored data that no longer matches shows as an error",
        },
        isDisabled: {
            control: "boolean",
            description: "Disables the input",
        },
        updateFormValidation: {
            action: "formValidationUpdated",
            description: "Called on every change with the result of `getFormValidity`, so a parent form can track whether it is valid",
        },
        getFormValidity: {
            control: false,
            description: "Returns whether the surrounding form is valid; only used together with `updateFormValidation`",
        },
    },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    args: {
        label: "Wiki Section Header",
        placeholder: "example: HouseGuests",
        id: "default-text-input",
    },
};

export const Invalid: Story = {
    args: {
        label: "Show Season",
        placeholder: "example: 27",
        id: "invalid-text-input",
        validationPattern: "^[0-9]+$",
        defaultValue: "twenty seven",
    },
};

export const Disabled: Story = {
    args: {
        label: "Show Season",
        placeholder: "example: 27",
        id: "disabled-text-input",
        defaultValue: "27",
        isDisabled: true,
    },
};
