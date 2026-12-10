/**
 * The cases used to record and check engine vectors for the paired-v2 core
 * and the syntax palette. Both the recorder (run against the engines' builds)
 * and the library tests (run against Odysseus) use these exact cases.
 */
import { readFileSync, readdirSync } from "node:fs";

const PROFILE_DIR = new URL("../test/fixtures/profiles/", import.meta.url);

const clone = (v) => JSON.parse(JSON.stringify(v));

/** Real profiles, plus deterministic mutations of the richest one. */
export function profileCases() {
  const cases = [];
  for (const file of readdirSync(PROFILE_DIR).sort()) {
    cases.push({ name: `fixture:${file}`, text: readFileSync(new URL(file, PROFILE_DIR), "utf8") });
  }
  const base = JSON.parse(readFileSync(new URL("developer.profile.json", PROFILE_DIR), "utf8"));
  const mutate = (name, fn) => {
    const p = clone(base);
    fn(p);
    cases.push({ name: `mutation:${name}`, text: JSON.stringify(p, null, 2) });
  };
  const raw = (name, text) => cases.push({ name: `raw:${name}`, text });

  mutate("compact-whitespace-same-content", () => {});
  cases[cases.length - 1].text = JSON.stringify(base);
  mutate("uppercase-hex", (p) => { p.color.light.canvas = p.color.light.canvas.toUpperCase(); });
  mutate("three-digit-hex", (p) => { p.color.light.canvas = "#fff"; });
  mutate("alpha-hex", (p) => { p.color.light.canvas = "#ffffff80"; });
  mutate("bad-hex", (p) => { p.color.light.canvas = "#ggg000"; });
  mutate("named-color", (p) => { p.color.light.canvas = "white"; });
  mutate("missing-required-role", (p) => { delete p.color.dark.canvasText; });
  mutate("extra-top-level-key", (p) => { p.extra = true; });
  mutate("extra-nested-key", (p) => { p.radius.corner = "2px"; });
  mutate("wrong-schema-version", (p) => { p.schemaVersion = "tf-paired-profile-v1"; });
  mutate("bad-name", (p) => { p.name = "Bad Name"; });
  mutate("bad-semver", (p) => { p.version = "1.0"; });
  mutate("prerelease-semver", (p) => { p.version = "1.0.0-rc.1+build.5"; });
  mutate("bad-font-stack", (p) => { p.typography.body.family = "Inter; color: red"; });
  mutate("quoted-font-stack", (p) => { p.typography.body.family = "'Iosevka Term', monospace"; });
  mutate("rem-length", (p) => { p.radius.control = "0.25rem"; });
  mutate("unitless-length", (p) => { p.radius.control = "4"; });
  mutate("negative-length", (p) => { p.radius.control = "-1px"; });
  mutate("bad-density", (p) => { p.spacing.density = "cozy"; });
  mutate("syntax-override", (p) => { p.targetOverrides.syntax = { syntax: { light: { keyword: "#112233" } } }; });
  mutate("unknown-override", (p) => { p.targetOverrides.unknown = {}; });
  mutate("wrong-override-version", (p) => { p.targetOverrides.version = "v1"; });
  mutate("missing-syntax-category", (p) => { delete p.code.syntax.dark.comment; });
  mutate("string-number", (p) => { p.typography.body.lineHeight = "1.5"; });
  raw("proto-key", JSON.stringify(base).replace('{"schemaVersion"', '{"__proto__":{},"schemaVersion"'));
  raw("constructor-key", JSON.stringify(base).replace('{"schemaVersion"', '{"constructor":1,"schemaVersion"'));
  raw("duplicate-key", JSON.stringify(base).replace('{"schemaVersion"', '{"name":"dupe","schemaVersion"'));
  raw("bom", `﻿${JSON.stringify(base)}`);
  raw("trailing-garbage", `${JSON.stringify(base)} x`);
  raw("not-json", "not json");
  raw("array", "[]");
  raw("null", "null");
  raw("lone-surrogate", JSON.stringify(base).replace('"description":"', '"description":"\\ud800'));
  return cases;
}

const HEX = ["#abcdef", "#ABCDEF", "#abc", "#ABC", "#abcd", "#aabbccdd", "abcdef", "#ggg", "", " #abc", "#abcdef "];
const LENGTHS = ["4px", "0px", "0", "4", "0.25rem", ".5rem", "1.5em", "-1px", "4 px", "4PX", "1e2px", "100%", ""];
const FONTS = [
  "Inter", "'Iosevka Term', monospace", "\"Fira Code\", ui-monospace", "system-ui, sans-serif",
  "Inter;", "a,,b", "", " ", "url(x)", "Font\u0007", "'unterminated", "A".repeat(101),
];
const JSON_TEXTS = ["{}", "[]", "{\"a\":1}", "{\"a\":1,\"a\":2}", "﻿{}", "{} x", "{\"__proto__\":1}", "1", "\"s\""];

/** Syntax palettes for Loom's validator: valid, mixed case, and broken. */
export function paletteCases() {
  const mode = (seed) =>
    Object.fromEntries(
      ["comment", "string", "number", "constant", "keyword", "function", "type", "variable", "punctuation", "tag", "attribute"].map(
        (c, i) => [c, `#${(seed + i).toString(16).padStart(2, "0").repeat(3)}`],
      ),
    );
  const valid = { light: mode(16), dark: mode(160) };
  const cases = [{ name: "valid", value: valid }];
  const add = (name, fn) => {
    const v = clone(valid);
    fn(v);
    cases.push({ name, value: v });
  };
  add("uppercase", (v) => { v.light.keyword = "#ABCDEF"; });
  add("extra-category", (v) => { v.light.decorator = "#123456"; });
  add("missing-keyword", (v) => { delete v.dark.keyword; });
  add("missing-two", (v) => { delete v.light.tag; delete v.light.comment; });
  add("three-digit", (v) => { v.light.string = "#abc"; });
  add("not-hex", (v) => { v.light.string = "red"; });
  add("number-value", (v) => { v.dark.number = 123; });
  add("no-dark", (v) => { delete v.dark; });
  cases.push({ name: "null", value: null }, { name: "array", value: [] }, { name: "string", value: "x" });
  return cases;
}

function outcome(fn) {
  try {
    const value = fn();
    return { ok: value === undefined ? "returned-undefined" : value };
  } catch (error) {
    const e = error ?? {};
    return {
      error: {
        name: String(e.name),
        code: e.code === undefined ? null : String(e.code),
        message: String(e.message),
        errors: Array.isArray(e.errors) ? e.errors : null,
      },
    };
  }
}

/** JSON can't hold undefined or NaN; make every outcome plain data. */
const plain = (v) => JSON.parse(JSON.stringify(v ?? null));

export const describeOutcome = {
  runProfileCases(cases, api) {
    const profiles = {};
    for (const { name, text } of cases) {
      const parsed = outcome(() => api.parseProfileV2Json(text));
      const record = { parse: plain(parsed), rawSha256: api.computeRawSourceSha256(text) };
      if ("ok" in parsed) {
        const value = parsed.ok;
        record.validate = plain(outcome(() => api.validatePairedProfileV2(value)));
        record.assertValid = plain(outcome(() => api.assertValidPairedProfileV2(value)));
        const canonical = outcome(() => api.canonicalizeProfileV2(value));
        record.canonical = plain(canonical);
        if ("ok" in canonical) record.canonicalDigest = api.computeCanonicalDigestV2(canonical.ok);
      }
      profiles[name] = record;
    }
    const each = (inputs, fn) => Object.fromEntries(inputs.map((x) => [x, plain(outcome(() => fn(x)))]));
    return {
      profiles,
      normalizeHexColor: each(HEX, api.normalizeHexColor),
      isValidHexColor: each(HEX, api.isValidHexColor),
      isValidExplicitLength: each(LENGTHS, api.isValidExplicitLength),
      toUnitlessPx: each(LENGTHS, api.toUnitlessPx),
      isValidFontStack: each(FONTS, api.isValidFontStack),
      parseThemeJson: each(JSON_TEXTS, api.parseThemeJson),
    };
  },
  runPaletteCases(cases, api) {
    return {
      syntaxCategories: [...api.SYNTAX_CATEGORIES],
      validate: Object.fromEntries(cases.map(({ name, value }) => [name, plain(outcome(() => api.validateSyntaxCategoryPalette(value)))])),
    };
  },
};
