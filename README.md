# X Factor League

X Factor League provides a space to create fantasy leagues for reality game shows. Currently, we support Amazing Race and Big Brother, with Survivor being in the works. The site runs on NextJS, React, and Redis, reading data from the relevant Wikipedia pages.

## Table of Contents

1. [Getting Started](#getting-started)
    1. [Commands](#commands)
    1. [Design System](#design-system)
    1. [Seeding the Database](#seeding-db)
    1. [Operational Notes](#operational-notes)
1. [Using The Site](#using-the-site)
    1. [Create A League](#create-a-league)
    1. [Update Or Archive A League](#update-or-archive-a-league)

## Getting Started
<a name="getting-started"></a>

We have two key phrases that we use throughout the app:
1. **Competing Entity**: This is used for any competitor (individual or teams) in a show
1. **Contestant**: This is used for any competitor in a league

This app requires setting a local environment variable. Here's how to set up this variable: 
1. Generate a local secret key. One way to do this is to run `openssl rand -base64 32`
1. In your `.env.development.local`, create a variable named `SESSION_SECRET`
1. Set this variable equal to the value you generated in step 1.
1. Stop and start your app.

In order to test or develop on the backup cron you will need the following variables set:

``` SH
CRON_SECRET=<can be anything when running locally>
AWS_ROLE_ARN=<ask @jjm3x3>
AWS_REGION="us-east-2"
S3_BUCKET_NAME="league-data-nonprod-backup"
```

#### Google Sheets
<a name="google-sheets"></a>

Creating a league also creates a Google Sheet, so it needs these variables:

``` SH
GOOGLE_SHEETS_CLIENT_ID=<from the steps below>
GOOGLE_SHEETS_CLIENT_SECRET=<from the steps below>
GOOGLE_SHEETS_REFRESH_TOKEN=<from the steps below>
```

Development and production each use their own Google Cloud project. The app can only reach files its own project created, so development can't touch production sheets. To set up a project:

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and enable the **Google Sheets API** and the **Google Drive API**.
1. Set up the OAuth consent screen with the **External** user type and the single scope `https://www.googleapis.com/auth/drive.file`. Publish it to **In production**: tokens from an app in "Testing" expire after 7 days.
1. Create an OAuth client of type **Web application** with the redirect URI `https://developers.google.com/oauthplayground`. Its id and secret are the first two variables.
1. Open the [OAuth Playground](https://developers.google.com/oauthplayground/). In its settings, check **Use your own OAuth credentials** and enter the id and secret.
1. Authorize the `drive.file` scope, signed in as the Google account that should own the sheets, then exchange the code for tokens. The refresh token is the third variable.

For development, put the variables in `.env.development.local`. In Vercel, use the development project's values for the Development and Preview environments, and the production project's values for Production only.

A refresh token stops working if it goes unused for six months or the account's owner revokes it. Creating a league then fails with a 502; repeat the last two steps to get a new one.

### Commands
<a name="commands"></a>
- `npm run dev`: Builds the design system, then runs the development server. The development URL is [http://localhost:3000](http://localhost:3000).
- `npm run seed:dev`: Seeds the Redis development database. You will need development credentials. Ask [@jjm3x3] (https://github.com/jjm3x3) for help. Read [seeding the db](#seeding-the-db) for more information.
- `npm run seed:prod`: Seeds the Redis production database. You will need production credentials. Ask [@jjm3x3] (https://github.com/jjm3x3) for help. Read [seeding the db](#seeding-the-db) for more information.
- `npm run test`: Runs the unit tests for the app. These tests are written in Jest.
- `npm run lint`: Runs our linter, built in ESLint. If you want to autofix the problems, run `npm run lint:fix`.
- `npm run storybook`: Runs the design system with live reload at [http://localhost:6006](http://localhost:6006). Read [design system](#design-system) for more information.
- `npm run build:design-system`: Rebuilds the design system that `npm run dev` serves at `/design-system`.
- `npm run check:design-system`: Checks that every design system component has a story and a `docs.mdx`. Runs in CI.

### Design System
<a name="design-system"></a>

The design system is a [Storybook](https://storybook.js.org/) of the shared components in `app/components/baseComponents/`. Build UI from these components instead of raw HTML elements like `<button>`, `<select>` or `<input>`, or one-off components, so the site stays consistent and a fix to a component reaches every page that uses it.

**What's in it:**
- **Introduction:** the landing page Storybook opens on, with an overview and links to everything else (`app/components/baseComponents/introduction.mdx`).
- **Colors:** the shared color palette from `styles/_colors.scss` and how to use it in SCSS (`app/components/baseComponents/styles/colors.mdx`).
- **Typography:** the Inter typeface, heading and body text sizes, and form text styles (`app/components/baseComponents/styles/typography.mdx`).
- **Components:** a docs page and stories for each component: Button, CheckboxToggle, GoogleButton, Select, Table and TextInput. Each docs page lists the component's props and shows a live example.

**Using a component:** each component's docs page has a Usage section with its exact import and an example.

**Viewing it:** `npm run dev` builds the design system into `public/design-system/` and serves it at [http://localhost:3000/design-system](http://localhost:3000/design-system). It's for local development only: `npm run build` doesn't build it, so it isn't deployed. `public/design-system/` is generated, so it's gitignored.

**Working on it:** the copy at `/design-system` doesn't update while you edit. To see changes to components, stories or `.mdx` files as you make them, run `npm run storybook` and open [http://localhost:6006](http://localhost:6006). To refresh `/design-system` without restarting the dev server, run `npm run build:design-system`.

**Adding or changing a component:**
1. Put the component in its own folder in `app/components/baseComponents/components/`.
1. Add a `*.stories.tsx` file and a `docs.mdx` next to it. The design-system agent skill (`.agents/skills/design-system/SKILL.md`) writes both from its templates. In Claude Code, run `/design-system <component>`.
1. Run `npm run build:design-system` and fix any errors.

`npm run check:design-system` runs in CI and fails when a component folder is missing its story or `docs.mdx`. The Storybook config is in `.storybook/`. See "Design system components" in `AGENTS.md` for the full rules.


### Seeding The DB

Since we do not have authentication or authorization on the site for now, all data stored in the backend has been stored in source
[see leagueData](https://github.com/jjm3x3/AmazingRaceFantasy/tree/main/app/leagueData) and in our database. We have created two
new npm stages under the ["scripts" section of package.json](https://docs.npmjs.com/cli/v7/using-npm/scripts). They are `seed:dev`
and `seed:prod`, which will run the [seedDb script](https://github.com/jjm3x3/AmazingRaceFantasy/blob/main/scripts/seedDb.mjs).

#### How to run

1. Put secrets in appropriate `.env*` file.
    - _If you are authenticated to Vercel and have the vercel CLI installed_
       - Run `vercel env pull` in order to setup the build.
       - Run `vercel env pull .env.development.local` in order to setup to run the `seed:dev` command.
       - Run `vercel env pull --environment production .env.production.local` in order to setup to run the `seed:prod` command.
    - _If you are not authenticated_
        - Get in touch with [@jjm3x3](https://github.com/jjm3x3) in order to arrange some credential exchange
1. Run either `seed:dev` or `seed:prod` depending which you need. 
    1. These have different credentials. Make sure you have the appropriate ones.
    1. Make sure you seed prod before you deploy updated code to prod.

### Operational Notes

This is a small section to get some ideas about how the site may be configured to work.

#### Backup

We have setup a 3rd tier "off-site" backup where we write all our key/value pairs to an S3 bucket. This process runs every day at 3pm UTC (7am PST)

_note: this only backs up key/value pairs which have json values, it skips the rest._

#### Config

- Wikipedia calls are configured to cache for 3600s (or 1h)

#### Day Overrides

Sometimes Wikipedia lists exits in separate placements even though they really happened in the same round, such as two
separate tribal councils on the same day. A day override puts everyone who left on a given day into the same round. For
now these can only be set by hand in a league's configuration, so if you are a "Show Admin" and feel a day override
should be added for a round, contact [@jjm3x3](https://github.com/jjm3x3) with:

1. The override, in this format, listing every day that should be a single round:
    ``` JSON
    "parserOptions": { "dayOverrides": [11, 13] }
    ```
1. A justification for the override, e.g. which contestants left on that day and why they should leave in the same round.

_note: day overrides are only supported for Survivor leagues today. See the
[Survivor parser spec](docs/specs/survivorEntityParser.md) for exactly how they are applied._

## Using The Site

### Normal Usage

Any user can navigate to our various read-only pages.

### Create A League

If you are a user who would like to create a league, first you need to have an account.

#### How To

1. Create an account by going to our [Create Account Page](https://xfactorleague.com/create-account). 
1. Let @jjm3x3 know, and he can get you set up.
1. Navigate to the [League Creation Page](https://xfactorleague.com/league/configuration), fill out the form, and hit submit

### Update Or Archive A League

Only the league owner (the account that created the league) can update or archive it. Every save is checked
against the league's owner, so anyone else who opens the edit page will get a permission error when they submit.

#### How To

1. Log in with the account you used to create the league.
1. From the [home page](https://xfactorleague.com), find the league's "Links For ... League" heading and click the "League config" link next to it. This opens the league's League Details page (`/<status>/<show-season>/league-details`).
1. At the bottom of the League Details page, click "Edit League".
    - If you are not the league owner, or you are not logged in, you will see a disabled "Edit League (owner only)" link instead.
1. Update the fields you want to change and click "Update League". The show name and season can't be changed.
    - To update the league's status, set "League Status" to "Active" or "Archived". Once it saves, you are taken back to the League Details page, where `leagueStatus` shows the new status (`active` or `archive`).
    - When you archive a league, its pages move as soon as you save, from `/active/...` to `/archive/...`, and its old `/active/...` links stop working.
