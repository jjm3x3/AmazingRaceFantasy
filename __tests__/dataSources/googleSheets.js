/**
 * @jest-environment node
 */

jest.mock("google-auth-library");
import { OAuth2Client } from "google-auth-library";
import { createLeagueSheet } from "@/app/dataSources/googleSheets";

const googleSheetId = "testSheetId";
const credentialNames = ["GOOGLE_SHEETS_CLIENT_ID", "GOOGLE_SHEETS_CLIENT_SECRET", "GOOGLE_SHEETS_REFRESH_TOKEN"];
const originalEnv = process.env;

const setCredentialsMock = jest.fn();
const requestMock = jest.fn();

beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
        ...originalEnv,
        GOOGLE_SHEETS_CLIENT_ID: "testClientId",
        GOOGLE_SHEETS_CLIENT_SECRET: "testClientSecret",
        GOOGLE_SHEETS_REFRESH_TOKEN: "testRefreshToken"
    };
    OAuth2Client.mockImplementation(() => ({ setCredentials: setCredentialsMock, request: requestMock }));
    requestMock.mockReset();
    requestMock.mockResolvedValue({ data: { spreadsheetId: googleSheetId } });
});

afterAll(() => {
    process.env = originalEnv;
});

describe("createLeagueSheet", () => {
    it("should sign in with the configured credentials", async () => {
        await createLeagueSheet("survivor:51");

        expect(OAuth2Client).toHaveBeenCalledWith("testClientId", "testClientSecret");
        expect(setCredentialsMock).toHaveBeenCalledWith({ refresh_token: "testRefreshToken" });
    });

    it.each([
        ["survivor:51", "Survivor 51 Rankings"],
        ["big_brother:28", "Big Brother 28 Rankings"],
        ["amazing_race:39", "Amazing Race 39 Rankings"]
    ])("should create a sheet for %s titled %s", async (leagueKey, expectedTitle) => {
        await createLeagueSheet(leagueKey);

        const createRequest = requestMock.mock.calls[0][0];
        expect(createRequest.url).toEqual("https://sheets.googleapis.com/v4/spreadsheets");
        expect(createRequest.method).toEqual("POST");
        expect(createRequest.data.properties.title).toEqual(expectedTitle);
    });

    it("should create a Rankings tab that starts with a header row", async () => {
        await createLeagueSheet("survivor:51");

        const [tab] = requestMock.mock.calls[0][0].data.sheets;
        const headers = tab.data[0].rowData[0].values.map(cell => cell.userEnteredValue.stringValue);
        expect(tab.properties.title).toEqual("Rankings");
        // Which columns there are is free to change, so only check that the frozen row labels them
        expect(tab.properties.gridProperties.frozenRowCount).toEqual(1);
        expect(headers.length).toBeGreaterThan(0);
        headers.forEach(header => expect(header).toMatch(/\S/));
    });

    it("should let anyone with the link view the sheet, but not edit it", async () => {
        await createLeagueSheet("survivor:51");

        expect(requestMock).toHaveBeenCalledTimes(2);
        expect(requestMock).toHaveBeenLastCalledWith(expect.objectContaining({
            url: `https://www.googleapis.com/drive/v3/files/${googleSheetId}/permissions`,
            method: "POST",
            data: { type: "anyone", role: "reader" }
        }));
    });

    it("should return the sheet's id and url", async () => {
        const sheet = await createLeagueSheet("survivor:51");

        expect(sheet).toEqual({
            googleSheetId,
            googleSheetUrl: `https://docs.google.com/spreadsheets/d/${googleSheetId}/edit`
        });
    });

    it.each(credentialNames)("should throw without calling google when %s is missing", async (credentialName) => {
        delete process.env[credentialName];

        await expect(createLeagueSheet("survivor:51")).rejects.toThrow(credentialName);
        expect(requestMock).not.toHaveBeenCalled();
    });

    it("should throw without sharing when the sheet can't be created", async () => {
        requestMock.mockRejectedValueOnce(new Error("quota exceeded"));

        await expect(createLeagueSheet("survivor:51")).rejects.toThrow("quota exceeded");
        expect(requestMock).toHaveBeenCalledTimes(1);
    });

    it("should throw and log the unused sheet when it can't be shared", async () => {
        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        requestMock
            .mockResolvedValueOnce({ data: { spreadsheetId: googleSheetId } })
            .mockRejectedValueOnce(new Error("sharing not allowed"));

        await expect(createLeagueSheet("survivor:51")).rejects.toThrow("sharing not allowed");
        expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining(googleSheetId));
        consoleErrorSpy.mockRestore();
    });
});
