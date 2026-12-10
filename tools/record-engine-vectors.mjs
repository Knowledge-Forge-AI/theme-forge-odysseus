#!/usr/bin/env node
/**
 * Records the engines' own behavior for the code Odysseus takes over, so the
 * library can be held to it byte for byte.
 *
 * Usage:
 *   node tools/record-engine-vectors.mjs --sail <built Solar Sail checkout> --loom <built Stellar Loom checkout>
 *
 * Both checkouts must be built (`npm run build`), because this imports their
 * compiled `dist/` modules. It writes test/golden/paired-v2-vectors.json and
 * test/golden/syntax-palette-vectors.json. The cases come from
 * tools/engine-vector-cases.mjs, which the library tests also use.
 */
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { paletteCases, profileCases, describeOutcome } from "./engine-vector-cases.mjs";

function arg(name) {
  const i = process.argv.indexOf(name);
  if (i < 0 || !process.argv[i + 1]) throw new Error(`Missing ${name} <path>`);
  return resolve(process.argv[i + 1]);
}

const sail = arg("--sail");
const loom = arg("--loom");
const load = (root, rel) => import(pathToFileURL(join(root, "dist", rel)).href);

const sailCanonical = await load(sail, "paired-v2/canonical.js");
const sailValidator = await load(sail, "paired-v2/validator.js");
const sailNormalize = await load(sail, "paired-v2/normalize.js");
const sailInput = await load(sail, "input.js");
const sailValidatorRoot = await load(sail, "validator.js");
const loomPalette = await load(loom, "syntax/palette.js");

const pairedV2 = describeOutcome.runProfileCases(profileCases(), {
  parseProfileV2Json: sailCanonical.parseProfileV2Json,
  validatePairedProfileV2: sailValidator.validatePairedProfileV2,
  assertValidPairedProfileV2: sailValidator.assertValidPairedProfileV2,
  canonicalizeProfileV2: sailCanonical.canonicalizeProfileV2,
  computeCanonicalDigestV2: sailCanonical.computeCanonicalDigestV2,
  computeRawSourceSha256: sailCanonical.computeRawSourceSha256,
  normalizeHexColor: sailNormalize.normalizeHexColor,
  isValidHexColor: sailNormalize.isValidHexColor,
  isValidExplicitLength: sailNormalize.isValidExplicitLength,
  toUnitlessPx: sailNormalize.toUnitlessPx,
  parseThemeJson: sailInput.parseThemeJson,
  isValidFontStack: sailValidatorRoot.isValidFontStack,
});
const palette = describeOutcome.runPaletteCases(paletteCases(), {
  validateSyntaxCategoryPalette: loomPalette.validateSyntaxCategoryPalette,
  SYNTAX_CATEGORIES: loomPalette.SYNTAX_CATEGORIES,
});

const out = (name, value) =>
  writeFileSync(new URL(`../test/golden/${name}`, import.meta.url), `${JSON.stringify(value, null, 2)}\n`);
out("paired-v2-vectors.json", { schema: "tfos.engine-vectors-v1", source: "theme-forge-solar-sail 0.3.0", ...pairedV2 });
out("syntax-palette-vectors.json", { schema: "tfos.engine-vectors-v1", source: "theme-forge-stellar-loom 0.5.0", ...palette });
console.log("Recorded paired-v2 and syntax palette vectors.");
