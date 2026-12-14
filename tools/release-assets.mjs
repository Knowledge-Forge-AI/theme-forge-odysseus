#!/usr/bin/env node
// Builds the GitHub Release files RS9's npm-package-archive.v1alpha1 profile
// authenticates (see .rs9/releases.toml):
//   knowledge-forge-ai-theme-forge-odysseus-<version>.tgz  (npm pack)
//   PROVENANCE.json  (repository, tag, tag commit, tag tree, asset digest)
//   NOTICE           (byte-identical to the tagged and packaged NOTICE)
//   SHA256SUMS       (covers the three files above)
//
// Run from a clean checkout of the release tag:
//   git checkout v0.1.0 && npm ci && node tools/release-assets.mjs --out <empty dir>
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const REPOSITORY = "Knowledge-Forge-AI/theme-forge-odysseus";

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function tarballName(version) {
  return `knowledge-forge-ai-theme-forge-odysseus-${version}.tgz`;
}

export function provenance({ tag, commit, tree, tarball, bytes }) {
  for (const [name, value] of [["commit", commit], ["tree", tree]]) {
    if (!/^[0-9a-f]{40}$/.test(value)) throw new Error(`${name} must be a full SHA-1`);
  }
  const document = {
    assets: [{ name: tarball, sha256: sha256(bytes), size: bytes.length }],
    release: { mergedMainTree: tree, repository: REPOSITORY, tag, tagTarget: commit },
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

export function sha256sums(files) {
  return Object.keys(files)
    .sort()
    .map((name) => `${sha256(files[name])}  ${name}\n`)
    .join("");
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function main(argv) {
  const at = argv.indexOf("--out");
  const out = at >= 0 ? argv[at + 1] : undefined;
  if (!out || argv.length !== 2) throw new Error("usage: release-assets.mjs --out <empty dir>");
  mkdirSync(out, { recursive: true });
  if (readdirSync(out).length) throw new Error(`${out} is not empty`);

  const version = JSON.parse(readFileSync("package.json", "utf8")).version;
  const tag = `v${version}`;
  if (git("status", "--porcelain", "--untracked-files=no")) throw new Error("tracked files have local changes");
  const commit = git("rev-parse", "HEAD");
  if (git("rev-parse", `${tag}^{commit}`) !== commit) throw new Error(`HEAD is not ${tag}`);
  const tree = git("rev-parse", "HEAD^{tree}");

  execFileSync("npm", ["run", "build"], { stdio: "inherit" });
  const packed = JSON.parse(execFileSync("npm", ["pack", "--json", "--pack-destination", out], { encoding: "utf8" }));
  const tarball = tarballName(version);
  if (packed.length !== 1 || packed[0].filename !== tarball) throw new Error(`npm pack did not write ${tarball}`);

  const files = {
    [tarball]: readFileSync(join(out, tarball)),
    NOTICE: readFileSync("NOTICE"),
  };
  files["PROVENANCE.json"] = Buffer.from(provenance({ tag, commit, tree, tarball, bytes: files[tarball] }));
  writeFileSync(join(out, "NOTICE"), files.NOTICE);
  writeFileSync(join(out, "PROVENANCE.json"), files["PROVENANCE.json"]);
  writeFileSync(join(out, "SHA256SUMS"), sha256sums(files));
  process.stdout.write(sha256sums(files));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`release-assets: ${error.message}\n`);
    process.exit(1);
  }
}
