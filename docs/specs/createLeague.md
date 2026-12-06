# Spec: Create League

Issue: [#577 Create form and mutually link it to the league_configuration on league creation](https://github.com/jjm3x3/AmazingRaceFantasy/issues/577)
(from [#561](https://github.com/jjm3x3/AmazingRaceFantasy/issues/561#issuecomment-7252315365))

This is the **target** behavior of the create league feature: a page where a
show admin fills in a new league's configuration and saves it. Most of it
describes what the code does today. The change #577 adds is that creating an
active league also creates its form (`form:<formId>`), and the league and
form point at each other. The choices made along the way are collected under
"Decisions" at the end.

For the update flow see [updateLeague.md](updateLeague.md). For the key
spaces, including the form key space, see [dataModel.md](dataModel.md).

## Parts

| Part | Location |
| --- | --- |
| Create page | `app/league/configuration/page.tsx` |
| Form | Shared with the edit page, `app/league/configuration/form/form.tsx` |
| Create endpoint | `POST /api/league`, `app/api/league/route.ts` |
| Storage | `writeLeagueConfigurationData` in [dbFetch.tsx](../../app/dataSources/dbFetch.tsx) |
| Entry point | None. The page is reached by its URL, `/league/configuration`. |

## Terms

Same as [updateLeague.md](updateLeague.md#terms) (league key, league id,
league status, configuration key, URL slug), plus:

| Term | Example | Notes |
| --- | --- | --- |
| formId | `0b8e4d6a-2f1c-4c7e-9a35-6d0b1e8f4a27` | A `randomUUID()` made by `POST /api/league`. Names the league's form page, so it must not be derivable from the league. |
| form key | `form:0b8e4d6a-…` | `form:<formId>`. Holds `{ leagueConfigurationKey }`. |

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
| League Status | select: Active, Archived | — | `leagueStatus`, with `archived` turned into `archive` |
| Google Sheets Url | text, required | `googleSheetUrl` | `googleSheetUrl` |

- Starts empty with submit ("Create League") disabled. Submit is disabled
  while any field is invalid.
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

The form does not change for #577. It does not show the formId; see
"Out of scope".

## Create endpoint: `POST /api/league`

### Request

- Cookie: `session`.
- Body (JSON), every field required:

| Field | Validation |
| --- | --- |
| `wikiPageName` | `validationPattern.wikiPageUrl` |
| `wikiSectionHeader` | `validationPattern.wikiSectionHeader` |
| `contestantType` | `validationPattern.contestantType` |
| `leagueStatus` | `validationPattern.leagueStatus` |
| `googleSheetUrl` | `validationPattern.googleSheetUrl` |
| `leagueKey` | `validationPattern.leagueKey` (`^[a-zA-Z0-9_:]+:[0-9]+$`), so `*` and other redis glob characters are rejected before any lookup |

- Other body fields (`showName`, `showSeason`, `createdBy`, `formId`,
  `parserOptions`, …) are ignored. The client can't choose a league's owner
  or its formId.

### Checks, in order

The first one that fails decides the response:

| # | Check | Response |
| --- | --- | --- |
| 1 | `session` cookie present and a well-formed JWT | 401 |
| 2 | Cookie decrypts and has a `sub` (user id) | 401 |
| 3 | `internal_user:<sub>` exists and its `role` is `showAdmin` | 403 |
| 4 | Body passes validation | 400, naming the first bad property (`parsingErrorResponse`) |
| 5 | No key matches `league_configuration:*:<leagueKey>`, under any status | 409 |

### Write

Builds the configuration:

| Field | Value |
| --- | --- |
| `wikiPageUrl` | `https://en.wikipedia.org/wiki/<wikiPageName>` |
| `wikiApiUrl` | `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=<wikiPageName>` |
| `googleSheetUrl` | `googleSheetUrl` |
| `leagueStatus` | `leagueStatus` |
| `castPhrase` | `wikiSectionHeader` |
| `preGoogleSheetsLinkText` | `This season's contestant data has been sourced from` |
| `postGoogleSheetsLinkText` | `which was populated using a google form.` |
| `competitingEntityName` | `contestantType` |
| `contestantLeagueDataKeyPrefix` | `<leagueKey>:*` |
| `createdBy` | the session's `sub` |
| `formId` | **New.** A fresh `randomUUID()` when `leagueStatus` is `active`. Not set (not written as `null`) when it is `archive`. |
| `parserOptions` | Not set. Added by hand when a season needs it. |

The configuration key is `league_configuration:<leagueStatus>:<leagueKey>`.

**New:** when the league is active, the endpoint also creates its form:

| Key | Value |
| --- | --- |
| `form:<formId>` | `{ "leagueConfigurationKey": "league_configuration:active:<leagueKey>" }` |

So the link goes both ways: the configuration's `formId` names the form key,
and the form's `leagueConfigurationKey` names the configuration key.

An archived league gets no form and no `formId`, because only active leagues
have a form ([dataModel.md](dataModel.md#form-planned)).

### Storage: `writeLeagueConfigurationData(key, config)`

Writes the configuration, and the form when there is one, in **one
transaction** (`MULTI` / `EXEC`, as `updateLeagueConfigurationData` does):

- `json.set <key> $ <config>`
- if `config.formId` is set: `json.set form:<config.formId> $ { "leagueConfigurationKey": <key> }`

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
- Active league: `writeLeagueConfigurationData` gets a config whose `formId`
  is a UUID.
- Archived league: the config has no `formId` property.
- Two creates get different formIds.
- A `formId` in the request body is ignored (the stored one is generated).

Storage (`__tests__/dataSources/dbFetch.js`):
- With `formId`: one transaction holding the configuration `json.set` and the
  `form:<formId>` `json.set`, whose value is
  `{ leagueConfigurationKey: <key> }`.
- Without `formId`: the transaction holds only the configuration write.

Unit tests only, against mocks; no new fixtures.

## Out of scope

- The form page and how the owner finds its URL (#563, #576).
- Deleting the form and clearing `formId` when a league is archived (#579).
- Giving existing active leagues a form. They have no `formId` until someone
  backfills one; that is its own issue if it's needed.
- A link to the create page from the nav or homepage.
- Changing where the client goes after creating (still `/`).

## Known gaps (not changed here)

- **The 409 check and the write are separate steps.** Two creates for the
  same league key at the same moment can both pass the check. The transaction
  above makes each create all-or-nothing, but it doesn't make the check and
  write atomic. This is unlikely while only show admins create leagues, and
  goes away with a real `leagueId`
  ([updateLeague.md](updateLeague.md#future-work-leagueid)).
- **The body is parsed before the auth checks.** A request whose body isn't
  JSON throws, and the request gets a 500 instead of a 401 or 400.

## Decisions

1. **Archived leagues get no form.** Creating a league as `archive` writes
   no `form:` key and no `formId`, matching "forms exist only while a league
   is active" in [dataModel.md](dataModel.md#decisions).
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
