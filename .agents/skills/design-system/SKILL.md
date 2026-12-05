---
name: design-system
description: Create a Storybook story and docs.mdx for a React component in the design system. Use when asked to add, document, or write stories for a component.
---

# Design System Skill

## Overview

This skill provides a design system for the agent to use when rendering components. It creates a story for Storybook based on the template `.agents/skills/design-system/testComponent.stories.tsx` and documentation based on the template `.agents/skills/design-system/docs.mdx`.

## File locations

Save the stories file and `docs.mdx` in the same folder as the component, under `app/components/baseComponents/` (for example, `app/components/baseComponents/components/button/` or `app/components/baseComponents/components/inputs/select/`). Storybook only loads stories and docs from `app/components/baseComponents/` (see `.storybook/main.ts`), so files saved anywhere else will not appear. If the component lives outside that folder, stop and ask the user whether it should be moved into `app/components/baseComponents/` first.

## Instructions

1. Create a new stories file for the mentioned React component (such as testComponent.tsx). This should be named in the following format: [component-name].stories.tsx. This file should export a default object with the component's metadata and at least one story that renders the component with some example props.

2. Create a new documentation file for the mentioned React component (such as testComponent.tsx). This documentation file should be named "docs.mdx". This file should include a title, an overview of the component, a "Props" section that renders a Controls block for the default story (such as `<Controls of={TestComponent.Default} />`, with `Controls` imported from `@storybook/addon-docs/blocks`) instead of a hand-written list of props, so each prop's description should be set in the story's `argTypes`, usage instructions, and a section titled "Example" and Canvas block with the component.

## Notes
If the component you are creating a story and documentation for already has a story and documentation, you should error, not overwrite the existing story and documentation, and ask the user to update the existing story and documentation instead. You should provide recommended updates to the existing story and documentation in this case.