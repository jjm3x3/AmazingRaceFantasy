/**
 * @jest-environment node
 */

import { getAllKeys, getContestantData, hasContestantData, updateLeagueConfigurationData, writeLeagueConfigurationData } from "@/app/dataSources/dbFetch";

const redisScanMock = jest.fn();
const redisJsonGetMock = jest.fn();
const redisJsonSetMock = jest.fn();
const redisMultiMock = jest.fn();
const txJsonSetMock = jest.fn();
const txDelMock = jest.fn();
const txExecMock = jest.fn();

jest.mock("@upstash/redis", () => {
    return {
        Redis: jest.fn().mockImplementation(() => {
            return {
                scan: redisScanMock,
                json: {
                    get: redisJsonGetMock
                }
            };
        })
    };
});

const keyPattern = "survivor:49:*";

// Each page is what SCAN returns for a cursor: [next cursor, keys]
function setupScanPages(pages) {
    redisScanMock.mockImplementation((cursor) => Promise.resolve(pages[cursor]));
}

beforeEach(() => {
    jest.resetAllMocks();
    const { Redis } = jest.requireMock("@upstash/redis");
    Redis.mockImplementation(() => ({
        scan: redisScanMock,
        json: { get: redisJsonGetMock, set: redisJsonSetMock },
        multi: redisMultiMock
    }));
    redisMultiMock.mockImplementation(() => ({ json: { set: txJsonSetMock }, del: txDelMock, exec: txExecMock }));
    redisJsonGetMock.mockImplementation((key) => Promise.resolve({ userId: key.split(":").at(-1) }));
});

describe("getAllKeys", () => {
    it("should return the keys from every page, including after an empty page", async () => {
        setupScanPages({
            "0": ["12", ["survivor:49:a"]],
            "12": ["7", []],
            "7": ["0", ["survivor:49:b"]]
        });

        const result = await getAllKeys(keyPattern);

        expect(result).toEqual(["survivor:49:a", "survivor:49:b"]);
        expect(redisScanMock.mock.calls).toEqual([
            ["0", { match: keyPattern }],
            ["12", { match: keyPattern }],
            ["7", { match: keyPattern }]
        ]);
    });

    it("should return a key once when SCAN repeats it", async () => {
        setupScanPages({
            "0": ["12", ["survivor:49:a", "survivor:49:b"]],
            "12": ["0", ["survivor:49:b", "survivor:49:c"]]
        });

        const result = await getAllKeys(keyPattern);

        expect(result).toEqual(["survivor:49:a", "survivor:49:b", "survivor:49:c"]);
    });
});

describe("getContestantData", () => {
    it("should return contestants from every page", async () => {
        setupScanPages({
            "0": ["12", ["survivor:49:a"]],
            "12": ["0", ["survivor:49:b"]]
        });

        const result = await getContestantData(keyPattern);

        expect(result).toEqual([{ userId: "a" }, { userId: "b" }]);
        expect(redisScanMock).toHaveBeenCalledWith("0", { match: keyPattern });
        expect(redisScanMock).toHaveBeenCalledWith("12", { match: keyPattern });
    });

    it("should return a contestant once when SCAN repeats their key", async () => {
        setupScanPages({
            "0": ["12", ["survivor:49:a"]],
            "12": ["0", ["survivor:49:a"]]
        });

        const result = await getContestantData(keyPattern);

        expect(result).toEqual([{ userId: "a" }]);
    });

    it("should skip a key that no longer has a value", async () => {
        setupScanPages({ "0": ["0", ["survivor:49:a", "survivor:49:b"]] });
        redisJsonGetMock.mockImplementation((key) => Promise.resolve(key === "survivor:49:a" ? null : { userId: "b" }));

        const result = await getContestantData(keyPattern);

        expect(result).toEqual([{ userId: "b" }]);
    });

    it("should throw when the key prefix is undefined", async () => {
        await expect(getContestantData(undefined)).rejects.toThrow("Unable to getContestantData");
        expect(redisScanMock).not.toHaveBeenCalled();
    });
});

describe("hasContestantData", () => {
    it("should return true when the first match is on a later page", async () => {
        setupScanPages({
            "0": ["12", []],
            "12": ["0", ["survivor:49:a"]]
        });

        expect(await hasContestantData(keyPattern)).toBe(true);
        expect(redisScanMock).toHaveBeenLastCalledWith("12", { match: keyPattern });
    });

    it("should stop scanning once it finds a match", async () => {
        setupScanPages({
            "0": ["12", ["survivor:49:a"]],
            "12": ["0", ["survivor:49:b"]]
        });

        expect(await hasContestantData(keyPattern)).toBe(true);
        expect(redisScanMock).toHaveBeenCalledTimes(1);
    });

    it("should return false only after every page is empty", async () => {
        setupScanPages({
            "0": ["12", []],
            "12": ["0", []]
        });

        expect(await hasContestantData(keyPattern)).toBe(false);
        expect(redisScanMock).toHaveBeenCalledTimes(2);
    });

    it("should throw when the key prefix is undefined", async () => {
        await expect(hasContestantData(undefined)).rejects.toThrow();
        expect(redisScanMock).not.toHaveBeenCalled();
    });
});

describe("writeLeagueConfigurationData", () => {
    const leagueConfigurationKey = "league_configuration:active:survivor:51";
    const formId = "some-form-id";

    function expectNothingWritten() {
        expect(redisMultiMock).not.toHaveBeenCalled();
        expect(txExecMock).not.toHaveBeenCalled();
        expect(redisJsonSetMock).not.toHaveBeenCalled();
    }

    it("should write the configuration and its form in one transaction", async () => {
        const leagueConfiguration = { leagueStatus: "active", formId };

        await writeLeagueConfigurationData(leagueConfigurationKey, leagueConfiguration);

        expect(redisMultiMock).toHaveBeenCalledTimes(1);
        const writes = txJsonSetMock.mock.calls.map(([key, path, value]) => [key, path, JSON.parse(value)]);
        expect(writes).toEqual([
            [leagueConfigurationKey, "$", leagueConfiguration],
            [`form:${formId}`, "$", { leagueConfigurationKey }]
        ]);
        expect(txExecMock).toHaveBeenCalledTimes(1);
        expect(txExecMock.mock.invocationCallOrder[0]).toBeGreaterThan(txJsonSetMock.mock.invocationCallOrder[1]);
        expect(redisJsonSetMock).not.toHaveBeenCalled();
    });

    it("should reject when the transaction fails", async () => {
        txExecMock.mockRejectedValue(new Error("transaction failed"));

        await expect(writeLeagueConfigurationData(leagueConfigurationKey, { formId })).rejects.toThrow("transaction failed");
    });

    it.each([
        ["missing", {}],
        ["empty", { formId: "" }]
    ])("should throw without writing when formId is %s", async (_description, leagueConfiguration) => {
        await expect(writeLeagueConfigurationData(leagueConfigurationKey, leagueConfiguration)).rejects.toThrow("formId");
        expectNothingWritten();
    });

    it("should throw without writing when the key or configuration is undefined", async () => {
        await expect(writeLeagueConfigurationData(undefined, { formId })).rejects.toThrow("leagueConfigurationKey");
        await expect(writeLeagueConfigurationData(leagueConfigurationKey, undefined)).rejects.toThrow("leagueConfiguration");
        expectNothingWritten();
    });
});

describe("updateLeagueConfigurationData", () => {
    const activeKey = "league_configuration:active:survivor:51";
    const archiveKey = "league_configuration:archive:survivor:51";
    const formId = "some-form-id";
    const formKey = `form:${formId}`;

    function getWrites() {
        return txJsonSetMock.mock.calls.map(([key, path, value]) => [key, path, JSON.parse(value)]);
    }

    function getDeletedKeys() {
        return txDelMock.mock.calls.flat();
    }

    it("should delete the form and remove formId in the same transaction when archiving", async () => {
        await updateLeagueConfigurationData(activeKey, { leagueStatus: "archive", castPhrase: "Cast", formId });

        expect(redisMultiMock).toHaveBeenCalledTimes(1);
        expect(getWrites()).toEqual([[archiveKey, "$", { leagueStatus: "archive", castPhrase: "Cast" }]]);
        expect(getDeletedKeys()).toEqual([activeKey, formKey]);
        expect(txExecMock).toHaveBeenCalledTimes(1);
        expect(txExecMock.mock.invocationCallOrder[0]).toBeGreaterThan(txDelMock.mock.invocationCallOrder[1]);
    });

    it("should delete a form left behind on a league that is already archived", async () => {
        await updateLeagueConfigurationData(archiveKey, { leagueStatus: "archive", formId });

        expect(getWrites()).toEqual([[archiveKey, "$", { leagueStatus: "archive" }]]);
        expect(getDeletedKeys()).toEqual([archiveKey, formKey]);
    });

    it("should only move the configuration when archiving a league without a form", async () => {
        await updateLeagueConfigurationData(activeKey, { leagueStatus: "archive" });

        expect(getWrites()).toEqual([[archiveKey, "$", { leagueStatus: "archive" }]]);
        expect(getDeletedKeys()).toEqual([activeKey]);
    });

    it("should keep the form and formId when the league stays active", async () => {
        await updateLeagueConfigurationData(activeKey, { leagueStatus: "active", formId });

        expect(getWrites()).toEqual([[activeKey, "$", { leagueStatus: "active", formId }]]);
        expect(getDeletedKeys()).toEqual([activeKey]);
    });

    it("should not change the configuration it is given", async () => {
        const leagueConfiguration = { leagueStatus: "archive", formId };

        await updateLeagueConfigurationData(activeKey, leagueConfiguration);

        expect(leagueConfiguration).toEqual({ leagueStatus: "archive", formId });
    });

    it("should reject when the transaction fails", async () => {
        txExecMock.mockRejectedValue(new Error("transaction failed"));

        await expect(updateLeagueConfigurationData(activeKey, { leagueStatus: "archive", formId })).rejects.toThrow("transaction failed");
    });
});
