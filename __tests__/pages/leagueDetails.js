/* eslint-disable no-undef */
import { render, screen, within } from "@testing-library/react";
import LeagueDetails from "../../app/[showStatus]/[showNameAndSeason]/league-details/page";
import { getLeagueConfigurationData } from "../../app/dataSources/dbFetch";

jest.mock("../../app/dataSources/dbFetch");

const formId = "0b8e4d6a-2f1c-4c7e-9a35-6d0b1e8f4a27";
const shownConfiguration = {
    wikiPageUrl: "https://en.wikipedia.org/wiki/Survivor_51",
    leagueStatus: "active",
    castPhrase: "Contestants",
    contestantLeagueDataKeyPrefix: "survivor:51:*",
    createdBy: "some-user-id"
};

async function renderLeagueDetails() {
    const params = Promise.resolve({ showStatus: "active", showNameAndSeason: "survivor-51" });
    return render(await LeagueDetails({ params }));
}

describe("LeagueDetails", () => {
    beforeEach(() => {
        getLeagueConfigurationData.mockResolvedValue({ ...shownConfiguration, formId });
    });

    it("should show every other field of the league configuration", async () => {
        await renderLeagueDetails();

        const list = within(screen.getByTestId("league-details-configuration"));
        expect(getLeagueConfigurationData).toHaveBeenCalledWith("league_configuration:active:survivor:51");
        expect(list.getAllByRole("term").map(term => term.textContent)).toEqual(Object.keys(shownConfiguration));
        expect(list.getAllByRole("definition").map(definition => definition.textContent)).toEqual(Object.values(shownConfiguration));
    });

    it("should not show the formId label or value", async () => {
        const { container } = await renderLeagueDetails();

        expect(container.innerHTML).not.toContain("formId");
        expect(container.innerHTML).not.toContain(formId);
    });
});
