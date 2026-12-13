import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { tags } from "@lezer/highlight";
import { EDITOR_MODULE_TYPES, editorModuleSource } from "../src/editor-module.js";
import { MATH_RENDER_MODULE_TYPES, mathRenderModuleSource, TEMML_RENDER_OPTIONS } from "../src/math-render.js";
import {
  TEMML_LICENSE_SHA256,
  TEMML_LICENSE_TEXT,
  TEMML_LOCAL_CSS,
  TEMML_LOCAL_CSS_SHA256,
  TEMML_VERSION,
  TEMML_WOFF2_BASE64,
  TEMML_WOFF2_SHA256,
} from "../src/temml-assets.js";

const sha256 = (bytes: string | Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const golden = (name: string) => readFileSync(new URL(`./golden/${name}`, import.meta.url), "utf8");

// Written inside the repository so `temml` resolves from its node_modules.
const dir = mkdtempSync(join(new URL("..", import.meta.url).pathname, ".shared-assets-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const load = async (name: string, source: string) => {
  const file = join(dir, name);
  writeFileSync(file, source);
  return import(pathToFileURL(file).href);
};

describe("Temml assets", () => {
  it("match the installed temml package and their recorded digests", () => {
    const temml = new URL("../node_modules/temml/", import.meta.url);
    expect(JSON.parse(readFileSync(new URL("package.json", temml), "utf8")).version).toBe(TEMML_VERSION);
    expect(TEMML_LOCAL_CSS).toBe(readFileSync(new URL("dist/Temml-Local.css", temml), "utf8"));
    expect(TEMML_WOFF2_BASE64).toBe(readFileSync(new URL("dist/Temml.woff2", temml)).toString("base64"));
    expect(TEMML_LICENSE_TEXT).toBe(readFileSync(new URL("LICENSE", temml), "utf8"));
    expect(sha256(TEMML_LOCAL_CSS)).toBe(TEMML_LOCAL_CSS_SHA256);
    expect(sha256(Buffer.from(TEMML_WOFF2_BASE64, "base64"))).toBe(TEMML_WOFF2_SHA256);
    expect(sha256(TEMML_LICENSE_TEXT)).toBe(TEMML_LICENSE_SHA256);
  });
});

describe("editor module", () => {
  const source = editorModuleSource({ producer: "Theme Forge Stellar Loom", stylesheet: "editor/theme.css" });

  it("matches the module Stellar Loom shipped before the move", () => {
    expect(source).toBe(golden("editor-module-stellar-loom.js"));
    expect(EDITOR_MODULE_TYPES).toBe(golden("editor-module.d.ts"));
  });

  it("builds a theme and highlight style from the site's own CodeMirror tags", async () => {
    const { editorTheme } = await load("editor.mjs", source);
    const seen: { theme?: Record<string, Record<string, string>>; specs?: Array<{ tag: unknown[]; color: string }> } = {};
    const extensions = editorTheme({
      EditorView: { theme: (spec: Record<string, Record<string, string>>) => { seen.theme = spec; return "theme"; } },
      HighlightStyle: { define: (specs: Array<{ tag: unknown[]; color: string }>) => { seen.specs = specs; return "style"; } },
      syntaxHighlighting: (style: unknown) => `highlight(${style})`,
      tags,
    });
    expect(extensions).toEqual(["theme", "highlight(style)"]);
    expect(seen.theme!["&"]!.backgroundColor).toBe("var(--tfos-editor-background)");
    const all = seen.specs!.flatMap((s) => s.tag);
    expect(all).toContain(tags.keyword);
    expect(all).toContain(tags.function(tags.variableName));
    expect(seen.specs!.every((s) => /^var\(--tfos-editor-syntax-[a-z]+\)$/.test(s.color))).toBe(true);
  });

  it("refuses a tag set that lacks a tag the theme uses", async () => {
    const { editorTheme } = await load("editor-missing.mjs", source);
    const { keyword: _keyword, ...missing } = tags as unknown as Record<string, unknown>;
    expect(() => editorTheme({ EditorView: { theme: () => 0 }, HighlightStyle: { define: () => 0 }, syntaxHighlighting: () => 0, tags: missing })).toThrow(/Unknown highlight tag: keyword/);
  });

  it("rejects producer or stylesheet text that could break out of a comment", () => {
    expect(() => editorModuleSource({ producer: "x\n*/", stylesheet: "editor/theme.css" })).toThrow(/Unsafe/);
    expect(() => editorModuleSource({ producer: "Theme Forge", stylesheet: "a*/b" })).toThrow(/Unsafe/);
  });
});

describe("math render module", () => {
  const source = mathRenderModuleSource("Theme Forge Solar Sail");

  it("renders inline and display MathML with the TeX annotation", async () => {
    const { renderMath } = await load("render.mjs", source);
    expect(renderMath("x^2")).toMatch(/^<math><semantics>/);
    expect(renderMath("x^2", { display: true })).toMatch(/^<math [^>]*display="block"/);
    expect(renderMath("\\alpha")).toContain('<annotation encoding="application/x-tex">\\alpha</annotation>');
  });

  it("throws on invalid TeX and on non-string input", async () => {
    const { renderMath } = await load("render-errors.mjs", source);
    expect(() => renderMath("\\frac{1")).toThrow(/Unexpected end of input/);
    expect(() => renderMath(42)).toThrow(/expects TeX source/);
  });

  it("declares its types and the shared render options", () => {
    expect(MATH_RENDER_MODULE_TYPES).toContain("renderMath(tex: string, options?: { display?: boolean }): string");
    expect(TEMML_RENDER_OPTIONS).toEqual({ annotate: true, throwOnError: true });
    expect(source).toContain('annotate: true, throwOnError: true');
    expect(() => mathRenderModuleSource("x\ny")).toThrow(/Unsafe/);
  });
});
