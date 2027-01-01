import { getLeagueConfigurationKeys } from "@/app/dataSources/dbFetch";
import { getLeagueConfigurationDataOrNotFound, getUrlParams } from "@/app/utils/pages";
import EditLeagueLink from "@/app/components/editLeagueLink";

// Stored fields that must not be shown here because this page is public.
// formId is the only thing that keeps a league's form page from being found.
const hiddenFields = ["formId"];

// Creates routes for league details
export async function generateStaticParams() {
    const leagueConfigurationKeys = await getLeagueConfigurationKeys();
    const params = await getUrlParams(leagueConfigurationKeys);
    return params;
}

export default async function LeagueDetails({ params }: {
    params: Promise<{ showStatus: string; showNameAndSeason: string }>
  }) {
    const { showNameAndSeason, showStatus } = await params;
    const showAndSeasonArr = showNameAndSeason.split("-");
    const showSeason = showAndSeasonArr.at(-1);
    showAndSeasonArr.pop();
    const showName = showAndSeasonArr.join("_");

    const leagueConfigurationData = await getLeagueConfigurationDataOrNotFound(`league_configuration:${showStatus}:${showName}:${showSeason}`);

    const shownFields = Object.entries(leagueConfigurationData).filter(([key]) => !hiddenFields.includes(key));

    return (
        <div>
            <h1 className="text-3xl text-center">League Details</h1>
            <p className="text-center text-sm text-gray-600">Configuration for {showNameAndSeason}</p>
            <br />
            <dl className="mx-auto max-w-3xl grid grid-cols-1 gap-2 text-sm" data-testid="league-details-configuration">
                {shownFields.map(([key, value]) => (
                    <div key={key} className="grid grid-cols-4 gap-2 p-2 border rounded">
                        <dt className="col-span-1 font-semibold text-gray-700 break-words">{key}</dt>
                        <dd className="col-span-3 text-gray-900 break-words">{value ? value.toString() : "(none)"}</dd>
                    </div>
                ))}
            </dl>
            <br />
            <div className="text-center">
                <EditLeagueLink
                    createdBy={leagueConfigurationData.createdBy}
                    editHref={`/league/${showStatus}/${showNameAndSeason}/configuration`}
                />
            </div>
        </div>
    );
}
