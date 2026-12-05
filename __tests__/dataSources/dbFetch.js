/**
 * @jest-environment node
 */

import { getAllKeys, getContestantData, hasContestantData } from "@/app/dataSources/dbFetch";

const redisScanMock = jest.fn();
const redisJsonGetMock = jest.fn();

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
    Redis.mockImplementation(() => ({ scan: redisScanMock, json: { get: redisJsonGetMock } }));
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
