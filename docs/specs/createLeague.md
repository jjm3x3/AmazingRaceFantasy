# Spec: Create League

Issue: [#577 Create form and mutually link it to the league_configuration on league creation](https://github.com/jjm3x3/AmazingRaceFantasy/issues/577)
(from [#561](https://github.com/jjm3x3/AmazingRaceFantasy/issues/561#issuecomment-7252315365)),
[#578 Create a google sheet on league creation](https://github.com/jjm3x3/AmazingRaceFantasy/issues/578)

This is the **target** behavior of the create league feature: a page where a
show admin fills in a new league's configuration and saves it. Most of it
describes what the code does today. Two things change:

- Leagues are always created active. The create form no longer asks for a
  status, and the endpoint rejects `archive`.
- Creating a league also creates its form (`form:<formId>`), and the league
  and form point at each other (#577).

The choices made along the way are collected under "Decisions" at the end.

For the update flow see [updateLeague.md](updateLeague.md). For the key
spaces, including the form key space, see [dataModel.md](dataModel.md).

## Parts

| Part | Location |
| --- | --- |
| Create page | `app/league/configuration/page.tsx` |
| Form | Shared with the edit page, `app/league/configuration/form/form.tsx` |
| Create endpoint | `POST /api/league`, `app/api/league/route.ts` |
| Storage | `writeLeagueConfigurationData` in [dbFetch.tsx](../../app/dataSources/dbFetch.tsx) |
| Google Sheet | `createLeagueSheet` in [googleSheets.tsx](../../app/dataSources/googleSheets.tsx) |
| Entry point | None. The page is reached by its URL, `/league/configuration`. |

## Terms

See [glossary.md](glossary.md) for league key, league id, league status,
configuration key, URL slug, formId and form key.

## Create page

URL: `/league/configuration`.

- Heading "League Creation", then the form in create mode.
- Anyone can open the page; it does not read the session. Only a logged-in
  user with role `showAdmin` can save, which the endpoint enforces.

## Form

The form in create mode (no `league` prop):

| Field | Control | Validation (`validationPattern`) | Sent as |
| --- | --- | --- | --- |
| Wikipedia Page Name | text, required | `wikiPageUrl` | `wikiPageName` |
| Wiki Section Header | text, required | `wikiSectionHeader` | `wikiSectionHeader` |
| Show Name | select: `amazing_race`, `big_brother`, `survivor` | — | `showName`, and part of `leagueKey` |
| Show Season | text, required | `frontend.showSeason` (1–4 digits) | `showSeason`, and part of `leagueKey` |
| Contestant Type | text, required | `contestantType` | `contestantType` |

- **New:** no League Status field. The select is shown only in edit mode,
  and the create body has no `leagueStatus`; new leagues are always active.
- No Google Sheets Url field. The app creates the sheet.
- Starts empty with submit ("Create League") disabled. Submit is disabled
  while any field is invalid, and while a request is being sent, so a second
  click can't create a second sheet.
- The body is every field above plus `leagueKey` = `<showName>:<showSeason>`.
  The endpoint ignores `showName` and `showSeason`.
- Sends `POST /api/league`. On success (`message` is `"posted"`), goes to `/`.
- Errors show above the form, and submit is disabled until a field changes:

| Status | Message |
| --- | --- |
| 401 | `UNAUTHENTICATED_ERROR_MESSAGE` |
| 403 | `UNAUTHORIZED_ERROR_MESSAGE` |
| 409 | `LEAGUE_ALREADY_EXISTS_ERROR_MESSAGE` |
| anything else | `GENERIC_FORM_ERROR_MESSAGE` |

The form does not show the formId; see "Out of scope".

## Create endpoint: `POST /api/league`

### Request

- Cookie: `session`.
- Body (JSON), every field required except `leagueStatus`:

| Field | Validation |
| --- | --- |
| `wikiPageName` | `validationPattern.wikiPageUrl` |
| `wikiSectionHeader` | `validationPattern.wikiSectionHeader` |
| `contestantType` | `validationPattern.contestantType` |
| `leagueStatus` | **New:** optional. If sent, must be `active` (`z.literal("active")` in the create schema), so `archive` gets a 400 naming `leagueStatus`. Update keeps using `validationPattern.leagueStatus`. |
| `leagueKey` | `validationPattern.leagueKey` (a valid [league key](glossary.md#leagues)), so `*` and other redis glob characters are rejected before any lookup |

- Other body fields (`showName`, `showSeason`, `createdBy`, `formId`,
  `googleSheetUrl`, `googleSheetId`, `parserOptions`, …) are ignored. The
  client can't choose a league's owner, its formId or its sheet.

### Checks, in order

The first one that fails decides the response. The body is read only after
the auth checks (1–3) pass, so a caller who isn't allowed in gets a 401 or
403 whatever they send:

| # | Check | Response |
| --- | --- | --- |
| 1 | `session` cookie present and a well-formed JWT | 401 |
| 2 | Cookie decrypts and has a `sub` (user id) | 401 |
| 3 | `internal_user:<sub>` exists and its `role` is `showAdmin` | 403 |
| 4 | Body is JSON | 400, `request body is not valid JSON` |
| 5 | Body passes validation | 400, naming the first bad property (`parsingErrorResponse`) |
| 6 | No key matches `league_configuration:*:<leagueKey>`, under any status | 409 |
| 7 | The league's Google Sheet is created and shared | 502 |

### Google Sheet: `createLeagueSheet(leagueKey)`

Runs after every other check passes and before anything is stored, so a
league is never stored without its sheet.

1. Creates a spreadsheet titled after the league, e.g. "Big Brother 28
   Rankings", with one tab, `Rankings`, and a bold, frozen header row:
   `Submitted At`, `Name`, `Ranking (first to last)`. Picks start in the last
   column and continue to the right, one per cell.
2. Shares it so anyone with the link can view it but not edit it. The Scoring
   page links to it.

It returns `{ googleSheetId, googleSheetUrl }`. If either step fails, the
endpoint answers 502 and stores nothing.

The app acts as one Google account, which owns every sheet, using
`GOOGLE_SHEETS_CLIENT_ID`, `GOOGLE_SHEETS_CLIENT_SECRET` and
`GOOGLE_SHEETS_REFRESH_TOKEN` (setup in the [README](../../README.md#google-sheets)).
Its only scope is `drive.file`, so it can reach the files it created and
nothing else in that account.

### Write

Builds the configuration:

| Field | Value |
| --- | --- |
| `wikiPageUrl` | `https://en.wikipedia.org/wiki/<wikiPageName>` |
| `wikiApiUrl` | `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=<wikiPageName>` |
| `googleSheetUrl` | The created sheet's URL. |
| `googleSheetId` | The created sheet's id. |
| `leagueStatus` | `active` |
| `castPhrase` | `wikiSectionHeader` |
| `preGoogleSheetsLinkText` | `This season's contestant data has been sourced from` |
| `postGoogleSheetsLinkText` | `which was populated using a google form.` |
| `competitingEntityName` | `contestantType` |
| `contestantLeagueDataKeyPrefix` | `<leagueKey>:*` |
| `createdBy` | the session's `sub` |
| `formId` | **New.** A fresh `randomUUID()`. |
| `parserOptions` | Not set. Added by hand when a season needs it. |

The configuration key is `league_configuration:active:<leagueKey>`.

**New:** the endpoint also creates the league's form:

| Key | Value |
| --- | --- |
| `form:<formId>` | `{ "leagueConfigurationKey": "league_configuration:active:<leagueKey>" }` |

So the link goes both ways: the configuration's `formId` names the form key,
and the form's `leagueConfigurationKey` names the configuration key.

### Storage: `writeLeagueConfigurationData(key, config)`

Writes the configuration and its form in **one transaction** (`MULTI` /
`EXEC`, as `updateLeagueConfigurationData` does):

- `json.set <key> $ <config>`
- `json.set form:<config.formId> $ { "leagueConfigurationKey": <key> }`

It throws, writing nothing, when `config.formId` is missing, the same way it
already throws for a missing key or configuration.

Either both keys are written or neither is, so a league never exists without
the form its `formId` names, and a form never points at a missing league.

The form value is a RedisJSON document like every other value, so
`GET /api/backup` picks it up with no change.

### Response

`200 {"message": "posted"}`. Errors are `{"error": "<message>"}` with the
status from the checks table.

The formId is not returned. Nothing reads it yet; the form page issues
([#563](https://github.com/jjm3x3/AmazingRaceFantasy/issues/563),
[#576](https://github.com/jjm3x3/AmazingRaceFantasy/issues/576)) decide how
the owner finds the form's URL.

## Tests

Endpoint (`__tests__/api/league/route.js`, `POST (unit tests)`), on top of
the existing cases:
- `writeLeagueConfigurationData` gets the key
  `league_configuration:active:<leagueKey>` and a config with
  `leagueStatus: "active"` and a `formId`, whether `leagueStatus` is
  left out or sent as `active`.
- `leagueStatus: "archive"` (or any other value) gets a 400 naming
  `leagueStatus`, and nothing is written.
- Two creates get different formIds.
- A `formId` in the request body is ignored (the stored one is generated).
- 401 and 403 responses don't read the body; a body that isn't JSON gets a
  400 once the caller is allowed in.

- The created sheet's id and URL are stored, and a `googleSheetUrl` in the
  body is ignored.
- No sheet is created on a 400, 403 or 409. A failed sheet gets a 502 and
  nothing is written.

Google Sheets (`__tests__/dataSources/googleSheets.js`, Google mocked):
- Credentials, title, tab, header row and view-only sharing; throws when a
  credential is missing or either request fails.

Storage (`__tests__/dataSources/dbFetch.js`):
- With `formId`: one transaction holding the configuration `json.set` and the
  `form:<formId>` `json.set`, whose value is
  `{ leagueConfigurationKey: <key> }`.
- Without `formId`: throws, and nothing is written.

Form (`__tests__/components/form.js`, `LeagueConfigurationForm`):
- Create mode has no League Status field, and its `POST` body has no
  `leagueStatus`. This replaces the create-mode test that picks "Archived".
- Create mode has no Google Sheets Url field, and can't be submitted twice.
- Edit mode still shows the select and sends `archived` as `archive`.

Unit tests only, against mocks; no new fixtures.

## Out of scope

- Writing submitted rankings to the sheet
  ([#610](https://github.com/jjm3x3/AmazingRaceFantasy/issues/610)). It
  finds the sheet through the form's league and its `googleSheetId`, and
  should write values as plain text (`valueInputOption=RAW`), so a submitted
  name can't run as a formula.
- Creating sheets for leagues that already exist.
- The form page and how the owner finds its URL (#563, #576).
- Deleting the form and clearing `formId` when a league is archived (#579);
  see [updateLeague.md](updateLeague.md#write).
- Giving existing active leagues a form. They have no `formId` until someone
  backfills one; that is its own issue if it's needed.
- A link to the create page from the nav or homepage.
- Changing where the client goes after creating (still `/`).

## Known gaps (not changed here)

- **A failed create can leave an unused sheet.** This happens when sharing
  the sheet or storing the league fails after the sheet is created. Its id is
  logged, and it can be deleted by hand.
- **The 409 check and the write are separate steps.** Two creates for the
  same league key at the same moment can both pass the check. The transaction
  above makes each create all-or-nothing, but it doesn't make the check and
  write atomic. This is unlikely while only show admins create leagues, and
  goes away with a real `leagueId`
  ([updateLeague.md](updateLeague.md#future-work-leagueid)).

## Open questions

- **Should the sheet have a column per pick (`1st`, `2nd`, …)?** The league's
  Wikipedia page and section are known when the sheet is created, so the app
  could read the cast and size the header row to match. The sheet would be
  easier to read, but creating a league would then depend on Wikipedia, and
  we'd have to decide what happens when the cast isn't listed yet or changes
  later. Best settled by
  [#610](https://github.com/jjm3x3/AmazingRaceFantasy/issues/610), which
  writes the picks. Until then, one header covers all of them.

## Decisions

1. **Leagues are always created active.** The create request drops
   `leagueStatus`: the form doesn't ask for it, and the endpoint accepts it
   only as `active`, rejecting `archive` with a 400 rather than quietly
   changing it. A league is archived later through update. So every created
   league gets a form, matching "forms exist only while a league is active"
   in [dataModel.md](dataModel.md#decisions). Only the create schema changes;
   `validationPattern.leagueStatus` stays shared with update.
2. **One transaction for both keys.** `writeLeagueConfigurationData` writes
   the configuration and the form together, so the link between them can't
   be left half-made.
3. **Storage, not the route, writes the form.** The route generates the
   formId and puts it on the configuration. `writeLeagueConfigurationData`
   writes the form key from it, so the route still makes one storage call.
4. **The formId is server-generated.** `randomUUID()` in the route; any
   `formId` the client sends is ignored.
5. **The response doesn't return the formId yet.** It's added when the form
   page work needs it.
6. **A real Google account owns the sheets, not a service account.** Service
   accounts [can't own files](https://developers.google.com/workspace/drive/api/guides/handle-errors),
   and shared drives need a paid Workspace plan.
7. **Anyone with the link can view a sheet.** That is how the hand-made
   sheets work. Because sheets are public, they hold no user ids.
8. **The sheet is created before the league is stored.** An unused sheet is
   harmless; a league without one couldn't collect rankings.
