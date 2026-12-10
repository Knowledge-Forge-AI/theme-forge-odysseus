/**
 * Holds the paired-v2 core and the syntax palette to the engines' recorded
 * behavior. The vectors in test/golden were recorded by
 * tools/record-engine-vectors.mjs from Solar Sail 0.3.0 and Stellar Loom
 * 0.5.0 builds; the same cases run here against Odysseus.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: plain JavaScript helper shared with the recorder.
import { describeOutcome, paletteCases, profileCases } from "../tools/engine-vector-cases.mjs";
import { isValidFontStack, parseThemeJson, SYNTAX_CATEGORIES, validateSyntaxCategoryPalette } from "../src/index.js";
import * as v2 from "../src/paired-v2/index.js";

const golden = (name: string) =>
  JSON.parse(readFileSync(new URL(`./golden/${name}`, import.meta.url), "utf8")) as Record<string, unknown>;

describe("paired-v2 core matches Solar Sail 0.3.0", () => {
  const recorded = golden("paired-v2-vectors.json");
  const actual = describeOutcome.runProfileCases(profileCases(), {
    parseProfileV2Json: v2.parseProfileV2Json,
    validatePairedProfileV2: v2.validatePairedProfileV2,
    assertValidPairedProfileV2: v2.assertValidPairedProfileV2,
    canonicalizeProfileV2: v2.canonicalizeProfileV2,
    computeCanonicalDigestV2: v2.computeCanonicalDigestV2,
    computeRawSourceSha256: v2.computeRawSourceSha256,
    normalizeHexColor: v2.normalizeHexColor,
    isValidHexColor: v2.isValidHexColor,
    isValidExplicitLength: v2.isValidExplicitLength,
    toUnitlessPx: v2.toUnitlessPx,
    parseThemeJson,
    isValidFontStack,
  }) as Record<string, Record<string, unknown>>;

  for (const name of Object.keys(recorded.profiles as object)) {
    it(`handles ${name} identically`, () => {
      expect(actual.profiles![name]).toEqual((recorded.profiles as Record<string, unknown>)[name]);
    });
  }
  for (const fn of ["normalizeHexColor", "isValidHexColor", "isValidExplicitLength", "toUnitlessPx", "isValidFontStack", "parseThemeJson"]) {
    it(`${fn} matches`, () => expect(actual[fn]).toEqual(recorded[fn]));
  }
  it("covers every recorded case", () => {
    expect(Object.keys(actual.profiles!).sort()).toEqual(Object.keys(recorded.profiles as object).sort());
  });
});

describe("syntax palette matches Stellar Loom 0.5.0", () => {
  const recorded = golden("syntax-palette-vectors.json");
  const actual = describeOutcome.runPaletteCases(paletteCases(), { validateSyntaxCategoryPalette, SYNTAX_CATEGORIES });
  it("keeps Loom's category order", () => expect(actual.syntaxCategories).toEqual(recorded.syntaxCategories));
  it("validates identically", () => expect(actual.validate).toEqual(recorded.validate));
});
