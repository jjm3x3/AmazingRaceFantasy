import { OAuth2Client } from "google-auth-library";

const SHEETS_API_URL = "https://sheets.googleapis.com/v4/spreadsheets";
const DRIVE_FILES_API_URL = "https://www.googleapis.com/drive/v3/files";
const REQUEST_TIMEOUT_MS = 10000;

// The tab that holds a league's rankings, one row per submission
const RANKINGS_TAB_NAME = "Rankings";
// A submission's picks start in the last column and continue to the right, one per cell.
// Whether each pick should get its own header is an open question in docs/specs/createLeague.md
const RANKINGS_HEADERS = ["Submitted At", "Name", "Ranking (first to last)"];

export interface LeagueSheet {
    googleSheetId: string
    googleSheetUrl: string
}

interface CreatedSpreadsheet {
    spreadsheetId: string
}

// Acts as the Google account that owns the league sheets. Its token only has the drive.file scope,
// so it can only reach files this app created.
function getSheetsClient(): OAuth2Client {
    const clientId = process.env.GOOGLE_SHEETS_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_SHEETS_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_SHEETS_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
        throw new Error("Unable to use Google Sheets. GOOGLE_SHEETS_CLIENT_ID, GOOGLE_SHEETS_CLIENT_SECRET and GOOGLE_SHEETS_REFRESH_TOKEN must all be set");
    }

    const client = new OAuth2Client(clientId, clientSecret);
    client.setCredentials({ refresh_token: refreshToken });
    return client;
}

// Turns a league key into a sheet title, e.g. big_brother:28 into "Big Brother 28 Rankings"
function getSheetTitle(leagueKey: string): string {
    const words = leagueKey.split(/[_:]/).filter(word => word.length > 0);
    const leagueName = words.map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
    return `${leagueName} Rankings`;
}

// Creates the sheet that collects a league's rankings, viewable by anyone with its link
export async function createLeagueSheet(leagueKey: string): Promise<LeagueSheet> {
    const client = getSheetsClient();

    const createResponse = await client.request<CreatedSpreadsheet>({
        url: SHEETS_API_URL,
        method: "POST",
        timeout: REQUEST_TIMEOUT_MS,
        data: {
            properties: { title: getSheetTitle(leagueKey) },
            sheets: [{
                properties: {
                    title: RANKINGS_TAB_NAME,
                    gridProperties: { frozenRowCount: 1 }
                },
                data: [{
                    rowData: [{
                        values: RANKINGS_HEADERS.map(header => ({
                            userEnteredValue: { stringValue: header },
                            userEnteredFormat: { textFormat: { bold: true } }
                        }))
                    }]
                }]
            }]
        }
    });
    const googleSheetId = createResponse.data.spreadsheetId;

    try {
        await client.request({
            url: `${DRIVE_FILES_API_URL}/${googleSheetId}/permissions`,
            method: "POST",
            timeout: REQUEST_TIMEOUT_MS,
            data: { type: "anyone", role: "reader" }
        });
    } catch (error) {
        console.error(`Created google sheet '${googleSheetId}' for league '${leagueKey}' but could not share it, so it is unused`);
        throw error;
    }

    return {
        googleSheetId,
        googleSheetUrl: `https://docs.google.com/spreadsheets/d/${googleSheetId}/edit`
    };
}
