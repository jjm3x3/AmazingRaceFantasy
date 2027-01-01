import { Redis } from "@upstash/redis"
import ParserOptions from "@/app/models/ParserOptions"

export interface IContestantData {
    name: string
    userId: string
    ranking: string[]
    handicap: number
}

export interface ILeagueConfigurationData {
    wikiPageUrl: string,
    wikiApiUrl: string,
    googleSheetUrl: string,
    // Set only when the app created the league's sheet; older leagues link to one made by hand
    googleSheetId?: string,
    leagueStatus: string,
    castPhrase: string,
    preGoogleSheetsLinkText: string,
    postGoogleSheetsLinkText: string,
    competitingEntityName: string,
    contestantLeagueDataKeyPrefix: string,
    createdBy?: string,
    parserOptions?: ParserOptions,
    // Id of this league's form, stored at `form:<formId>`; missing when the league has no form
    formId?: string
}

// Only links a form back to its league; everything else about the league stays in ILeagueConfigurationData
export interface IFormData {
    leagueConfigurationKey: string
}

export interface GoogleUserData {
    googleUserId: string
    userId: string
}

export interface UserData {
    role?: string
}

export async function getContestantData(keyPrefix: string): Promise<IContestantData[]> {

    if (keyPrefix === undefined) {
        throw new Error("Unable to getContestantData. Provided param 'keySpace' is undefined but must have a value\"");
    }

    const redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    })

    const userLeagueKeys = await getAllKeys(keyPrefix);
    const userList = []
    for (let i = 0; i < userLeagueKeys.length; i++) {
        const userData: IContestantData | null = await redis.json.get(userLeagueKeys[i])
        if (userData !== null) {
            userList.push(userData);
        }
    }

    return userList
}

export async function hasContestantData(keyPrefix:string): Promise<boolean>  {
    if (keyPrefix === undefined) {
        throw new Error("Unable to getContestantData. Provided param 'keySpace' is undefined but must have a value\"");
    }
    const redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    });

    // A page can be empty even when later pages have matches, so only a "0" cursor means there are none.
    // This runs for every league in the nav, so stop at the first match instead of using getAllKeys.
    let cursor = "0";
    do {
        const [nextCursor, keys] = await redis.scan(cursor, {match: keyPrefix});
        if (keys.length > 0) {
            return true;
        }
        cursor = nextCursor;
    } while (cursor !== "0");

    return false;
}

export async function getLeagueConfigurationKeys(): Promise<string[]> {
    const leagueConfigurationKeys = await getAllKeys("league_configuration:*")

    if(leagueConfigurationKeys !== null){
        return leagueConfigurationKeys;
    } else {
        throw new Error("There are no league configurations in the database");
    }
}

// Creates a league's configuration together with the form its formId names
export async function writeLeagueConfigurationData(leagueConfigurationKey: string, leagueConfiguration: ILeagueConfigurationData): Promise<void> {

    if (leagueConfigurationKey === undefined) {
        throw new Error("Unable to writeLeagueConfigurationData. Provided param 'leagueConfigurationKey' is undefined but must have a value\"");
    };
    if (leagueConfiguration === undefined) {
        throw new Error("Unable to writeLeagueConfigurationData. Provided param 'leagueConfiguration' is undefined but must have a value\"");
    };
    if (!leagueConfiguration.formId) {
        throw new Error("Unable to writeLeagueConfigurationData. Provided param 'leagueConfiguration' has no 'formId' but must have one");
    };

    const redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    });

    const leagueConfigString = JSON.stringify(leagueConfiguration);
    const form: IFormData = { leagueConfigurationKey };
    const formString = JSON.stringify(form);

    // One transaction, so a league never exists without its form or the other way around
    const tx = redis.multi();
    tx.json.set(leagueConfigurationKey, "$", leagueConfigString);
    tx.json.set(`form:${leagueConfiguration.formId}`, "$", formString);
    await tx.exec();
}

// Overwrites a league's configuration, moving it to a new key when its status changes. Only active
// leagues have a form, so storing a league as archived also deletes its form and the link to it.
export async function updateLeagueConfigurationData(leagueConfigurationKey: string, leagueConfiguration: ILeagueConfigurationData): Promise<void> {
    if (leagueConfigurationKey === undefined) {
        throw new Error("Unable to writeLeagueConfigurationData. Provided param 'leagueConfigurationKey' is undefined but must have a value\"");
    };
    if (leagueConfiguration === undefined) {
        throw new Error("Unable to writeLeagueConfigurationData. Provided param 'leagueConfiguration' is undefined but must have a value");
    };

    const redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    });

    const leagueStatusAndKeyPrefix = leagueConfigurationKey.replace("league_configuration:", "");
    const statusSeparatorIndex = leagueStatusAndKeyPrefix.indexOf(":");
    const leagueKeyWithoutStatus = leagueStatusAndKeyPrefix.slice(statusSeparatorIndex + 1);
    const { formId, ...leagueConfigurationWithoutForm } = leagueConfiguration;
    const isArchived = leagueConfiguration.leagueStatus === "archive";
    const leagueConfigString = JSON.stringify(isArchived ? leagueConfigurationWithoutForm : leagueConfiguration);
    const newLeagueConfigKey = `league_configuration:${leagueConfiguration.leagueStatus}:${leagueKeyWithoutStatus}`;
    const tx = redis.multi();
    tx.del(leagueConfigurationKey);
    tx.json.set(newLeagueConfigKey, "$", leagueConfigString);
    if (isArchived && formId) {
        tx.del(`form:${formId}`);
    }
    await tx.exec();
}



export async function getLeagueConfigurationData(leagueConfigurationKey: string): Promise<ILeagueConfigurationData> {

    if (leagueConfigurationKey === undefined) {
        throw new Error("Unable to getLeagueConfigurationData. Provided param 'leagueConfigurationKey' is undefined but must have a value\"");
    }

    const redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    })
    const leagueConfigurationData: ILeagueConfigurationData | null = await redis.json.get(leagueConfigurationKey);
    if (leagueConfigurationData !== null){
        return leagueConfigurationData;
    } else {
        throw new Error("There is no league configuration found for the key provided");
    }
}

export async function writeGoogleUserData (googleUserId: string){
    const redisOptions = {
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    };
    const redis = new Redis(redisOptions);

    // Post to DB
    const userDbObj = { googleUserId }
    const leagueConfigString = JSON.stringify(userDbObj)
    await redis.json.set(`user:${googleUserId}`, "$", leagueConfigString)
}

export async function writeGoogleUserDataWithId (userDbObj: GoogleUserData){
    const redisOptions = {
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    };
    const redis = new Redis(redisOptions);

    // Post to DB
    const leagueConfigString = JSON.stringify(userDbObj)
    await redis.json.set(`user:${userDbObj.googleUserId}`, "$", leagueConfigString)
}

export async function getAllKeys(keyPrefix: string): Promise<string[]> {

    const redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    });

    let allKeysCursor = await redis.scan("0", {match: keyPrefix});
    let allKeysResults = allKeysCursor[1];
    let cursorStart = allKeysCursor[0];
    while(cursorStart !== "0"){
        allKeysCursor = await redis.scan(cursorStart, {match: keyPrefix});
        allKeysResults = allKeysResults.concat(allKeysCursor[1]);
        cursorStart = allKeysCursor[0];
    }

    // SCAN can return the same key more than once
    return Array.from(new Set(allKeysResults));
}

export async function getGoogleUser(googleUserId: string): Promise<GoogleUserData | null> {

    if (googleUserId === undefined) {
        throw new Error("Unable to getGoogleUser. Provided param 'googleUserId' is undefined but must have a value");
    }

    try {
        const jsonResult = await getJson<GoogleUserData>(`user:${googleUserId}`);
        return jsonResult;
    } catch (_error){
        return null;
    }
}

export async function getUser(userId: string): Promise<UserData> {

    if (userId === undefined) {
        throw new Error("Unable to getUser. Provided param 'googleUserId' is undefined but must have a value");
    }

    return getJson<UserData>(`internal_user:${userId}`);
}

export async function getJson<T>(key: string): Promise<T> {

    if (key === undefined) {
        throw new Error("Unable to getJson. Provided param 'key' is undefined but must have a value");
    }

    const redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN
    })
    const jsonResult: T | null = await redis.json.get(key);
    if (jsonResult !== null){
        return jsonResult;
    } else {
        throw new Error("There is no json found for the key provided");
    }
}

