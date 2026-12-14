import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain ESM tool without type declarations
import { REPOSITORY, provenance, sha256, sha256sums, tarballName } from "../tools/release-assets.mjs";

const repoFile = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

describe("release assets", () => {
  it("names the tarball the way npm pack and .rs9/releases.toml do", () => {
    const version = JSON.parse(repoFile("package.json")).version;
    expect(tarballName(version)).toBe(`knowledge-forge-ai-theme-forge-odysseus-${version}.tgz`);
    expect(repoFile(".rs9/releases.toml")).toContain('name = "knowledge-forge-ai-theme-forge-odysseus-{version}.tgz"');
    expect(repoFile(".rs9/project.toml")).toContain(`repository = "${REPOSITORY}"`);
  });

  it("binds the tag, commit, tree and tarball digest in PROVENANCE.json", () => {
    const bytes = Buffer.from("tarball bytes");
    const document = JSON.parse(provenance({
      tag: "v0.1.0", commit: "a".repeat(40), tree: "b".repeat(40), tarball: "pkg.tgz", bytes,
    }));
    expect(document).toEqual({
      assets: [{ name: "pkg.tgz", sha256: sha256(bytes), size: bytes.length }],
      release: { mergedMainTree: "b".repeat(40), repository: REPOSITORY, tag: "v0.1.0", tagTarget: "a".repeat(40) },
    });
    expect(() => provenance({ tag: "v0.1.0", commit: "abc", tree: "b".repeat(40), tarball: "pkg.tgz", bytes }))
      .toThrow("commit must be a full SHA-1");
  });

  it("lists every file in SHA256SUMS sorted by name", () => {
    const sums = sha256sums({ b: Buffer.from("2"), a: Buffer.from("1") });
    expect(sums).toBe(`${sha256(Buffer.from("1"))}  a\n${sha256(Buffer.from("2"))}  b\n`);
  });
});
