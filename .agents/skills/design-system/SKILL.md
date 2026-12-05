---
name: design-system
description: Create or update a Storybook story and docs.mdx for a React component in the design system. Use when creating, changing, or documenting a component in app/components/baseComponents, or when asked to add, update, or write stories for a component.
---

# Design System Skill

## Overview

This skill provides a design system for the agent to use when rendering components. It creates a story for Storybook based on the template `.agents/skills/design-system/testComponent.stories.tsx` and documentation based on the template `.agents/skills/design-system/docs.mdx`.

## File locations

Save the stories file and `docs.mdx` in the same folder as the component, under `app/components/baseComponents/` (for example, `app/components/baseComponents/components/button/` or `app/components/baseComponents/components/inputs/select/`). Storybook only loads stories and docs from `app/components/baseComponents/` (see `.storybook/main.ts`), so files saved anywhere else will not appear. If the component lives outside that folder, stop and ask the user whether it should be moved into `app/components/baseComponents/` first.

## Instructions

1. Create a new stories file for the mentioned React component (such as testComponent.tsx). This should be named in the following format: [component-name].stories.tsx. This file should export a default object with the component's metadata and at least one story that renders the component with some example props.

2. Create a new documentation file for the mentioned React component (such as testComponent.tsx). This documentation file should be named "docs.mdx". This file should include a title, an overview of the component, a "Props" section that renders a Controls block for the default story (such as `<Controls of={TestComponent.Default} />`, with `Controls` imported from `@storybook/addon-docs/blocks`) instead of a hand-written list of props, so each prop's description should be set in the story's `argTypes`, usage instructions, and a section titled "Example" and Canvas block with the component.

3. Run `npm run build:design-system` and confirm it finishes without errors. This rebuilds the design system served at `/design-system` and catches stories or `docs.mdx` files that don't compile. Fix any errors before you finish.

## Existing stories and documentation

If the component already has a stories file or `docs.mdx`, do not overwrite them. Instead:

1. Compare them with the templates and these instructions.
2. Show the user the changes you recommend (for example, missing `argTypes` descriptions, a Props section that is not a Controls block, or missing sections).
3. Make the changes only after the user approves them, editing the existing files in place.
4. Run `npm run build:design-system` and confirm it finishes without errors.
