import parseSurvivorEntities from "@/app/parsers/survivorEntityParser";
import { survivor47WikiTableData } from "@/__tests__/fixtures/survivor47WikiTableData";
import { survivor49WikiTableData } from "@/__tests__/fixtures/survivor49WikiTableData";
import { survivor50WikiTableData } from "@/__tests__/fixtures/survivor50WikiTableData";
import { survivor51WikiTableData } from "@/__tests__/fixtures/survivor51WikiTableData";

describe("parseSurvivorEntities", () => {
    it("should run", () => {
        // Arrange
        const firstContestantsFirstName = "Some";
        const secondContestantsFirstName = "SomeGuys";

        const listOfContestants = [
            {
                name: firstContestantsFirstName + " Guy",
                col4: "Participating"
            },
            {
                name: secondContestantsFirstName + " Brother",
                col4: "Participating"
            }];

        // Act
        var result = parseSurvivorEntities(listOfContestants);

        // Assert
        expect(result).not.toBeNull();
    });

    it("should treat a contestant with no finish cells and no placement above as still participating", () => {
        // Arrange
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const listOfContestants = [
            {
                name: "Some Guy",
                col4: "Participating"
            },
            {name: "SomeGuys Brother"}
        ];

        // Act
        var result = parseSurvivorEntities(listOfContestants);

        // Assert
        const target = result.find(x => x.teamName == "SomeGuys Brother");
        expect(target.isParticipating).toBe(true);
        expect(target.eliminationOrder).toEqual(Number.MAX_VALUE);
        expect(warnSpy).toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    it("should give two exits on the same day separate elimination orders based on their placements", () => {
        // From Survivor 50: Charlie's day cell is shared with Angelina's, so
        // both left on Day 11, but their placements put them in separate rounds
        const listOfContestants = [
            {
                name: "Angelina Keeley",
                col3: "Vatu",
                col4: "",
                col5: "5th voted out",
                col6: "Day 11"
            },
            {
                name: "Charlie Davis",
                col3: "Kalo",
                col4: "Cila",
                col5: "",
                col6: "6th voted out"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => [x.teamName, x.eliminationOrder])).toEqual([
            ["Angelina Keeley", 1],
            ["Charlie Davis", 2]
        ]);
    });

    it("should treat a medically evacuated contestant with no day of their own as eliminated", () => {
        const listOfContestants = [
            {
                name: "first out",
                col3: "1st voted out",
                col4: "Day 3"
            },
            {
                name: "medevac",
                col3: "Vatu",
                col4: "Medically evacuated"
            },
            {
                name: "second out",
                col3: "2nd voted out",
                col4: "Day 6"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => [x.teamName, x.isParticipating, x.eliminationOrder])).toEqual([
            ["first out", false, 1],
            ["medevac", false, 2],
            ["second out", false, 3]
        ]);
    });

    it("should treat a row whose right-most cell is a tribe name as still participating", () => {
        const listOfContestants = [
            {
                name: "first out",
                col3: "Kele",
                col4: "1st voted out",
                col5: "Day 3"
            },
            {
                name: "still playing",
                col3: "Kele",
                col4: "Hina"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        const target = result.find(x => x.teamName == "still playing");
        expect(target.isParticipating).toBe(true);
        expect(target.eliminationOrder).toEqual(Number.MAX_VALUE);
    });

    it("should share the row above's placement when a row ends on a tribe cell with no finish cells of its own", () => {
        // Survivor 51: Danny's row only has his tribe cells. His placement and
        // day cells are rowspan cells of Kristin's "9th & 10th voted out" row
        const listOfContestants = [
            {
                name: "first of the pair",
                col1: "49",
                col2: "Santa Barbara,California",
                col3: "Savu",
                col4: "Savu",
                col5: "9th & 10th voted out1st & 2nd jury members",
                col6: "Day 15",
                cellCount: 6
            },
            {
                name: "second of the pair",
                col1: "30",
                col2: "London,Ontario",
                col3: "Toka",
                col4: "Toka",
                col5: "Dina",
                cellCount: 5
            },
            {
                name: "eleventh out",
                col1: "40",
                col2: "Charles Town,West Virginia",
                col3: "Toka",
                col4: "11th voted out4th jury member",
                col5: "Day 18",
                cellCount: 5
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => [x.teamName, x.isParticipating, x.eliminationOrder])).toEqual([
            ["first of the pair", false, 1],
            ["second of the pair", false, 1],
            ["eleventh out", false, 2]
        ]);
    });

    it("should treat a row that ends on a tribe cell followed by its own empty finish cells as still participating", () => {
        const listOfContestants = [
            {
                name: "ninth out",
                col1: "49",
                col2: "Santa Barbara,California",
                col3: "Savu",
                col4: "9th voted out",
                col5: "Day 15",
                cellCount: 5
            },
            {
                name: "still playing",
                col1: "26",
                col2: "Salt Lake City,Utah",
                col3: "Savu",
                col4: "Dina",
                col5: "",
                col6: "",
                cellCount: 6
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        const target = result.find(x => x.teamName == "still playing");
        expect(target.isParticipating).toBe(true);
        expect(target.eliminationOrder).toEqual(Number.MAX_VALUE);
    });

    it("should keep a row that ends on a tribe cell in play when the row above has no placement to share", () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const listOfContestants = [
            {
                name: "still playing",
                col1: "26",
                col2: "Salt Lake City,Utah",
                col3: "Savu",
                col4: "",
                col5: "",
                cellCount: 5
            },
            {
                name: "also still playing",
                col1: "34",
                col2: "Richmond,Kentucky",
                col3: "Savu",
                cellCount: 3
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => [x.teamName, x.isParticipating, x.eliminationOrder])).toEqual([
            ["still playing", true, Number.MAX_VALUE],
            ["also still playing", true, Number.MAX_VALUE]
        ]);
        expect(warnSpy).not.toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    it("should not read an ordinal out of a 2nd runner-up placement", () => {
        const listOfContestants = [
            {
                name: "fifth out",
                col3: "5th voted out",
                col4: "Day 20"
            },
            {
                name: "third place",
                col3: "Tuku",
                col4: "2nd runner-up",
                col5: "Day 26"
            },
            {
                name: "second place",
                col3: "Gata",
                col4: "Runner-up"
            },
            {
                name: "winner",
                col3: "Sole Survivor"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => [x.teamName, x.eliminationOrder])).toEqual([
            ["fifth out", 1],
            ["third place", 2],
            ["second place", 3],
            ["winner", Number.MAX_VALUE]
        ]);
    });

    it("should give co-runners-up sharing one placement cell the same elimination order", () => {
        // The second runner-up's row ends on a tribe cell because the
        // placement and day cells are shared with the row above on Wikipedia
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const listOfContestants = [
            {
                name: "last out",
                col3: "Savu",
                col4: "Eliminated9th jury member",
                col5: "Day 25",
                cellCount: 5
            },
            {
                name: "first co-runner-up",
                col3: "Savu",
                col4: "Dina",
                col5: "Co-runners-up",
                col6: "Day 26",
                cellCount: 6
            },
            {
                name: "second co-runner-up",
                col3: "Toka",
                col4: "Savu",
                cellCount: 4
            },
            {
                name: "winner",
                col3: "Savu",
                col4: "Sole Survivor",
                cellCount: 4
            }
        ];

        const result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => [x.teamName, x.isParticipating, x.eliminationOrder])).toEqual([
            ["last out", false, 1],
            ["first co-runner-up", false, 2],
            ["second co-runner-up", false, 2],
            ["winner", true, Number.MAX_VALUE]
        ]);
        expect(warnSpy).not.toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    it("should give a shared double-elimination placement one elimination order", () => {
        // The second contestant's row is empty because every cell is shared
        // with the row above on Wikipedia
        const listOfContestants = [
            {
                name: "tenth out",
                col3: "Kalo",
                col4: "10th voted out1st jury member",
                col5: "Day 15"
            },
            {
                name: "first of the pair",
                col3: "Kalo",
                col4: "11th & 12th voted out2nd & 3rd jury members",
                col5: "Day 16"
            },
            {
                name: "second of the pair",
                col3: "",
                col4: "",
                col5: ""
            },
            {
                name: "thirteenth out",
                col3: "Cila",
                col4: "13th voted out4th jury member",
                col5: "Day 18"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => [x.teamName, x.isParticipating, x.eliminationOrder])).toEqual([
            ["tenth out", false, 1],
            ["first of the pair", false, 2],
            ["second of the pair", false, 2],
            ["thirteenth out", false, 3]
        ]);
    });

    it("should warn when a day cell has no recognized placement to its left", () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const listOfContestants = [
            {
                name: "odd row",
                col3: "Kele",
                col4: "Day 4"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result[0].isParticipating).toBe(true);
        expect(warnSpy).toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    it("Should parse out ending day from status when status is runner-up", () => {
        const firstContestantsFirstName = "Some";
        const expectedEliminationOrder = 1;

        const listOfContestants = [
            {
                name: "blah Guy",
                col4: "Participating"
            },
            {
                name: "meh Brother",
                col4: "Participating"
            },
            {
                name: "another guy",
                col4: "Participating"
            },
            {
                name: "his Brother",
                col4: "Participating"
            },
            {
                name: "third guy",
                col4: "Participating"
            },
            {
                name: "thrids Brother",
                col4: "Participating"
            },
            {
                name: firstContestantsFirstName + " Guy",
                col4: "Runner-up",
                col5: "Day 100"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result[0].eliminationOrder).toEqual(expectedEliminationOrder);
    });

    it("Should ensure runner-up entity has a higher elimination order than someone who was the second runner-up", () => {
        // this accounts for the 3rd final person who get's evicted on finale night
        const runnerUpName = "almost winner";
        const thirdPlaceName = "in thrid";

        const listOfContestants = [
            {
                name: thirdPlaceName,
                col4: "2nd Runner-up",
                col5: "Day 26"
            },
            {
                name: runnerUpName,
                col4: "Runner-up"
            },
            {
                name: "another guy",
                col4: "Sole Survivor"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.length).toEqual(3);
        const targetContestantList = result.filter(x => x.teamName == runnerUpName);
        expect(targetContestantList.length).toEqual(1);
        const targetContestantList2 = result.filter(x => x.teamName == thirdPlaceName);
        expect(targetContestantList2.length).toEqual(1);
        expect(targetContestantList[0].eliminationOrder).toBeGreaterThan(targetContestantList2[0].eliminationOrder);
    });

    it("Should parse out ending day based on previous contestant exit if only placement column exists", () => {
        const firstContestantsFirstName = "Some";
        const expectedEliminationOrder = 2;

        const listOfContestants = [
            {
                name: "first elimed",
                col4: "Medicallyevacuated",
                col5: "Day 3"
            },
            {
                name: firstContestantsFirstName + " Guy",
                col4: "1st voted out"
            },
            {
                name: "blah Guy",
                col4: "Participating"
            },
            {
                name: "thrids Brother",
                col4: "Participating"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        console.log("Teest result");
        console.log(result);

        expect(result[1].eliminationOrder).toEqual(expectedEliminationOrder);
    });

    it("Should make sure an entity with a winner status should end up with eliminationOrder of Number.MAX_VALUE", () => {
        const targetContestantName = "blah Guy";

        const listOfContestants = [
            {
                name: targetContestantName,
                col4: "Winner"
            },
            {
                name: "meh Brother",
                col4: "Participating"
            }
        ];


        var result = parseSurvivorEntities(listOfContestants);

        expect(result.length).toEqual(2);
        const targetContestantList = result.filter(x => x.teamName == targetContestantName);
        expect(targetContestantList.length).toEqual(1);
        expect(targetContestantList[0].eliminationOrder).toEqual(Number.MAX_VALUE);
    });

    it("Should make sure an entity with a known \"isParticipating\" status ends up with eliminationOrder of Number.MAX_VALUE", () => {
        const participatingStatusName = "purple Guy";

        const listOfContestants = [
            {
                name: participatingStatusName,
                col4: "Participating"
            }
        ];


        var result = parseSurvivorEntities(listOfContestants);

        expect(result.length).toEqual(1);
        const targetContestantList2 = result.filter(x => x.teamName == participatingStatusName);
        expect(targetContestantList2.length).toEqual(1);
        expect(targetContestantList2[0].eliminationOrder).toEqual(Number.MAX_VALUE);
    });

    it("should not give any competingEntity the eliminationOrder of the max competingEntities if there are still Participating entities", () => {
        const firstContestantsFirstName = "Some";
        const secondContestantsFirstName = "SomeGuys";

        const listOfContestants = [
            {
                name: secondContestantsFirstName + "alsoLost Brother",
                col3: "1st voted out",
                col4: "Day 3"
            },
            {
                name: "lost Guy",
                col3: "Gata",
                col4: "2nd voted out",
                col5: "Day 5"
            },
            {
                name: firstContestantsFirstName + " Guy",
                col3: "Gata"
            },
            {
                name: secondContestantsFirstName + " Brother",
                col3: "Tuku"
            },
            {
                name: "blah Guy",
                col3: "Lavo"
            },
            {
                name: "meh Brother",
                col3: "Lavo"
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => x.eliminationOrder)).toEqual([1, 2, Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE]);
        expect(result.map(x => x.eliminationOrder)).not.toContain(6);
    });

    it("should not create any entities when all showContestants are missing the minimum necessary data to be created", () => {
        const listOfContestants = [
            {
                col4: "Participating"
            },
            {
                name: "",
                col4: "Participating"
            },
            {
                name: null,
                col4: "Participating"
            },
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.length).toEqual(0);
        expect(result.map(x => x.eliminationOrder)).not.toContain(0);
    });

    it("should parse the finish day out of col8 when a contestant's row spans all eight columns", () => {
        const listOfContestants = [
            {
                name: "Nicole Mazullo",
                col1: "26",
                col2: "Philadelphia,Pennsylvania",
                col3: "Kele",
                col4: "",
                col5: "",
                col6: "",
                col7: "1st voted out",
                col8: "Day 3"
            },
            {
                name: "Kimberly \"Annie\" Davis",
                col1: "49",
                col2: "Austin,Texas",
                col3: "2nd voted out",
                col4: "Day 5",
                col5: "",
                col6: "",
                col7: "",
                col8: ""
            }
        ];

        var result = parseSurvivorEntities(listOfContestants);

        expect(result.map(x => x.teamName)).toEqual(["Nicole Mazullo", "Kimberly \"Annie\" Davis"]);
        expect(result.map(x => x.eliminationOrder)).toEqual([1, 2]);
    });
});

describe("parseSurvivorEntities characterization against real Wikipedia rows", () => {
    // Pins the current parser's output for full seasons so changes in
    // behavior show up as explicit test diffs.
    function summarize(entities) {
        return entities.map(x => [
            x.teamName,
            x.isParticipating,
            x.eliminationOrder === Number.MAX_VALUE ? "MAX" : x.eliminationOrder
        ]);
    }

    it("should parse Survivor 47 in finish order with the winner still participating", () => {
        const result = parseSurvivorEntities(survivor47WikiTableData);

        expect(summarize(result)).toEqual([
            ["Jon Lovett", false, 1],
            ["TK Foster", false, 2],
            ["Aysha Welch", false, 3],
            ["Kishan Patel", false, 4],
            ["Anika Dhar", false, 5],
            ["Rome Cooney", false, 6],
            ["Tiyana Hallums", false, 7],
            ["Sierra Wright", false, 8],
            ["Sol Yi", false, 9],
            ["Gabe Ortis", false, 10],
            ["Kyle Ostwald", false, 11],
            ["Caroline Vidmar", false, 12],
            ["Andy Rueda", false, 13],
            ["Genevieve Mushaluk", false, 14],
            ["Teeny Chirichillo", false, 15],
            ["Sue Smey", false, 16],
            ["Sam Phalen", false, 17],
            ["Rachel LaMont", true, "MAX"]
        ]);
    });

    it("should parse Survivor 49 in finish order including rows missing their day", () => {
        // Nicole's day is past col7 and Jeremiah's/Sophi's day cell is shared
        // with the row above, so both rely on the "previous day + 0.5" fallback
        const result = parseSurvivorEntities(survivor49WikiTableData);

        expect(summarize(result)).toEqual([
            ["Nicole Mazullo", false, 1],
            ["Kimberly \"Annie\" Davis", false, 2],
            ["Jake Latimer", false, 3],
            ["Jeremiah Ing", false, 4],
            ["Matt Williams", false, 5],
            ["Jason Treul", false, 6],
            ["Shannon Fairweather", false, 7],
            ["Nate Moore", false, 8],
            ["Michelle \"MC\" Chukwujekwu", false, 9],
            ["Alex Moore", false, 10],
            ["Jawan Pitts", false, 11],
            ["Sophie Segreti", false, 12],
            ["Steven Ramm", false, 13],
            ["Kristina Mills", false, 14],
            ["Rizo Velovic", false, 15],
            ["Sage Ahrens-Nichols", false, 16],
            ["Sophi Balerdi", false, 17],
            ["Savannah Louie", true, "MAX"]
        ]);
    });

    it("should parse Survivor 50 with the shared double elimination in one elimination order", () => {
        // Coach's row is empty because every cell is shared with Chrissy's
        // "11th & 12th voted out" row, so they leave together
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

        const result = parseSurvivorEntities(survivor50WikiTableData);

        expect(summarize(result)).toEqual([
            ["Jenna Lewis-Dougherty", false, 1],
            ["Kyle Fraser", false, 2],
            ["Savannah Louie", false, 3],
            ["Quintavius \"Q\" Burdette", false, 4],
            ["Mike White", false, 5],
            ["Angelina Keeley", false, 6],
            ["Charlie Davis", false, 7],
            ["Kamilla Karthigesu", false, 8],
            ["Genevieve Mushaluk", false, 9],
            ["Colby Donaldson", false, 10],
            ["Dee Valladares", false, 11],
            ["Chrissy Hofbeck", false, 12],
            ["Benjamin \"Coach\" Wade", false, 12],
            ["Christian Hubicki", false, 13],
            ["Stephenie LaGrossa Kendrick", false, 14],
            ["Emily Flippen", false, 15],
            ["Oscar \"Ozzy\" Lusth", false, 16],
            ["Rick Devens", false, 17],
            ["Cirie Fields", false, 18],
            ["Tiffany Ervin", false, 19],
            ["Rizo Velovic", false, 20],
            ["Joe Hunter", false, 21],
            ["Jonathan Young", false, 22],
            ["Aubry Bracco", true, "MAX"]
        ]);
        expect(warnSpy).not.toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    it("should parse Survivor 51 with the co-runners-up in one elimination order", () => {
        // Danny shares Kristin's "9th & 10th voted out" cell and Devin shares
        // Eric's "Co-runners-up" cell, so each pair leaves together
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

        const result = parseSurvivorEntities(survivor51WikiTableData);

        expect(summarize(result)).toEqual([
            ["Aaliyah Puglia", false, 1],
            ["Ana Sani", false, 2],
            ["Rob Antonson", false, 3],
            ["Patt Cannaday", false, 4],
            ["Jenna Doore", false, 5],
            ["Alexis Levine", false, 6],
            ["Linnea Capobianco", false, 7],
            ["Ori Jean-Charles", false, 8],
            ["Brady Booker", false, 9],
            ["Kristin Flickinger", false, 10],
            ["Danny Kilby", false, 10],
            ["Lewis Kelly", false, 11],
            ["Maggie Nestor", false, 12],
            ["Carter Krull", false, 13],
            ["Cristian Chavez", false, 14],
            ["An \"Thien An\" Nguyen", false, 15],
            ["Mike Pinsky", false, 16],
            ["Angelica \"Jelly\" Loblack", false, 17],
            ["Eric Macksoud", false, 18],
            ["Devin Way", false, 18],
            ["Sharonda Cox", true, "MAX"]
        ]);
        expect(warnSpy).not.toHaveBeenCalled();
        warnSpy.mockRestore();
    });
});

describe("parseSurvivorEntities day overrides", () => {
    function summarize(entities) {
        return entities.map(x => [
            x.teamName,
            x.isParticipating,
            x.eliminationOrder === Number.MAX_VALUE ? "MAX" : x.eliminationOrder
        ]);
    }

    // A row with its placement and day in col4/col5, after a tribe in col3.
    // Leaving placement or day out leaves that cell empty, so it is shared
    // with the row above
    function survivorRow(name, placement, day) {
        return {
            name,
            col3: "Tribe",
            col4: placement ?? "",
            col5: day === undefined ? "" : `Day ${day}`,
            col6: "",
            col7: "",
            col8: ""
        };
    }

    const fourExits = [
        survivorRow("First Out", "1st voted out", 3),
        survivorRow("Second Out", "2nd voted out", 6),
        survivorRow("Third Out", "3rd voted out", 6),
        survivorRow("Fourth Out", "4th voted out", 8),
        survivorRow("Still Playing")
    ];

    it("should give the same result with no parserOptions, empty parserOptions or empty dayOverrides", () => {
        const withoutOptions = parseSurvivorEntities(fourExits);

        expect(parseSurvivorEntities(fourExits, {})).toEqual(withoutOptions);
        expect(parseSurvivorEntities(fourExits, { dayOverrides: [] })).toEqual(withoutOptions);
        expect(summarize(withoutOptions)).toEqual([
            ["First Out", false, 1],
            ["Second Out", false, 2],
            ["Third Out", false, 3],
            ["Fourth Out", false, 4],
            ["Still Playing", true, "MAX"]
        ]);
    });

    it("should give two exits on an overridden day the smaller order and the next exit the next number", () => {
        const result = parseSurvivorEntities(fourExits, { dayOverrides: [6] });

        expect(summarize(result)).toEqual([
            ["First Out", false, 1],
            ["Second Out", false, 2],
            ["Third Out", false, 2],
            ["Fourth Out", false, 3],
            ["Still Playing", true, "MAX"]
        ]);
    });

    it("should treat duplicate days in dayOverrides like one", () => {
        const result = parseSurvivorEntities(fourExits, { dayOverrides: [6, 6] });

        expect(result).toEqual(parseSurvivorEntities(fourExits, { dayOverrides: [6] }));
    });

    it("should group exits that take their day from the row above", () => {
        const listOfContestants = [
            survivorRow("First Out", "1st voted out", 3),
            survivorRow("Second Out", "2nd voted out", 5),
            survivorRow("Third Out", "3rd voted out"),
            survivorRow("Fourth Out", "4th voted out"),
            survivorRow("Fifth Out", "5th voted out", 7),
            survivorRow("Still Playing")
        ];

        const result = parseSurvivorEntities(listOfContestants, { dayOverrides: [5] });

        expect(summarize(result)).toEqual([
            ["First Out", false, 1],
            ["Second Out", false, 2],
            ["Third Out", false, 2],
            ["Fourth Out", false, 2],
            ["Fifth Out", false, 3],
            ["Still Playing", true, "MAX"]
        ]);
    });

    it("should not change in play contestants or the winner when they carry an overridden day", () => {
        const listOfContestants = [
            survivorRow("First Out", "1st voted out", 3),
            survivorRow("Runner Up", "Runner-up", 39),
            survivorRow("Winner", "Sole Survivor")
        ];

        const withoutOverrides = parseSurvivorEntities(listOfContestants);
        const result = parseSurvivorEntities(listOfContestants, { dayOverrides: [39] });

        expect(result).toEqual(withoutOverrides);
        expect(summarize(result)).toEqual([
            ["First Out", false, 1],
            ["Runner Up", false, 2],
            ["Winner", true, "MAX"]
        ]);
    });

    it("should change nothing for an overridden day with a single exit or nobody on it", () => {
        const withoutOverrides = parseSurvivorEntities(fourExits);

        expect(parseSurvivorEntities(fourExits, { dayOverrides: [3] })).toEqual(withoutOverrides);
        expect(parseSurvivorEntities(fourExits, { dayOverrides: [100] })).toEqual(withoutOverrides);
    });

    it("should parse Survivor 50 with Day 11 and Day 13 exits each in one elimination order", () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

        const result = parseSurvivorEntities(survivor50WikiTableData, { dayOverrides: [11, 13] });

        expect(summarize(result)).toEqual([
            ["Jenna Lewis-Dougherty", false, 1],
            ["Kyle Fraser", false, 2],
            ["Savannah Louie", false, 3],
            ["Quintavius \"Q\" Burdette", false, 4],
            ["Mike White", false, 5],
            ["Angelina Keeley", false, 6],
            ["Charlie Davis", false, 6],
            ["Kamilla Karthigesu", false, 7],
            ["Genevieve Mushaluk", false, 7],
            ["Colby Donaldson", false, 7],
            ["Dee Valladares", false, 8],
            ["Chrissy Hofbeck", false, 9],
            ["Benjamin \"Coach\" Wade", false, 9],
            ["Christian Hubicki", false, 10],
            ["Stephenie LaGrossa Kendrick", false, 11],
            ["Emily Flippen", false, 12],
            ["Oscar \"Ozzy\" Lusth", false, 13],
            ["Rick Devens", false, 14],
            ["Cirie Fields", false, 15],
            ["Tiffany Ervin", false, 16],
            ["Rizo Velovic", false, 17],
            ["Joe Hunter", false, 18],
            ["Jonathan Young", false, 19],
            ["Aubry Bracco", true, "MAX"]
        ]);
        expect(warnSpy).not.toHaveBeenCalled();
        warnSpy.mockRestore();
    });
});
