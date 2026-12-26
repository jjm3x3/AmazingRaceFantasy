import * as z from "zod/v4";

const validationPattern = {
    wikiPageUrl: {
        zod: z.string().regex(/^[a-zA-Z:()_0-9]+$/),
        // The parens are escaped because browsers compile the pattern attribute with the v flag,
        // where an unescaped ( or ) in a character class is a syntax error.
        string: "^[a-zA-Z:\\(\\)_0-9]+$"
    },
    createdBy: {
        zod: z.string(),
        string: "^[a-zA-Z0-9]+$"
    },
    googleSheetUrl: {
        zod: z.url({
            protocol: /^https$/,
            hostname: z.regexes.domain
        }),
        string: "^https://.*$" // eslint-disable-line no-useless-escape
    },
    leagueStatus: {
        zod: z.enum(["active","archive"]),
        string: "(active|archive)"
    },
    wikiSectionHeader: {
        zod: z.string(),
        string: "^[a-zA-Z0-9]+$"
    },
    contestantType: {
        zod: z.string(),
        string: "^[a-zA-Z0-9 ]+$"
    },
    // <showName>:<showSeason>, e.g. survivor:47. Pages and urls read the season from the part
    // after the last colon, so the key must also end with a colon and a number.
    leagueKey: {
        zod: z.string().regex(/^[a-zA-Z0-9_:]+:[0-9]+$/),
        string: "^[a-zA-Z0-9_:]+:[0-9]+$"
    },
    frontend: { // patterns for the frontend only
        showSeason: "^[0-9]{1,4}$"
    }
}

export default validationPattern;
