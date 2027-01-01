# High Level Design

How the pieces of X Factor League fit together, and the rules that span more
than one feature. Read this first, then the spec for the area you are
changing.

This describes the **current** system. Planned work is marked as planned and
links to its issue.

What belongs here: the system's boundaries, its main flows, cross-feature
rules and the map of specs. What doesn't: feature behavior (the feature's
spec), stored fields and keys ([dataModel.md](dataModel.md)) and terms
([glossary.md](glossary.md)). If a detail would change without changing how
the pieces fit together, it goes in one of those instead.

## Purpose

X Factor League runs fantasy leagues for reality shows (The Amazing Race, Big
Brother, Survivor). Each player ranks a season's cast in predicted finish
order. As the season airs, the app reads the real eliminations from Wikipedia
and scores every ranking against them.

| Who | What they do | How the app knows |
| --- | --- | --- |
| Visitor | Reads every league page | No login needed |
| Player | Has a ranking in a league | A name and id on the ranking, not linked to an account (planned: [#274](https://github.com/jjm3x3/AmazingRaceFantasy/issues/274)) |
| Show admin | Creates leagues | `showAdmin` role |
| League owner | Edits and archives their own league | The league's `createdBy` |
| Operator | Seeds rankings, assigns roles, sets parser options | Direct access to the database and repository |

A show admin has no extra rights over leagues they didn't create.

## System context

```mermaid
flowchart LR
    browser["Browser"] --> app["Next.js app<br/>on Vercel"]
    browser -- "signs in" --> google["Google Identity"]
    app -- "verifies ID token" --> google
    app -- "cast and eliminations" --> wiki["Wikipedia API"]
    app -- "creates league sheets" --> sheets["Google Sheets<br/>and Drive APIs"]
    app <-- "leagues, rankings,<br/>users, forms" --> redis[("Upstash Redis")]
    cron["Vercel cron, daily"] --> app
    app -- "backup" --> s3[("S3")]
    actions["GitHub Actions"] -- "seeds rankings" --> redis
```

| Dependency | Used for | If it is unavailable |
| --- | --- | --- |
| Redis | The only database | No page works: the layout reads the league list for the nav |
| Wikipedia | Cast and eliminations, cached for 1 hour | Pages that show or score the cast can fail; league details and editing don't use it |
| Google Identity | Sign in and account creation | Nobody can sign in; existing sessions last until they expire |
| Google Sheets and Drive | The sheet created with each league | Leagues can't be created; everything else works |
| S3 | Daily copy of the database | Only the backup fails |

## Main flows

### Scoring a league

```mermaid
flowchart LR
    config["League<br/>configuration"] --> fetch["Fetch the<br/>Wikipedia table"]
    fetch --> parser["Show's parser"]
    parser --> entities["CompetingEntity list"]
    entities --> league["League<br/>rounds and scores"]
    rankings["Rankings"] --> league
    league --> pages["Scoring and<br/>League Standing"]
```

1. The URL names a league, whose configuration says which Wikipedia page and
   section to read, and any parser options for that season.
2. The show's parser turns the table rows into a list of `CompetingEntity`,
   each with an elimination order. This is the boundary between "what
   Wikipedia looks like" and the rest of the app.
3. `League` splits the eliminations into rounds. In each round a ranking
   earns 10 points for every entity that is still in the game and that the
   player also predicted would outlast that round. Any handicap is added to
   the player's total.

Scores are worked out when a page renders and never stored, so a correction
on Wikipedia or to a parser changes past rounds too.

### League lifecycle

A league is created active, together with its form and a Google Sheet for
its rankings. Its owner can edit it,
and archiving it deletes the form. Archived leagues stay readable, at a new
URL. See [createLeague.md](createLeague.md) and
[updateLeague.md](updateLeague.md).

### Getting rankings in

Rankings reach the database outside the app: Google Form → Google Sheet →
hand-edited file in `app/leagueData/` → seed script. The script replaces all
the rankings of each league it lists. It runs for production after CI on
`main`, and can be run by hand.

Planned: players submit rankings through a form page in the app
([#458](https://github.com/jjm3x3/AmazingRaceFantasy/issues/458)), which
checks them and writes them to the league's sheet
([#610](https://github.com/jjm3x3/AmazingRaceFantasy/issues/610)).

### Identity and permissions

Google proves who the user is, then the app issues its own session cookie,
which holds the internal user id. Endpoints that change a league read that
id from the cookie, then check the role or ownership they need. See
[session.md](session.md).

## Rules that span features

A change that breaks one of these needs a decision, not just a code review.

1. **The league configuration is the source of truth for a league.** Other
   documents link to it and don't copy its fields.
2. **A user's identity comes only from the verified session cookie.** Never
   from the request body, the URL or localStorage.
3. **The server enforces permissions.** The UI may hide or disable a control,
   but that is never the check.
4. **Wikipedia's table layout stops at the parsers.** Code after them uses
   `CompetingEntity` and doesn't look at table cells.
5. **Season quirks are configuration.** A one-off for a season is a parser
   option on its league, not a season check in a parser.
6. **Linked documents change together.** Writes that touch both sides of a
   link use one transaction, inside the storage function, so no caller can
   leave half a link.
7. **Every stored value is JSON.** The daily backup skips anything else.
8. **A `formId` never reaches a public page.** Having it is all it takes to
   reach a league's form, so leave it out of anything a visitor's browser
   receives. See [dataModel.md](dataModel.md#form).

## Spec map

| Area | Spec | Status |
| --- | --- | --- |
| Shared terms | [glossary.md](glossary.md) | Written |
| Stored data and key spaces | [dataModel.md](dataModel.md) | Written |
| Creating a league | [createLeague.md](createLeague.md) | Written |
| Updating and archiving a league | [updateLeague.md](updateLeague.md) | Written |
| Login, logout and sessions | [session.md](session.md) | Written |
| Survivor parser | [survivorEntityParser.md](survivorEntityParser.md) | Written |
| Scoring and standings | — | **Missing** |
| Fetching the cast from Wikipedia | — | **Missing** |
| Amazing Race and Big Brother parsers | — | **Missing** |
| Backup and restore | — | **Missing** |
| Roles and ownership | — | Planned: [#553](https://github.com/jjm3x3/AmazingRaceFantasy/issues/553), [#605](https://github.com/jjm3x3/AmazingRaceFantasy/issues/605) |
| Ranking form | — | Planned: [#563](https://github.com/jjm3x3/AmazingRaceFantasy/issues/563), [#576](https://github.com/jjm3x3/AmazingRaceFantasy/issues/576) |

UI components are documented in the design system (Storybook), and coding
standards in [ADR.md](../ADR.md).

## Known pressure points

Places where the current design will have to change, or already hurts.

- **One league per show and season.** Show and season are a league's
  identity, so a second league for the same season can't exist. A real
  `leagueId` is the way out
  ([#459](https://github.com/jjm3x3/AmazingRaceFantasy/issues/459),
  [#371](https://github.com/jjm3x3/AmazingRaceFantasy/issues/371),
  [updateLeague.md](updateLeague.md#future-work-leagueid)).
- **Rankings match the cast by name.** When Wikipedia renames someone, any
  ranking with the old name stops that league's Scoring and League Standing
  pages from rendering
  ([#390](https://github.com/jjm3x3/AmazingRaceFantasy/issues/390),
  [#432](https://github.com/jjm3x3/AmazingRaceFantasy/issues/432)).
- **Seeding and in-app rankings would conflict.** Seeding deletes a listed
  league's rankings before writing the file's. Once players can submit in
  the app, a league must not get rankings from both.

## Open questions

- What is out of scope for the product? Nothing written down says so today.
- Should scores stay computed once a league is archived, or be frozen so
  later Wikipedia edits can't change a finished league?

## Keeping this current

Update this file in the same change when you add a spec, add or remove an
external dependency, change one of the main flows, or break or add a rule
above. Most feature work shouldn't need to touch it.
