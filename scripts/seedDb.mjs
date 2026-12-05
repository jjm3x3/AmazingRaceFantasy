import amazingRace35Data from "../app/leagueData/AmazingRace_35.js"
import amazingRace36Data from "../app/leagueData/AmazingRace_36.js"
import amazingRace37Data from "../app/leagueData/AmazingRace_37.js"
import amazingRace38Data from "../app/leagueData/AmazingRace_38.js"
import amazingRace39Data from "../app/leagueData/AmazingRace_39.js"
import bigBrother26Data from "../app/leagueData/BigBrother_26.js"
import bigBrother27Data from "../app/leagueData/BigBrother_27.js"
import bigBrother28Data from "../app/leagueData/BigBrother_28.js"
import survivor47Data from "../app/leagueData/Survivor_47.js"
import survivor49Data from "../app/leagueData/Survivor_49.js"
import survivor50Data from "../app/leagueData/Survivor_50.js"
import survivor51Data from "../app/leagueData/Survivor_51.js"
//import amazingRace37LeagueConfiguration from "../app/leagueConfiguration/AmazingRace_37.js"
import { Redis } from "@upstash/redis"

console.log("Seeding the db");

console.log("Setting up db settings bassed on vars in process.env");
let redisOptions = {
    url: process.env.KV_REST_API_URL,
    token: process.env.KV_REST_API_TOKEN
};

console.log("Connecting to: '" + redisOptions.url + "'");

const redis = new Redis(redisOptions);

// Create user data
await recreateLeagueData("amazing_race:35:", amazingRace35Data)
await recreateLeagueData("amazing_race:36:", amazingRace36Data)
await recreateLeagueData("amazing_race:37:", amazingRace37Data)
await recreateLeagueData("amazing_race:38:", amazingRace38Data)
await recreateLeagueData("amazing_race:39:", amazingRace39Data)
await recreateLeagueData("big_brother:26:", bigBrother26Data)
await recreateLeagueData("big_brother:27:", bigBrother27Data)
await recreateLeagueData("big_brother:28:", bigBrother28Data)
await recreateLeagueData("survivor:47:", survivor47Data)
await recreateLeagueData("survivor:49:", survivor49Data)
await recreateLeagueData("survivor:50:", survivor50Data)
await recreateLeagueData("survivor:51:", survivor51Data)

// Create league configuration data
// Note: leaving this commented out code, should we need to add another config
//     this way, otherwise new league configs should be added using the
//     league/configuration page instead.
//await recreateLeagueConfigurationData(`league_configuration:${amazingRace37LeagueConfiguration.leagueStatus}:amazing_race:37`, amazingRace37LeagueConfiguration)

let fullCursor = await redis.scan("0", {match: "*"})
console.log(fullCursor)

let nextId = fullCursor[0]
while (nextId != 0) {
    console.log(`Fetching next scan batch with id: '${nextId}`)
    fullCursor = await redis.scan(nextId, {match: "*"})
    console.log(fullCursor)
    nextId = fullCursor[0]
}

async function recreateLeagueData(leagueKeyPrefix, dataRepo) {

    // Finish every delete before writing, since the same keys are often written again below
    const existingKeys = await getAllKeys(leagueKeyPrefix+"*")
    await Promise.all(existingKeys.map((aKey) => redis.del(aKey)))

    for(const user of dataRepo.CONTESTANT_LEAGUE_DATA) {
        if (user.userId == null) {
            console.warn(`Cannot insert user to league: '${leagueKeyPrefix}' with name: '${user.name}', they are missing a userId`)
            continue
        }

        console.log(`Setting user to league '${leagueKeyPrefix}' with name: '${user.name}'`)

        const userString = JSON.stringify(user)

        await redis.json.set(leagueKeyPrefix+user.userId, "$", userString)
    }
}


async function getAllKeys(pattern) {

    const keys = new Set() // SCAN can return the same key more than once
    let cursor = "0"
    do {
        const [nextCursor, pageKeys] = await redis.scan(cursor, {match: pattern})
        pageKeys.forEach((aKey) => keys.add(aKey))
        cursor = nextCursor
    } while (cursor != 0)

    return [...keys]
}

async function _recreateLeagueConfigurationData(leagueConfigurationKey, dataRepo) {

    console.log(`Setting league configuration data for '${leagueConfigurationKey}'`);
    
    const leagueConfigString = JSON.stringify(dataRepo)
    
    await redis.json.set(leagueConfigurationKey, "$", leagueConfigString)
}

