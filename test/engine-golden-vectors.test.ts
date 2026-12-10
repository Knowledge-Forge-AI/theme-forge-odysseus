/**
 * Proves that Odysseus's building blocks reproduce both engines' current
 * behavior byte for byte.
 *
 * The fixtures in `test/golden/` are copied unchanged from the engines'
 * golden-vector tests (Solar Sail `test/golden/sail-golden-vectors.json`,
 * Stellar Loom `test/golden/loom-golden-vectors.json`). Each engine encoding
 * is rebuilt here from library parts, exactly as the engine would compose it
 * after migrating.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  compareLocaleEn,
  compareUtf16,
  compareUtf8Bytes,
  contrastRatio,
  domainSha256,
  encodeSortedCompact,
  parseHexColor,
  preflightMemberPaths,
  relativeLuminance,
  serializeCompact,
  serializePretty,
  sha256Hex,
  sortKeysRebuild,
  validateMemberPath,
  type MemberPathPolicy,
} from "../src/index.js";

type Attempt = { ok: unknown } | { error: string };
type Golden = {
  encodings: Record<string, Record<string, Attempt | string | null>>;
  keyOrders: Record<string, string[]>;
  color: {
    parseHexColor: Record<string, unknown>;
    grayLuminance: Record<string, number>;
    contrast: Array<{ a: string; b: string; ratio: unknown }>;
  };
  paths: Record<string, Record<string, Attempt>>;
  digests?: Record<string, { compiler: string; v2: string }>;
};

const load = (name: string) =>
  JSON.parse(readFileSync(new URL(`./golden/${name}`, import.meta.url), "utf8")) as Golden;
const sail = load("sail-golden-vectors.json");
const loom = load("loom-golden-vectors.json");

/** The inputs both engines' tests used, keyed the same way. */
const KEYS = ["b", "B", "a", "_", "10", "2", "-1", "01", "é", "！", "\u{1f600}", "Z", ""];
const OBJECT_INPUTS: Record<string, string> = {
  mixedKeys: JSON.stringify(Object.fromEntries(KEYS.map((k, i) => [k, i]))),
  nested: '{"z":[{"b":1,"a":[2,{"d":null,"c":true}]}],"a":{}}',
  emptyObject: "{}",
  emptyArray: "[]",
  protoKey: '{"b":1,"__proto__":{"x":1},"a":2}',
  unicodeValues: '{"text":"é\\u00e9\\ud83d\\ude00\\u2028","n":-0.0,"f":1.5e-7}',
};
const parse = (name: string) => JSON.parse(OBJECT_INPUTS[name]!) as unknown;

function attempt(fn: () => unknown): Attempt {
  try {
    const result = fn();
    return { ok: result === undefined ? "returned-undefined" : result };
  } catch (error) {
    const e = error as { code?: unknown; name?: unknown; message?: unknown };
    return { error: `${String(e.name)}:${String(e.code ?? "")}:${String(e.message)}` };
  }
}
const okValue = (a: Attempt | string | null | undefined) => (a && typeof a === "object" && "ok" in a ? a.ok : undefined);
const num = (n: number) => (Number.isNaN(n) ? "NaN" : n);

describe("Solar Sail golden vectors, rebuilt from Odysseus", () => {
  const localeAssign = (v: unknown) => serializePretty(sortKeysRebuild(v, compareLocaleEn, "assign"));

  for (const name of Object.keys(OBJECT_INPUTS)) {
    it(`encodes ${name} like Sail`, () => {
      const g = sail.encodings[name]!;
      expect(okValue(g.canonicalizeJson)).toBe(localeAssign(parse(name)));
      expect(g.canonicalizeJsonSha256).toBe(sha256Hex(localeAssign(parse(name))));
      expect(okValue(g.canonicalizeProfile)).toBe(localeAssign(parse(name)));
      expect(okValue(g.sortKeysUnsignedUtf8)).toBe(
        serializeCompact(sortKeysRebuild(parse(name), compareUtf8Bytes, "assign")),
      );
      // Paired-v2's safety checks stay in Sail for now; where they refused an
      // input, the encoder never ran, so there is nothing to compare.
      const v2 = okValue(g.canonicalizeProfileV2);
      if (v2 === undefined) {
        expect(g.canonicalizeProfileV2).toHaveProperty("error");
      } else {
        const encoded = `${encodeSortedCompact(parse(name), compareUtf8Bytes)}\n`;
        expect(v2).toBe(encoded);
        expect(okValue(g.canonicalDigestV2)).toBe(domainSha256("tf-paired-profile-v2\n", encoded));
      }
    });
  }

  it("orders keys like Sail", () => {
    expect([...KEYS].sort(compareLocaleEn)).toEqual(sail.keyOrders.localeEn);
    expect([...KEYS].sort(compareUtf8Bytes)).toEqual(sail.keyOrders.utf8Bytes);
    expect([...KEYS].sort(compareUtf16)).toEqual(sail.keyOrders.utf16Default);
  });

  it("parses colors and computes contrast like Sail (strict)", () => {
    for (const [hex, expected] of Object.entries(sail.color.parseHexColor)) {
      expect(parseHexColor(hex, "strict")).toEqual(expected);
    }
    for (const [c, expected] of Object.entries(sail.color.grayLuminance)) {
      expect(relativeLuminance([Number(c), Number(c), Number(c)], 0.03928)).toBe(expected);
    }
    for (const { a, b, ratio } of sail.color.contrast) expect(contrastRatio(a, b, "strict")).toBe(ratio);
  });

  it("checks member paths like Sail", () => {
    const policy: MemberPathPolicy = { preset: "solar-sail", lockFileName: ".tfss-write-lock" };
    for (const [path, expected] of Object.entries(sail.paths.validateMemberPath!)) {
      expect(attempt(() => validateMemberPath(path, policy))).toEqual(expected);
    }
    const p = sail.paths.preflight!;
    expect(attempt(() => preflightMemberPaths(new Map([["A.css", "a"], ["a.css", "b"]]), policy))).toEqual(p.caseCollision);
    expect(attempt(() => preflightMemberPaths(new Map([["é.css", "a"], ["é.css", "b"]]), policy))).toEqual(p.nfcCollision);
    expect(attempt(() => preflightMemberPaths(new Map([["a", "x"], ["a/b", "y"]]), policy))).toEqual(p.fileUnderFile);
    expect(attempt(() => preflightMemberPaths(new Map(), policy))).toEqual(p.empty);
    expect(attempt(() => preflightMemberPaths(new Map([["a.css", "x"], ["b/c.css", "y"]]), policy))).toEqual(p.ok);
  });
});

describe("Stellar Loom golden vectors, rebuilt from Odysseus", () => {
  const pretty = (v: unknown, compare: typeof compareUtf16, mode: "assign" | "from-entries") =>
    serializePretty(sortKeysRebuild(v, compare, mode));

  for (const name of Object.keys(OBJECT_INPUTS)) {
    it(`encodes ${name} like Loom`, () => {
      const g = loom.encodings[name]!;
      expect(okValue(g.v2SortKeysDeepPretty)).toBe(pretty(parse(name), compareUtf16, "assign"));
      expect(okValue(g.catalogSortPretty)).toBe(pretty(parse(name), compareUtf8Bytes, "from-entries"));
      expect(okValue(g.codeSortPretty)).toBe(pretty(parse(name), compareUtf8Bytes, "from-entries"));
      expect(okValue(g.exchangeV1SortJsonPretty)).toBe(pretty(parse(name), compareUtf16, "from-entries"));
      expect(okValue(g.exchangeV1CanonicalJson)).toBe(pretty(parse(name), compareUtf16, "from-entries"));
      expect(okValue(g.exchangeV2CanonicalJson)).toBe(pretty(parse(name), compareUtf8Bytes, "from-entries"));
      expect(okValue(g.exchangeCodeCanonicalJson)).toBe(pretty(parse(name), compareUtf8Bytes, "from-entries"));
      expect(okValue(g.catalogExecutableCanonical)).toBe(
        serializeCompact(sortKeysRebuild(parse(name), compareUtf8Bytes, "from-entries")),
      );
    });
  }

  it("hashes like Loom", () => {
    for (const [input, { compiler, v2 }] of Object.entries(loom.digests!)) {
      expect(sha256Hex(input)).toBe(compiler);
      expect(sha256Hex(input)).toBe(v2);
    }
  });

  it("orders keys like Loom", () => {
    expect([...KEYS].sort(compareUtf8Bytes)).toEqual(loom.keyOrders.exchangeV2CompareUtf8);
    expect([...KEYS].sort(compareUtf8Bytes)).toEqual(loom.keyOrders.exchangeCodeCompareUtf8);
    expect([...KEYS].sort(compareUtf16)).toEqual(loom.keyOrders.utf16Default);
  });

  it("parses colors and computes contrast like Loom (legacy slices)", () => {
    for (const [hex, expected] of Object.entries(loom.color.parseHexColor)) {
      expect(parseHexColor(hex, "legacy-slices").map(num)).toEqual(expected);
    }
    for (const [c, expected] of Object.entries(loom.color.grayLuminance)) {
      expect(relativeLuminance([Number(c), Number(c), Number(c)], 0.04045)).toBe(expected);
    }
    for (const { a, b, ratio } of loom.color.contrast) expect(num(contrastRatio(a, b, "legacy-slices"))).toBe(ratio);
  });

  it("checks member paths like both Loom writers", () => {
    const asWriter = (policy: MemberPathPolicy, path: string): Attempt => {
      const result = attempt(() => validateMemberPath(path, policy));
      return "ok" in result ? { ok: "accepted" } : result;
    };
    for (const [path, expected] of Object.entries(loom.paths.writeThemePackage!)) {
      expect(asWriter({ preset: "stellar-loom-v1" }, path)).toEqual(expected);
    }
    for (const [path, expected] of Object.entries(loom.paths.writeV2Files!)) {
      expect(asWriter({ preset: "stellar-loom-v2" }, path)).toEqual(expected);
    }
  });
});

describe("Both engines agree where the spec says they do", () => {
  it("gives identical luminance for all 8-bit values under either threshold", () => {
    for (let c = 0; c < 256; c += 1) {
      expect(relativeLuminance([c, c, c], 0.03928)).toBe(relativeLuminance([c, c, c], 0.04045));
    }
  });
});
