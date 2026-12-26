import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import validationPattern from "@/app/dataSources/validationPatterns";
import * as z from "zod/v4";
import { decrypt } from "@/app/api/session/session";
import { getAllKeys, getUser, writeLeagueConfigurationData } from "@/app/dataSources/dbFetch";
import { unauthenticatedErrorMessage, genericUnauthorizedMessage, invalidJsonBodyErrorMessage } from "@/app/api/errors/messages";
import { parsingErrorResponse } from "@/app/api/errors/responses";

interface decryptionPayload {
    sub: string,
    iat: number,
    exp: number
}

// a JWT is three base64url segments (header.payload.signature) separated by "."
const isWellFormedJwt = (token: string | undefined) => typeof token === "string" && token.split(".").length === 3;

const LeagueConfig = z.object({
    wikiPageName: validationPattern.wikiPageUrl.zod,
    googleSheetUrl: validationPattern.googleSheetUrl.zod,
    // New leagues are always active; archiving is done through update. Optional, but
    // anything other than "active" is rejected rather than quietly changed.
    leagueStatus: z.literal("active").optional(),
    wikiSectionHeader: validationPattern.wikiSectionHeader.zod,
    contestantType: validationPattern.contestantType.zod,
    leagueKey: validationPattern.leagueKey.zod
});

export async function POST(request: NextRequest) {
    // check auth
    const sessionCookie = request.cookies.get("session");
    if(!sessionCookie || !isWellFormedJwt(sessionCookie.value)){
        return NextResponse.json({"error": unauthenticatedErrorMessage}, {status: 401})
    }
    const decryptedSessionCookie = await decrypt(sessionCookie.value) as decryptionPayload;
    const userId: string | undefined = decryptedSessionCookie?.sub;
    if (!userId) {
        return NextResponse.json({"error": unauthenticatedErrorMessage}, {status: 401});
    }
    let userRole = null;
    try {
        const userData = await getUser(userId);
        userRole = userData.role;
    } catch(error) {
        console.info(`No roles found for user '${userId}'`);
    }
    const isUserDenied = userRole !== "showAdmin";
    if(isUserDenied){
        return NextResponse.json({"error": genericUnauthorizedMessage}, {status: 403})
    }

    // validate/sanitize input, reading the body only once the caller is allowed in
    let rawBody: unknown;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({"error": invalidJsonBodyErrorMessage}, {status: 400});
    }
    const bodyResult = LeagueConfig.safeParse(rawBody);
    if (!bodyResult.success) {
        const firstIssue = bodyResult.error.issues[0];
        return parsingErrorResponse(String(firstIssue.path[0]), firstIssue.message);
    }
    const body = bodyResult.data;

    // reject if a league with this key already exists under any status
    const preexistingLeagueConfigurationKeys = await getAllKeys(`league_configuration:*:${body.leagueKey}`);
    if (preexistingLeagueConfigurationKeys.length > 0) {
        return NextResponse.json({"error": "a league with that league key already exists"}, {status: 409});
    }

    // insert into db
    const leagueStatus = "active";
    const leagueConfigKey = `league_configuration:${leagueStatus}:${body.leagueKey}`;
    const leagueConfig = {
        wikiPageUrl: `https://en.wikipedia.org/wiki/${body.wikiPageName}`,
        wikiApiUrl: `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${body.wikiPageName}`,
        googleSheetUrl: body.googleSheetUrl,
        leagueStatus,
        castPhrase: body.wikiSectionHeader,
        preGoogleSheetsLinkText: "This season's contestant data has been sourced from",
        postGoogleSheetsLinkText: "which was populated using a google form.",
        competitingEntityName: body.contestantType,
        contestantLeagueDataKeyPrefix: `${body.leagueKey}:*`,
        createdBy: userId,
        // always generated here, never taken from the request, so a form page can't be guessed or chosen
        formId: randomUUID()
    };

    await writeLeagueConfigurationData(leagueConfigKey, leagueConfig);

    // return
    return NextResponse.json({"message": "posted"});
}
