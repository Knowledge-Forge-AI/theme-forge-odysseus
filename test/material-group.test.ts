/**
 * The optional `material` group of tf-paired-profile-v2.
 *
 * Validator-level cases ported from Solar Sail's material tests. The
 * projection checks (how Sail and Loom report material) stay with Sail.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  canonicalizeProfileV2,
  computeCanonicalDigestV2,
  validatePairedProfileV2,
  type PairedProfileV2,
} from "../src/paired-v2/index.js";

type LooseProfile = PairedProfileV2 & { material?: any };

const baseBytes = readFileSync(new URL("./fixtures/profiles/terminal-nova.profile.json", import.meta.url), "utf8");

function baseProfile(): LooseProfile {
  return JSON.parse(baseBytes) as LooseProfile;
}

function materialProfile(): LooseProfile {
  return {
    ...baseProfile(),
    material: {
      light: { panelAlpha: 0.9, borderAlpha: 0.7, blur: "12px", saturation: 1.1, reducedTransparency: "preserve" },
      dark: { panelAlpha: 0.86, borderAlpha: 0, blur: "0px", saturation: 2, reducedTransparency: "reduce" },
    },
  };
}

describe("paired-v2 material group", () => {
  it("leaves profiles without material valid and unchanged", () => {
    const profile = baseProfile();
    expect(profile.material).toBeUndefined();
    const result = validatePairedProfileV2(profile);
    expect(result.valid).toBe(true);
    expect(result.profile).not.toHaveProperty("material");
  });

  it("accepts and keeps authored light and dark material", () => {
    const profile = materialProfile();
    const result = validatePairedProfileV2(profile);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.profile?.material).toEqual(profile.material);
  });

  it("accepts one mode alone and the boundary values", () => {
    const profile = baseProfile();
    profile.material = { dark: { panelAlpha: 1, borderAlpha: 0, blur: "64px", saturation: 0 } };
    expect(validatePairedProfileV2(profile).valid).toBe(true);
  });

  it("makes explicit material part of the canonical identity", () => {
    const omitted = baseProfile();
    const explicit: LooseProfile = { ...baseProfile(), material: { light: { panelAlpha: 1, blur: "0px" } } };
    const omittedCanonical = canonicalizeProfileV2(omitted);
    const explicitCanonical = canonicalizeProfileV2(explicit);
    expect(explicitCanonical).not.toBe(omittedCanonical);
    expect(computeCanonicalDigestV2(explicitCanonical)).not.toBe(computeCanonicalDigestV2(omittedCanonical));
  });

  it("rejects invalid material values and closed-schema violations", () => {
    const cases: Array<[string, (profile: LooseProfile) => void]> = [
      ["non-object material", (profile) => { profile.material = "glass"; }],
      ["array material", (profile) => { profile.material = []; }],
      ["non-object mode", (profile) => { profile.material = { light: 0.5 }; }],
      ["boolean alpha", (profile) => { profile.material = { light: { panelAlpha: true } }; }],
      ["alpha above one", (profile) => { profile.material = { light: { panelAlpha: 1.01 } }; }],
      ["negative border alpha", (profile) => { profile.material = { dark: { borderAlpha: -0.01 } }; }],
      ["blur in rem", (profile) => { profile.material = { light: { blur: "1rem" } }; }],
      ["blur above 64px", (profile) => { profile.material = { light: { blur: "64.1px" } }; }],
      ["saturation above two", (profile) => { profile.material = { dark: { saturation: 2.01 } }; }],
      ["non-finite saturation", (profile) => { profile.material = { dark: { saturation: Number.NaN } }; }],
      ["negative zero alpha", (profile) => { profile.material = { light: { panelAlpha: -0 } }; }],
      ["invalid reduced transparency", (profile) => { profile.material = { light: { reducedTransparency: "fallback" } }; }],
      ["unknown material field", (profile) => { profile.material = { light: { tint: 0.5 } }; }],
      ["unknown material mode", (profile) => { profile.material = { high: { panelAlpha: 0.5 } }; }],
    ];
    for (const [label, mutate] of cases) {
      const profile = baseProfile();
      mutate(profile);
      const result = validatePairedProfileV2(profile);
      expect(result.valid, label).toBe(false);
      expect(result.errors.length, label).toBeGreaterThan(0);
    }
  });

  it("rejects accessor and custom-prototype material objects", () => {
    const accessor = baseProfile();
    accessor.material = { light: {} };
    Object.defineProperty(accessor.material.light, "panelAlpha", { enumerable: true, get: () => 0.5 });
    expect(validatePairedProfileV2(accessor).valid).toBe(false);

    const prototype = baseProfile();
    prototype.material = { light: Object.create({ panelAlpha: 0.5 }) };
    expect(validatePairedProfileV2(prototype).valid).toBe(false);
  });
});
