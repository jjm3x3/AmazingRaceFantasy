import { NextRequest, NextResponse } from "next/server";
import validationPattern from "@/app/dataSources/validationPatterns";
import * as z from "zod/v4";
import { decrypt } from "@/app/api/session/session";
import { getAllKeys, getLeagueConfigurationData, updateLeagueConfigurationData, ILeagueConfigurationData } from "@/app/dataSources/dbFetch";
import { unauthenticatedErrorMessage, genericUnauthorizedMessage, invalidJsonBodyErrorMessage } from "@/app/api/errors/messages";
import { parsingErrorResponse } from "@/app/api/errors/responses";

interface decryptionPayload {
    sub: string,
    iat: number,
    exp: number
}

// a JWT is three base64url segments (header.payload.signature) separated by "."
const isWellFormedJwt = (token: string | undefined) => typeof token === "string" && token.split(".").length === 3;

// The league id is opaque to clients. For now it is the league key (showName:showSeason),
// so this route is the only place that turns it into a league configuration key.
const LeagueId = validationPattern.leagueKey.zod;

const LeagueConfigUpdate = z.object({
    wikiPageName: validationPattern.wikiPageUrl.zod,
    wikiSectionHeader: validationPattern.wikiSectionHeader.zod,
    contestantType: validationPattern.contestantType.zod,
    leagueStatus: validationPattern.leagueStatus.zod,
    // Always validated when sent. Whether it can be left out depends on the stored league, so that is checked below
    googleSheetUrl: validationPattern.googleSheetUrl.zod.optional()
});

export async function PUT(request: NextRequest, { params }: { params: Promise<{ leagueId: string }> }) {
    // check auth
    const { leagueId } = await params;
    const sessionCookie = request.cookies.get("session");
    if(!sessionCookie || !isWellFormedJwt(sessionCookie.value)){
        return NextResponse.json({"error": unauthenticatedErrorMessage}, {status: 401});
    }

    const decryptedSessionCookie = await decrypt(sessionCookie.value) as decryptionPayload;
    const userId = decryptedSessionCookie?.sub;
    if (!userId) {
        return NextResponse.json({"error": unauthenticatedErrorMessage}, {status: 401});
    }

    // validate/sanitize input
    const leagueIdResult = LeagueId.safeParse(leagueId);
    if (!leagueIdResult.success) {
        return parsingErrorResponse("leagueId", leagueIdResult.error.issues[0].message);
    }
    // read the body only once the caller is authenticated
    let rawBody: unknown;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({"error": invalidJsonBodyErrorMessage}, {status: 400});
    }
    const bodyResult = LeagueConfigUpdate.safeParse(rawBody);
    if (!bodyResult.success) {
        const firstIssue = bodyResult.error.issues[0];
        return parsingErrorResponse(String(firstIssue.path[0]), firstIssue.message);
    }
    const updateRequest = bodyResult.data;

    // check permissions - only allow if user is league owner
    const leagueConfigurationKeyArray = await getAllKeys(`league_configuration:*:${leagueId}`);
    if(leagueConfigurationKeyArray.length === 0){
        return NextResponse.json({"error": "no league configuration found for that league id"}, {status: 404});
    } else if (leagueConfigurationKeyArray.length > 1){
        return NextResponse.json({"error": "multiple league configurations found for that league id, please contact support"}, {status: 409});
    }

    const preexistingLeagueConfigurationKey = leagueConfigurationKeyArray[0];
    const leagueConfigurationData = await getLeagueConfigurationData(preexistingLeagueConfigurationKey);
    const isUserDenied = userId !== leagueConfigurationData.createdBy;
    if(isUserDenied){
        return NextResponse.json({"error": genericUnauthorizedMessage}, {status: 403});
    }

    // a sheet the app created can't be swapped for one it has no access to
    const googleSheetUrl = leagueConfigurationData.googleSheetId ? leagueConfigurationData.googleSheetUrl : updateRequest.googleSheetUrl;
    if (googleSheetUrl === undefined) {
        return parsingErrorResponse("googleSheetUrl", "Required");
    }

    // update in db, keeping every stored field that is not editable through this endpoint
    const leagueConfig: ILeagueConfigurationData = {
        ...leagueConfigurationData,
        wikiPageUrl: `https://en.wikipedia.org/wiki/${updateRequest.wikiPageName}`,
        wikiApiUrl: `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${updateRequest.wikiPageName}`,
        castPhrase: updateRequest.wikiSectionHeader,
        competitingEntityName: updateRequest.contestantType,
        leagueStatus: updateRequest.leagueStatus,
        googleSheetUrl
    };
    await updateLeagueConfigurationData(preexistingLeagueConfigurationKey, leagueConfig);

    // return
    return NextResponse.json({"message": "updated"});
}
