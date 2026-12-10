import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AGPL_3_LICENSE_TEXT, commercialLicenseText, firstPartyNoticeText } from "../src/index.js";

const repoFile = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

describe("legal text templates", () => {
  it("produce this repository's own license files", () => {
    expect(AGPL_3_LICENSE_TEXT).toBe(repoFile("LICENSE"));
    expect(firstPartyNoticeText("Theme Forge Odysseus")).toBe(repoFile("NOTICE"));
    expect(commercialLicenseText("Theme Forge Odysseus")).toBe(repoFile("COMMERCIAL-LICENSE.md"));
  });
});
