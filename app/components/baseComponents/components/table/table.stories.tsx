import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import Table from "./table";

const meta: Meta<typeof Table> = {
    title: "Table",
    component: Table,
    argTypes: {
        tableData: {
            control: "object",
            description: "The caption, column names, rows and optional footer cells to render: `columnNames` (array of `{ key, value }`, where `value` is the header text and `key` is the row field shown in that column), `rows` (array of objects keyed by those `key` values), an optional `caption`, and optional `tableFooterContent` (array of `{ footerValue, cellWidth }`, where `cellWidth` is the cell's column span)",
        },
        tableClassName: {
            control: "text",
            description: "Extra class names added to the `<table>` element after its default styles, for example to change its width. Leave it out to use only the default styles",
        },
    },
};

export default meta;
type Story = StoryObj<typeof meta>;

const columnNames = [
    { key: "rank", value: "Rank" },
    { key: "name", value: "Name" },
    { key: "roundScore", value: "Round Score" },
    { key: "totalScore", value: "Total Score" },
];

const rows = [
    { rank: 1, name: "Contestant A", roundScore: 30, totalScore: 120 },
    { rank: 2, name: "Contestant B", roundScore: 20, totalScore: 110 },
    { rank: 3, name: "Contestant C", roundScore: 10, totalScore: 90 },
];

export const Default: Story = {
    args: {
        tableData: {
            columnNames,
            rows,
        },
    },
};

export const WithCaption: Story = {
    args: {
        tableData: {
            caption: "League standings",
            columnNames,
            rows,
        },
    },
};

export const WithFooter: Story = {
    args: {
        tableData: {
            columnNames,
            rows,
            tableFooterContent: [
                { footerValue: "Total", cellWidth: 3 },
                { footerValue: "320", cellWidth: 1 },
            ],
        },
    },
};
