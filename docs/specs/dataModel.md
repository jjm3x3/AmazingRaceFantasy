# Spec: Data model (key spaces)

Issue: [#562 Document our data model (keyspaces)](https://github.com/jjm3x3/AmazingRaceFantasy/issues/562),
[#561 Create/Add form key&value pair](https://github.com/jjm3x3/AmazingRaceFantasy/issues/561)

Source: [app/dataSources/dbFetch.tsx](../../app/dataSources/dbFetch.tsx), [scripts/](../../scripts/)
Tests: [__tests__/dataSources/dbFetch.js](../../__tests__/dataSources/dbFetch.js) covers the `SCAN` lookups; callers mock `dbFetch.tsx` in [__tests__/api/](../../__tests__/api/) and [__tests__/utils/pages.js](../../__tests__/utils/pages.js)

This is the **current** data model: every key space in the database, the
shape of its values, and which code reads and writes it. The choices behind
it are collected under "Decisions", and the places it falls short under
"Gaps in the current code", at the end.

The one exception is the **form** key space, which is **planned**: it is
specified here, but no code reads or writes it yet. Its section says which
issues will add that code.

## Overview

All persistent data lives in one Upstash Redis database (Vercel KV),
reached through `@upstash/redis` with `KV_REST_API_URL` and
`KV_REST_API_TOKEN`. Every value is a RedisJSON document, read with
`json.get` and written with `json.set(key, "$", …)`. There are no Redis
hashes, sets, lists, TTLs or secondary indexes; lookups are either a point
read by full key or a `SCAN` with a `match` pattern.

One `SCAN` call returns only one page of keys. A page can be empty while
later pages still have matches, and a key can be returned more than once.
So every lookup must follow the cursor until it comes back as `"0"` (an
existence check can stop at its first match), and code that needs each key
once must remove repeats. App code gets both from `getAllKeys`.

| Key space | Pattern | Example | Holds |
| --- | --- | --- | --- |
| League configuration | `league_configuration:<status>:<league key>` | `league_configuration:active:survivor:49` | One league's settings |
| Contestant league data | `<league key>:<contestant userId>` | `survivor:49:4E1B7C2A-93D5-4F08-B6A1-2C7E9F05D3B8` | One player's ranking in one league |
| Google user | `user:<googleUserId>` | `user:1234567890` | Maps a Google account to an internal user id |
| Internal user | `internal_user:<userId>` | `internal_user:7f9c…` | A user's role |
| Form (planned) | `form:<form id>` | `form:0b8e4d6a-…` | Links an unguessable form id to the league it serves |

```mermaid
erDiagram
    GOOGLE_USER ||--|| INTERNAL_USER : "userId"
    INTERNAL_USER ||--o{ LEAGUE_CONFIGURATION : "createdBy"
    LEAGUE_CONFIGURATION ||--o{ CONTESTANT_LEAGUE_DATA : "contestantLeagueDataKeyPrefix"
    LEAGUE_CONFIGURATION |o--o| FORM : "formId / leagueConfigurationKey"
```

The `INTERNAL_USER` to `CONTESTANT_LEAGUE_DATA` link is not drawn because
seeded contestants predate accounts; see "Decisions".

## Terms

| Term | Example | Notes |
| --- | --- | --- |
| show name | `big_brother` | Lowercase, words joined with `_`. |
| show season | `28` | Digits. |
| league key | `big_brother:28` | `<show name>:<show season>`. Validated by `validationPattern.leagueKey` (`^[a-zA-Z0-9_:]+:[0-9]+$`). The API also calls it the league id. |
| league status | `active` / `archive` | `validationPattern.leagueStatus`. Part of the configuration key. |
| URL slug | `big-brother-28` | League key with `_` and `:` turned into `-` (`getUrlParams`). Not stored. |
| googleUserId | `1234567890` | Google's `sub` claim from the ID token. |
| userId | `7f9c2b1e-…` | Internal user id, a `randomUUID()` made at account creation. It is the session cookie's `sub`. |
| form id | `0b8e4d6a-…` | A `randomUUID()` made when a league's form is created. Names the form's page, so it must not be derivable from the league. |

## League configuration

Key: `league_configuration:<status>:<league key>`, e.g.
`league_configuration:archive:amazing_race:37`.

The status is part of the key, so changing a league's status moves its
document to a new key (and its pages to a new URL).

Value (`ILeagueConfigurationData`):

| Field | Type | Example | Set by |
| --- | --- | --- | --- |
| `wikiPageUrl` | string | `https://en.wikipedia.org/wiki/The_Amazing_Race_37` | `https://en.wikipedia.org/wiki/` + form `wikiPageName` |
| `wikiApiUrl` | string | `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=The_Amazing_Race_37` | Derived from `wikiPageName` |
| `googleSheetUrl` | string | `https://docs.google.com/spreadsheets/d/…` | Form |
| `leagueStatus` | `"active"` \| `"archive"` | `archive` | Form. Always equals the status in the key. |
| `castPhrase` | string | `Contestants` | Form `wikiSectionHeader`; the wiki section that lists the cast |
| `preGoogleSheetsLinkText` | string | `This season's contestant data has been sourced from` | Constant on create |
| `postGoogleSheetsLinkText` | string | `which was populated using a google form.` | Constant on create |
| `competitingEntityName` | string | `team` | Form `contestantType` |
| `contestantLeagueDataKeyPrefix` | string | `amazing_race:37:*` | `<league key>:*` on create. A `SCAN` pattern, not a literal prefix. |
| `createdBy` | string, optional | `7f9c2b1e-…` | The creating user's `userId`. Missing on leagues seeded before the create page existed. |
| `parserOptions` | `ParserOptions`, optional | `{ "dayOverrides": [3, 7] }` | Set by hand only. Passed unchanged to the wiki parser. |
| `formId` | string, optional | `0b8e4d6a-…` | Planned. The league's form id, pointing at `form:<formId>`. To be set on create ([#577](https://github.com/jjm3x3/AmazingRaceFantasy/issues/577)) and removed on archive ([#579](https://github.com/jjm3x3/AmazingRaceFantasy/issues/579)). Missing on leagues without a form. |

`ParserOptions` (`app/models/ParserOptions.tsx`):

| Field | Type | Notes |
| --- | --- | --- |
| `dayOverrides` | number[], optional | Survivor only: days whose exits all leave in the same round. |

Readers and writers:

| Code | Access | How |
| --- | --- | --- |
| `getShowPages` (`app/utils/pages.tsx`), used by the homepage and nav | Read keys | `getLeagueConfigurationKeys` → `SCAN league_configuration:*` (all pages); parses status, show name and season out of each key |
| League pages: `contestants`, `scoring`, `league-standing`, `league-details`, `wiki-connection-status` | Read keys, read one | `getLeagueConfigurationKeys` in `generateStaticParams`; `getLeagueConfigurationDataOrNotFound("league_configuration:<status>:<show>:<season>")`, 404 when missing |
| Edit page `app/league/[showStatus]/[showNameAndSeason]/configuration/page.tsx` | Read one | `getLeagueConfigurationData`, 404 when missing |
| `POST /api/league` (`app/api/league/route.ts`) | Create | `writeLeagueConfigurationData` → `json.set`. Caller must be logged in and have role `showAdmin`. |
| `PUT /api/league/[leagueId]` (`app/api/league/[leagueId]/route.ts`) | Find, read, update | `getAllKeys("league_configuration:*:<leagueId>")` to find the one key whatever its status (404 if none, 409 if several); caller must equal `createdBy`; `updateLeagueConfigurationData` |
| `updateLeagueConfigurationData` | Move and write | One `MULTI`: `DEL` the old key, `json.set` `league_configuration:<new status>:<league key>` |
| `scripts/syncToDev.mjs` | Copy | Copies every `league_configuration:*` document from prod (read-only token) into the dev database |
| `scripts/readDb.mjs` | Read | Debug: scans `league_configuration:*` and reads `league_configuration:active:survivor:49` |
| `scripts/seedDb.mjs` | Write (disabled) | `_recreateLeagueConfigurationData` is kept but not called; new leagues are made through the create page. The only file-based configuration left is `app/leagueConfiguration/AmazingRace_37.js`. |

## Contestant league data

Key: `<league key>:<contestant userId>`, e.g.
`survivor:49:4E1B7C2A-93D5-4F08-B6A1-2C7E9F05D3B8`. There is no fixed prefix
naming the key space; the league key is the prefix.

One document per player per league. Value (`IContestantData`):

| Field | Type | Example | Notes |
| --- | --- | --- | --- |
| `name` | string | `Bob Bobbington` | Display name in the league. Not linked to an account. |
| `userId` | string | `4E1B7C2A-93D5-4F08-B6A1-2C7E9F05D3B8` | Also the last key segment. Seed-file contestants have uppercase UUIDs; new users get lowercase `randomUUID()`s. The seed files are legacy and will be retired. |
| `ranking` | string[] | `["Kristin Flickinger", "Sharonda Cox", …]` | The player's predicted finish order, first = predicted winner. Names must match the cast names parsed from Wikipedia. |
| `handicap` | number | `2` | Typed as required, but only `AmazingRace_36.js` sets it; elsewhere it is absent. |

Readers and writers:

| Code | Access | How |
| --- | --- | --- |
| `scoring`, `contestants`, `league-standing` pages | Read all for a league | `getContestantData(contestantLeagueDataKeyPrefix)` → `getAllKeys` with that pattern (all pages), then `json.get` per key |
| `getShowPages` | Exists check | `hasContestantData("<league key>:*")` → `SCAN`, page by page until the first match; hides the Scoring and League Standing links when no page has one. Builds the pattern from the configuration key, not from `contestantLeagueDataKeyPrefix`. |
| `scripts/seedDb.mjs` | Replace | For each league file in `app/leagueData/*.js`: find every key matching `<league key>:*` (all pages), `DEL` them all and wait for that to finish, then `json.set <league key>:<userId>` per entry in `CONTESTANT_LEAGUE_DATA`. Entries without `userId` are skipped. |

No API route writes contestant data. It comes from the Google Form →
Google Sheet → hand-edited `app/leagueData/*.js` → `npm run seed:dev` / `seed:prod`.

## Google user

Key: `user:<googleUserId>`.

Value (`GoogleUserData`):

| Field | Type | Notes |
| --- | --- | --- |
| `googleUserId` | string | Google `sub`. Same as the key suffix. |
| `userId` | string | Internal user id (`randomUUID()`). |

Readers and writers:

| Code | Access | How |
| --- | --- | --- |
| `POST /api/account` (`app/api/account/route.ts`) | Check, create | `getGoogleUser`; 409 if it exists; otherwise `writeGoogleUserDataWithId({ googleUserId, userId: randomUUID() })` |
| `POST /api/login` (`app/api/login/route.ts`) | Read | `getGoogleUser`; 404 if missing; puts `userId` in the session cookie's `sub` |
| `writeGoogleUserData` | Write | Writes `{ googleUserId }` only, without `userId`. Not called anywhere. |

## Internal user

Key: `internal_user:<userId>`.

Value (`UserData`):

| Field | Type | Notes |
| --- | --- | --- |
| `role` | string, optional | The only value the code checks is `showAdmin`. |

Readers and writers:

| Code | Access | How |
| --- | --- | --- |
| `POST /api/league` | Read | `getUser(userId)`; a missing key or a role other than `showAdmin` gets 403 |
| — | Write | Nothing in the code writes this key space. By design: there is no site admin, so roles are added to the database by hand. |

## Form (planned)

Key: `form:<form id>`, e.g. `form:0b8e4d6a-2f1c-4c7e-9a35-6d0b1e8f4a27`.

A league's form page, where players submit their rankings, is reached by
its form id rather than by the league's slug. The id is random, so the page
can't be found by guessing from the league name. This key space only maps
that id back to the league.

**The form document holds the link and nothing else.** The league
configuration stays the source of truth for everything about the league,
its form included. Do not add fields here: anything the form page needs
(show, cast, sheet, status) is read through the link from the league
configuration. A new field belongs in `ILeagueConfigurationData` instead.

Value:

| Field | Type | Example | Notes |
| --- | --- | --- | --- |
| `leagueConfigurationKey` | string | `league_configuration:active:survivor:51` | The full key of the league configuration this form serves. |

The link goes both ways: `formId` in the league configuration points here,
and `leagueConfigurationKey` points back.

- Only active leagues have a form. The form is deleted, and `formId` removed
  from the configuration, when the league is archived. So
  `leagueConfigurationKey` always names the `active` key, and the move to
  `league_configuration:archive:…` never leaves it pointing at an old key.
- `PUT /api/league/[leagueId]` keeps `formId` on other edits, because it
  spreads the stored configuration before applying the form fields.

Readers and writers (none exist yet):

| Code | Access | Issue |
| --- | --- | --- |
| `POST /api/league` | Create: `json.set form:<randomUUID()>`, set `formId` on the new configuration | [#577](https://github.com/jjm3x3/AmazingRaceFantasy/issues/577) |
| Form page | Read one: `form:<form id>`, then the configuration it names; 404 when either is missing | [#563](https://github.com/jjm3x3/AmazingRaceFantasy/issues/563), [#576](https://github.com/jjm3x3/AmazingRaceFantasy/issues/576) |
| `PUT /api/league/[leagueId]` on archive | Delete `form:<formId>`, remove `formId` from the configuration | [#579](https://github.com/jjm3x3/AmazingRaceFantasy/issues/579) |
| `GET /api/backup` | Backs it up with every other key; no change needed, since the value is JSON | — |

## Whole-database access

| Code | What it does |
| --- | --- |
| `GET /api/backup` (`app/api/backup/route.ts`), Vercel cron daily at 15:00 UTC (`vercel.json`), needs `Bearer $CRON_SECRET` | `getAllKeys("*")`, `json.get` each key, writes each to S3 (`S3_BUCKET_NAME`) as an object named exactly like the Redis key, holding the JSON. Then writes `LastTrigger.txt`. A key that can't be read is logged and skipped. |
| `scripts/seedDb.mjs` | Logs every key (`SCAN *`) after seeding. |

## Not in the database

| Data | Where |
| --- | --- |
| Session | Signed `session` cookie (JWT, `sub` = `userId`); see [session.md](session.md) |
| Display name, googleUserId on the client | `localStorage` `userName`, `googleUserId` (`app/dataSources/localStorageShim.tsx`) |
| Cast, eliminations, rounds | Parsed from Wikipedia on each request via `wikiApiUrl` |
| Seed source for contestant data | `app/leagueData/*.js` |

## Gaps in the current code

The code mostly matches this spec; these are the places it still falls short.

- **Contestant data has no key-space prefix.** Keys start with the show
  name, so they share the root namespace with `user:`, `internal_user:` and
  `league_configuration:`. A show named `user` or `league_configuration`
  would collide, and `validationPattern.leagueKey` does not stop that.
- **Status is part of the configuration key.** Changing status is a
  delete-and-write, and old URLs 404. A league can also end up under both
  statuses: `POST /api/league` does not check for the league key under the
  other status, and `PUT` then answers 409. See
  [Future work: `leagueId`](updateLeague.md#future-work-leagueid) in
  [updateLeague.md](updateLeague.md).
- **The contestant pattern comes from two places.** Pages use the stored
  `contestantLeagueDataKeyPrefix`, while `getShowPages` rebuilds
  `<league key>:*` from the configuration key. They agree today only because
  create always sets the prefix that way.
- **`handicap` is typed as required.** It is missing from most seeded
  contestants, so scoring sees `undefined`.

## Decisions

1. **Contestant user ids:** new users get lowercase `randomUUID()`s. The
   uppercase UUIDs in `app/leagueData/*.js` are legacy, and the seed files
   will be retired.
2. **Roles:** there is no site admin, so `internal_user:<userId>` documents
   (and their `role`) are added to the database by hand. No code writes them.
3. **Forms get their own key space.** A form is named by a random id in
   `form:<form id>`, not by the league key, so its page is not discoverable
   from the league ([#561](https://github.com/jjm3x3/AmazingRaceFantasy/issues/561)).
4. **The form value is JSON, not a plain string.** A plain `SET` would be
   enough to hold one key, but the backup reads every key with `json.get`
   and would skip it, and every other value is JSON. The value is a document
   with the single field `leagueConfigurationKey`.
5. **The league configuration is the source of truth.** The form document
   only links back to it and must not grow its own copy of league data.
6. **Forms exist only while a league is active.** Archiving deletes the
   form and clears `formId`, so an archived league's form can't be used.
