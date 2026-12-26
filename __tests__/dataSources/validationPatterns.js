/**
 * @jest-environment node
 */

import validationPattern from "@/app/dataSources/validationPatterns";

// Browsers compile an input's pattern attribute as new RegExp(`^(?:${pattern})$`, "v")
function toBrowserRegExp(pattern) {
    return new RegExp(`^(?:${pattern})$`, "v");
}

function collectStringPatterns(patterns) {
    return Object.entries(patterns).flatMap(([name, value]) => {
        if (typeof value === "string") {
            return [[name, value]];
        }
        if (name === "frontend") {
            return collectStringPatterns(value);
        }
        return [[name, value.string]];
    });
}

describe("validationPattern", () => {
    it.each(collectStringPatterns(validationPattern))("%s string pattern is valid as a browser pattern attribute", (_name, pattern) => {
        expect(() => toBrowserRegExp(pattern)).not.toThrow();
    });

    describe("wikiPageUrl", () => {
        const browserRegExp = toBrowserRegExp(validationPattern.wikiPageUrl.string);
        const validNames = ["Survivor_51", "Big_Brother_(American_season)", "The_Amazing_Race_37", "Category:Survivor"];
        const invalidNames = ["has space", "Survivor/51", "Survivor-51", ""];

        it.each(validNames)("accepts %s on the client and server", (name) => {
            expect(browserRegExp.test(name)).toBe(true);
            expect(validationPattern.wikiPageUrl.zod.safeParse(name).success).toBe(true);
        });

        it.each(invalidNames)("rejects %p on the client and server", (name) => {
            expect(browserRegExp.test(name)).toBe(false);
            expect(validationPattern.wikiPageUrl.zod.safeParse(name).success).toBe(false);
        });
    });
});
