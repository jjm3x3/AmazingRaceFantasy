# Glossary

Terms that more than one spec uses. A spec links here instead of defining
them again, and keeps its own "Terms" section only for words that are used
in that spec alone. When a term changes, change it here.

## Leagues

| Term | Example | Notes |
| --- | --- | --- |
| show name | `big_brother` | Lowercase, words joined with `_`. One of the create form's options: `amazing_race`, `big_brother`, `survivor`. |
| show season | `28` | Digits. |
| league key | `big_brother:28` | `<show name>:<show season>`. Identifies a league today, and never changes. Validated by `validationPattern.leagueKey` (`^[a-zA-Z0-9_:]+:[0-9]+$`). |
| league id | `big_brother:28` | What the API uses to name a league. Opaque to the client: the server hands it out and the client sends it back unchanged, never building or parsing it. **Today it is the league key**; see [Future work: `leagueId`](updateLeague.md#future-work-leagueid). |
| league status | `active` / `archive` | Stored value, validated by `validationPattern.leagueStatus`. Part of the configuration key. The form shows `archive` as "Archived" (option value `archived`). |
| configuration key | `league_configuration:active:big_brother:28` | `league_configuration:<status>:<league key>`. The redis key of a league's configuration. Changes when the status changes. |
| league configuration | — | The document at a configuration key (`ILeagueConfigurationData`). The source of truth for a league; see [dataModel.md](dataModel.md#league-configuration). |
| URL slug | `big-brother-28` | League key with `_` and `:` turned into `-` (`getUrlParams`). Not stored. |
| owner | — | The user whose userId is the configuration's `createdBy`. Only the owner can update a league. |
| show admin | — | A user whose `internal_user:<userId>` has `role` `showAdmin`. Only show admins can create leagues. Roles are added to the database by hand. |

## Forms

| Term | Example | Notes |
| --- | --- | --- |
| formId | `0b8e4d6a-2f1c-4c7e-9a35-6d0b1e8f4a27` | A `randomUUID()` made when a league's form is created. Names the form's page, so it must not be derivable from the league. |
| form key | `form:0b8e4d6a-…` | `form:<formId>`. Holds `{ leagueConfigurationKey }`, the configuration key of the league it serves; see [dataModel.md](dataModel.md#form-planned). |

## Users and sessions

| Term | Example | Notes |
| --- | --- | --- |
| googleUserId | `1234567890` | Google's `sub` claim from the ID token. |
| userId | `7f9c2b1e-…` | Internal user id, a `randomUUID()` made at account creation. It is the session cookie's `sub`. |
| session cookie | `session` | Signed, httpOnly JWT cookie whose `sub` is the userId; see [session.md](session.md). |
