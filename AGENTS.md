# Agent Instructions

## Committing work

When I ask you to make changes, commit as you go, following these rules:

- Group related patches into the same commit, but keep each commit to as few files as possible.
- If those two goals conflict, prefer fewer files, as long as every commit still leaves the code buildable.
- Commit on the currently checked-out branch.
- Before making any commits, stop and ask me first. List every planned commit with:
  - the patches/files it contains
  - a proposed commit message that starts with a capitalized verb in the imperative mood (e.g. "Add…", "Replace…", "Fix…")
  - a short explanation of what the commit does
- Only commit after I approve the plan.

## Design system components

When you create or change a component in `app/components/baseComponents/`, use the design-system skill (`.agents/skills/design-system/SKILL.md`) to add or update its `*.stories.tsx` and `docs.mdx` in the same change. Do this even when the request doesn't mention stories or docs.

Whenever you create a component in `app/components/baseComponents/` or migrate an existing one into the design system, run `npm run build:design-system` before you finish, and fix any errors it reports.

When you build UI anywhere in the app, use the existing components in `app/components/baseComponents/components/` (for example `Button`, `Select`, `TextInput`, `CheckboxToggle` and `Table`; most are exported from `app/components/baseComponents/index.tsx`) instead of raw HTML elements like `<button>`, `<select>` or `<input>`, or one-off components. If no base component fits, create a new one in `app/components/baseComponents/components/`, with its story and `docs.mdx`, rather than building it inline.

You can also run the skill directly:

- Claude Code: `/design-system <component>` (for example, `/design-system select`).
- GitHub Copilot and other agents: ask for the design-system skill by name, for example "Use the design-system skill to document the Select component."

`npm run check:design-system` fails when a component folder in `app/components/baseComponents/components/` is missing a `*.stories.tsx` or `docs.mdx`. It runs in CI.
