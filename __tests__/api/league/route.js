/**
 * @jest-environment node
 */

jest.mock("google-auth-library");
jest.mock("../../../app/dataSources/dbFetch");
jest.mock("../../../app/dataSources/googleSheets");
import * as sessionModule from "../../../app/api/session/session";
import { OAuth2Client } from "google-auth-library";
import { writeLeagueConfigurationData, getUser, getAllKeys } from "@/app/dataSources/dbFetch";
import { createLeagueSheet } from "@/app/dataSources/googleSheets";
import { POST } from "@/app/api/league/route.ts";
import { invalidJsonBodyErrorMessage, badGatewayErrorMessage } from "@/app/api/errors/messages";

let testAuthData = {}
let happyPathRequest = {}
const leagueConfigKey = "survivor:47";

const getPayloadMock = jest.fn().mockImplementation(()=> {
    return testAuthData
});

const verifyIdTokenMock = jest.fn().mockImplementation(()=> {
    return {
        getPayload: getPayloadMock
    }
});

OAuth2Client.mockImplementation(() => {
    return {
        verifyIdToken: verifyIdTokenMock
    }
});

writeLeagueConfigurationData.mockImplementation(() => {
    return () => { }
});

const ourUserId = "ourUserId67C20C65-064D-444C-9AC0-DB5E14A38863";
const validSessionCookie = { name: "session", value: "header.payload.signature" };
const createdSheet = {
    googleSheetId: "testSheetId",
    googleSheetUrl: "https://docs.google.com/spreadsheets/d/testSheetId/edit"
};

jest.mock("../../../app/api/session/session", ()=> {
    const actual = jest.requireActual("../../../app/api/session/session");
    return {
        ...actual,
        decrypt: jest.fn().mockImplementation(()=> {
            return {
                sub: ourUserId,
                ias: "",
                exp: ""
            }
        })
    }
})

beforeEach(() => {
    testAuthData = {
        sub: "googleUserId108251633753098119380xxx",
        email: "test@test.com",
        given_name: "TestFirstName",
        family_name: "TestLastName"
    };

    getUser.mockImplementation(() => {
        return Promise.resolve({
            role: "showAdmin"
        });
    });

    getAllKeys.mockImplementation(() => {
        return Promise.resolve([]);
    });

    createLeagueSheet.mockResolvedValue(createdSheet);

});

afterEach(() => {
    jest.clearAllMocks();
});

describe("POST (unit tests)", () => {
    beforeEach(()=> {
        happyPathRequest = {
            token: "testToken",
            wikiPageName: "someName",
            leagueStatus: "active",
            wikiSectionHeader: "Show Contestants",
            contestantType: "team",
            leagueKey: leagueConfigKey
        };
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it("should return 200 when conditions met", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
    });

    it("should return a 403 when auth token does not have exact right userId claim", async () => {
        // Arrange
        getUser.mockImplementation(() => {
            return Promise.resolve({
                role: "anybody"
            });
        });
        jest.spyOn(sessionModule, "decrypt").mockImplementationOnce(()=> {
            return {
                sub: "123googleTestId",
                ias: "",
                exp: ""
            }
        });
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: async () => { return { } }
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(403);
    });

    it("should return a 403 when getUser throws an exception", async () => {
        // Arrange
        getUser.mockImplementation(() => {
            return Promise.reject(new Error("Database error"));
        });
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(403);
    });

    it("should return a 400 when missing wikiPageName", async () => {
        // Aarrange
        happyPathRequest.wikiPageName = null;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(400);

        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("wikiPageName");
    });

    it("should return a 400 when wikiPageName has whitespace", async () => {
        // Aarrange
        happyPathRequest.wikiPageName = "page name with whitespace";
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(400);

        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("wikiPageName");
    });

    it("should return a 200 when wikiPageName has name like a known BB season", async () => {
        // Aarrange
        happyPathRequest.wikiPageName = "Big_Brother_26_(American_season)";
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
    });

    it.each([
        ["left out", undefined],
        ["active", "active"]
    ])("should create an active league when leagueStatus is %s", async (_description, leagueStatus) => {
        // Arrange
        if (leagueStatus === undefined) {
            delete happyPathRequest.leagueStatus;
        } else {
            happyPathRequest.leagueStatus = leagueStatus;
        }
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> validSessionCookie)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(200);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            `league_configuration:active:${happyPathRequest.leagueKey}`,
            expect.objectContaining({
                "leagueStatus": "active",
                "formId": expect.any(String)
            }));
    });

    it("should generate a different formId for each league", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> validSessionCookie)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        await POST(request);
        await POST(request);

        // Assert
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(2);
        const [firstFormId, secondFormId] = writeLeagueConfigurationData.mock.calls.map(([, config]) => config.formId);
        expect(firstFormId).toBeTruthy();
        expect(secondFormId).toBeTruthy();
        expect(firstFormId).not.toEqual(secondFormId);
    });

    it("should ignore a formId in the request body", async () => {
        // Arrange
        const requestedFormId = "client-chosen-form-id";
        happyPathRequest.formId = requestedFormId;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> validSessionCookie)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(200);
        const storedFormId = writeLeagueConfigurationData.mock.calls[0][1].formId;
        expect(storedFormId).toBeTruthy();
        expect(storedFormId).not.toEqual(requestedFormId);
    });

    it.each([
        ["archive", "archive"],
        ["an unknown status", "maybe-active"],
        ["null", null]
    ])("should return a 400 without writing when leagueStatus is %s", async (_description, leagueStatus) => {
        // Arrange
        happyPathRequest.leagueStatus = leagueStatus;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> validSessionCookie)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(400);
        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("leagueStatus");
        expect(writeLeagueConfigurationData).not.toHaveBeenCalled();
    });

    it("should return a 400 when missing wikiSectionHeader", async () => {
        // Aarrange
        happyPathRequest.wikiSectionHeader = null;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(400);

        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("wikiSectionHeader");
    });

    it("should return a 400 when missing contestantType", async () => {
        // Aarrange
        happyPathRequest.contestantType = null;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(400);

        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("contestantType");
    });

    it("should return a 400 when missing leagueKey", async () => {
        // Aarrange
        happyPathRequest.leagueKey = null;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(400);

        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("leagueKey");
    });

    it("should return a 400 when leagueKey is invalid because it has spaces", async () => {
        // Aarrange
        happyPathRequest.leagueKey = "survivor :47";
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(400);

        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("leagueKey");
    });

    it("should return a 400 when leagueKey is invalid because it has '*'", async () => {
        // Aarrange
        happyPathRequest.leagueKey = "survivor:47:*";
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(400);

        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("leagueKey");
    });

    it.each([
        ["has no colon or season", "survivor"],
        ["has an empty season", "survivor:"],
        ["has a non-numeric season", "survivor:undefined"],
        ["has a season with a trailing letter", "survivor:47a"],
        ["has a season with a leading letter", "survivor:s47"],
        ["ends with a colon after the season", "survivor:47:"],
        ["has letters after the last colon", "survivor:47:a"],
        ["is only a colon", ":"],
        ["is empty", ""],
        ["uses a hyphen instead of a colon", "survivor-47"],
        ["has a negative season", "survivor:-47"],
        ["has a decimal season", "survivor:4.7"],
        ["has a space before the season", "survivor: 47"],
        ["has a trailing space", "survivor:47 "],
        ["has a trailing newline", "survivor:47\n"],
        ["has a wildcard season", "survivor:*"],
        ["has a wildcard in the season", "survivor:4*"],
        ["has a wildcard show name", "*:47"],
        ["has nothing before the colon", ":47"],
        ["has a space in the show name", "sur vivor:47"],
        ["has non-ascii digits in the season", "survivor:\u0664\u0667"],
        ["is a number instead of a string", 47],
        ["is an array", ["survivor:47"]]
    ])("should return a 400 and not write when leagueKey %s", async (_description, invalidLeagueKey) => {
        // Arrange
        happyPathRequest.leagueKey = invalidLeagueKey;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(400);
        const rawBody = await response.body.getReader().read()
        const bodyString = new TextDecoder().decode(rawBody.value)
        expect(bodyString).toContain("leagueKey");
        expect(writeLeagueConfigurationData).not.toHaveBeenCalled();
    });

    it.each(["amazing_race:38", "big_brother:28", "survivor:1", "survivor:47:1", "some:other:prefix:47", "survivor::47"])("should accept leagueKey %s", async (validLeagueKey) => {
        // Arrange
        happyPathRequest.leagueKey = validLeagueKey;
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(200);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(`league_configuration:active:${validLeagueKey}`, expect.anything());
    });

    it("should call writeLeagueConfigurationData with expected key", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            `league_configuration:active:${happyPathRequest.leagueKey}`,
            expect.anything());
    })

    it("should look up preexisting league configurations under any status for the league key", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> validSessionCookie)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        await POST(request);

        // Assert
        expect(getAllKeys).toHaveBeenCalledTimes(1);
        expect(getAllKeys).toHaveBeenCalledWith(`league_configuration:*:${happyPathRequest.leagueKey}`);
    });

    it.each([
        ["the same status", "active"],
        ["a different status", "archive"]
    ])("should return a 409 without writing when a league with that key already exists under %s", async (_description, existingStatus) => {
        // Arrange
        getAllKeys.mockImplementation(() => {
            return Promise.resolve([`league_configuration:${existingStatus}:${happyPathRequest.leagueKey}`]);
        });
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> validSessionCookie)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(409);
        expect(writeLeagueConfigurationData).not.toHaveBeenCalled();
    });

    it("should call writeLeagueConfigurationData with a config with a wikiPageUrl", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "wikiPageUrl": `https://en.wikipedia.org/wiki/${happyPathRequest.wikiPageName}`
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a wikiApiUrl", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "wikiApiUrl": `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${happyPathRequest.wikiPageName}`,
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a googleSheetUrl", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "googleSheetUrl": createdSheet.googleSheetUrl,
            }));
    });

    it("should call writeLeagueConfigurationData with a config with an active leagueStatus", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "leagueStatus": "active",
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a castPhrase", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "castPhrase": happyPathRequest.wikiSectionHeader,
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a preGoogleSheetsLinkText", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "preGoogleSheetsLinkText": expect.anything(),
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a postGoogleSheetsLinkText", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "postGoogleSheetsLinkText": expect.anything(),
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a competingEntityName", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "competitingEntityName": happyPathRequest.contestantType,
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a contestantLeagueDataKeyPrefix", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "contestantLeagueDataKeyPrefix": `${happyPathRequest.leagueKey}:*`
            }));
    });

    it("should call writeLeagueConfigurationData with a config with a createdBy field from the session token", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response).not.toBeNull();
        expect(response.status).toEqual(200);
        expect(request.json).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledTimes(1);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                "createdBy": ourUserId
            }));
    });

    it("should ignore a googleSheetUrl in the body and store the created sheet", async () => {
        // Arrange
        happyPathRequest.googleSheetUrl = "https://some.url";
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(200);
        expect(createLeagueSheet).toHaveBeenCalledTimes(1);
        expect(createLeagueSheet).toHaveBeenCalledWith(leagueConfigKey);
        expect(writeLeagueConfigurationData).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining(createdSheet));
    });

    it("should return a 502 and store nothing when the google sheet can't be created", async () => {
        // Arrange
        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        createLeagueSheet.mockRejectedValueOnce(new Error("google is down"));
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(502);
        expect(await response.json()).toEqual({ error: badGatewayErrorMessage });
        expect(writeLeagueConfigurationData).not.toHaveBeenCalled();
        consoleErrorSpy.mockRestore();
    });

    it("should log the unused google sheet when the league can't be stored", async () => {
        // Arrange
        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        writeLeagueConfigurationData.mockRejectedValueOnce(new Error("redis is down"));
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        await expect(POST(request)).rejects.toThrow("redis is down");

        // Assert
        expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining(createdSheet.googleSheetId));
        consoleErrorSpy.mockRestore();
    });

    it("should not create a google sheet when the user is not a show admin", async () => {
        // Arrange
        getUser.mockImplementation(() => Promise.resolve({ role: "anybody" }));
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(403);
        expect(createLeagueSheet).not.toHaveBeenCalled();
    });

    it("should not create a google sheet when the body is invalid", async () => {
        // Arrange
        happyPathRequest.wikiPageName = "not a page name!";
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(400);
        expect(createLeagueSheet).not.toHaveBeenCalled();
    });

    it("should not create a google sheet when the league already exists", async () => {
        // Arrange
        getAllKeys.mockImplementation(() => Promise.resolve([`league_configuration:archive:${leagueConfigKey}`]));
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> {
                    return validSessionCookie
                })
            },
            json: jest.fn().mockImplementation(async () => {
                return happyPathRequest
            })
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(409);
        expect(createLeagueSheet).not.toHaveBeenCalled();
    });

    it("should return a 401 when POST session cookie is missing", async () => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> undefined)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(401);
        expect(sessionModule.decrypt).not.toHaveBeenCalled();
    });

    it.each([
        ["has no dots", "testToken"],
        ["has only two parts", "header.payload"],
        ["has more than three parts", "header.payload.signature.extra"],
        ["is empty", ""],
        ["is undefined", undefined]
    ])("should return a 401 without decrypting when POST session cookie value %s", async (_description, cookieValue) => {
        // Arrange
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> ({ name: "session", value: cookieValue }))
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(401);
        expect(sessionModule.decrypt).not.toHaveBeenCalled();
    });

    it("should return a 401 when POST session cookie decrypts without a sub claim", async () => {
        // Arrange
        jest.spyOn(sessionModule, "decrypt").mockImplementationOnce(()=> ({ iat: "", exp: "" }));
        const request = {
            cookies: {
                get: jest.fn().mockImplementation(()=> validSessionCookie)
            },
            json: jest.fn().mockImplementation(async () => happyPathRequest)
        };

        // Act
        const response = await POST(request);

        // Assert
        expect(response.status).toEqual(401);
    });

    describe("reading the body", () => {
        const invalidJsonRequest = (sessionCookie = validSessionCookie) => ({
            cookies: {
                get: jest.fn().mockImplementation(()=> sessionCookie)
            },
            json: jest.fn().mockImplementation(async () => {
                throw new SyntaxError("Unexpected token 'n', \"not json\" is not valid JSON");
            })
        });

        it("should return a 401 without reading the body when the session cookie is missing", async () => {
            // Arrange
            const request = invalidJsonRequest(null);

            // Act
            const response = await POST(request);

            // Assert
            expect(response.status).toEqual(401);
            expect(request.json).not.toHaveBeenCalled();
        });

        it("should return a 401 without reading the body when the session cookie has no sub claim", async () => {
            // Arrange
            jest.spyOn(sessionModule, "decrypt").mockImplementationOnce(()=> ({ iat: "", exp: "" }));
            const request = invalidJsonRequest();

            // Act
            const response = await POST(request);

            // Assert
            expect(response.status).toEqual(401);
            expect(request.json).not.toHaveBeenCalled();
        });

        it("should return a 403 without reading the body when the user is not a show admin", async () => {
            // Arrange
            getUser.mockImplementation(() => Promise.resolve({ role: "anybody" }));
            const request = invalidJsonRequest();

            // Act
            const response = await POST(request);

            // Assert
            expect(response.status).toEqual(403);
            expect(request.json).not.toHaveBeenCalled();
        });

        it("should return a 400 when the body is not valid JSON", async () => {
            // Arrange
            const request = invalidJsonRequest();

            // Act
            const response = await POST(request);

            // Assert
            expect(response.status).toEqual(400);
            expect(await response.json()).toEqual({ error: invalidJsonBodyErrorMessage });
            expect(getAllKeys).not.toHaveBeenCalled();
            expect(writeLeagueConfigurationData).not.toHaveBeenCalled();
        });
    });
});
