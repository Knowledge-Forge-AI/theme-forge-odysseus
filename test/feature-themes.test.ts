/**
 * Math and code editor themes (spec step 6).
 *
 * The Terminal Nova inputs are the real colors from Terminal Nova's Stellar
 * Loom theme (`tools/source/sttn/v0.4/terminal-nova.theme.json`, token set
 * `forge-console`, accent `cyan`): code background, body, muted, border,
 * focus, accent, panel and selection, plus the six categories its code
 * syntax theme colors. That is what Loom's adapter will pass.
 */
import { tags } from "@lezer/highlight";
import { describe, expect, it } from "vitest";
import {
  codeMirrorHighlightSpecs,
  codeMirrorThemeSpec,
  contrastRatio,
  deriveEditorTheme,
  deriveMathTheme,
  EDITOR_HIGHLIGHT_TAGS,
  EditorThemeError,
  editorThemeCss,
  mathThemeCss,
  mixHexColors,
  normalizeHex,
  SYNTAX_CATEGORIES,
  type EditorThemeInput,
} from "../src/index.js";

const TERMINAL_NOVA_EDITOR: EditorThemeInput = {
  light: {
    background: "#faf1e8", foreground: "#262a33", mutedForeground: "#625a55", border: "#9d9187",
    focus: "#126475", accent: "#126475", panelBackground: "#eee4da", selection: "#d8f2f3",
    syntax: { keyword: "#8d3267", string: "#126475", comment: "#625a55", function: "#9c3e0b", variable: "#524598", constant: "#756014" },
  },
  dark: {
    background: "#15181e", foreground: "#eee9e3", mutedForeground: "#b9b4ad", border: "#50535d",
    focus: "#69d3e4", accent: "#69d3e4", panelBackground: "#262a33", selection: "#14333c",
    syntax: { keyword: "#f1a8cd", string: "#83d9dd", comment: "#b9b4ad", function: "#ffac75", variable: "#c6b2f3", constant: "#e5cf8a" },
  },
};

const STARLIGHT = { light: ":root[data-theme='light']", dark: ":root" };

describe("color mixing", () => {
  it("returns the background at 0 and the foreground at 1", () => {
    expect(mixHexColors("#ffffff", "#000000", 0)).toBe("#000000");
    expect(mixHexColors("#ffffff", "#000000", 1)).toBe("#ffffff");
    expect(mixHexColors("#fff", "#000", 0.5)).toBe("#808080");
  });

  it("rejects invalid colors and weights", () => {
    expect(() => mixHexColors("red", "#000000", 0.5)).toThrow(TypeError);
    expect(() => mixHexColors("#ffffff", "#000000", 1.5)).toThrow(RangeError);
    expect(() => mixHexColors("#ffffff", "#000000", Number.NaN)).toThrow(RangeError);
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
  });
});

describe("editor theme", () => {
  const theme = deriveEditorTheme(TERMINAL_NOVA_EDITOR);

  it("keeps the code block's own colors, so a block and an editor match", () => {
    for (const mode of ["light", "dark"] as const) {
      const input = TERMINAL_NOVA_EDITOR[mode];
      const tokens = theme[mode];
      expect(tokens.background).toBe(input.background);
      expect(tokens.foreground).toBe(input.foreground);
      expect(tokens.selection).toBe(input.selection);
      for (const [category, color] of Object.entries(input.syntax)) {
        expect(tokens.syntax[category as keyof typeof tokens.syntax]).toBe(color);
      }
    }
  });

  it("uses the foreground for categories the theme doesn't color", () => {
    for (const category of ["number", "type", "punctuation", "tag", "attribute"] as const) {
      expect(theme.dark.syntax[category]).toBe("#eee9e3");
      expect(theme.light.syntax[category]).toBe("#262a33");
    }
  });

  it("mixes the selection from the focus color when none is given", () => {
    const { selection: _drop, ...dark } = TERMINAL_NOVA_EDITOR.dark;
    const derived = deriveEditorTheme({ ...TERMINAL_NOVA_EDITOR, dark });
    expect(derived.dark.selection).toBe(mixHexColors("#69d3e4", "#15181e", 0.3));
  });

  it("keeps every text color readable on the background and active line", () => {
    for (const mode of ["light", "dark"] as const) {
      const t = theme[mode];
      for (const color of [t.foreground, ...SYNTAX_CATEGORIES.map((c) => t.syntax[c])]) {
        expect(contrastRatio(color, t.background, "strict")!).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(color, t.activeLine, "strict")!).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(color, t.selection, "strict")!).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(color, t.searchMatch, "strict")!).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(color, t.matchingBracket, "strict")!).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("fails closed, listing every contrast problem", () => {
    const bad: EditorThemeInput = {
      ...TERMINAL_NOVA_EDITOR,
      dark: { ...TERMINAL_NOVA_EDITOR.dark, mutedForeground: "#30333a", syntax: { ...TERMINAL_NOVA_EDITOR.dark.syntax, comment: "#2a2d34" } },
    };
    let error: unknown;
    try {
      deriveEditorTheme(bad);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(EditorThemeError);
    const problems = (error as EditorThemeError).problems;
    expect(problems.some((p) => p.startsWith("dark: syntax.comment #2a2d34 on background"))).toBe(true);
    expect(problems.some((p) => p.startsWith("dark: line numbers #30333a on background"))).toBe(true);
    expect(problems.every((p) => p.startsWith("dark:"))).toBe(true);
  });

  it("rejects unknown keys, categories and invalid colors", () => {
    expect(() => deriveEditorTheme({ ...TERMINAL_NOVA_EDITOR, sepia: TERMINAL_NOVA_EDITOR.dark } as unknown as EditorThemeInput)).toThrow(/Unknown editor input mode sepia/);
    expect(() => deriveEditorTheme({ ...TERMINAL_NOVA_EDITOR, dark: { ...TERMINAL_NOVA_EDITOR.dark, glow: "#ffffff" } as never })).toThrow(/Unknown editor input dark.glow/);
    expect(() => deriveEditorTheme({ ...TERMINAL_NOVA_EDITOR, dark: { ...TERMINAL_NOVA_EDITOR.dark, syntax: { regex: "#ffffff" } as never } })).toThrow(/Unknown syntax category dark.syntax.regex/);
    expect(() => deriveEditorTheme({ ...TERMINAL_NOVA_EDITOR, dark: { ...TERMINAL_NOVA_EDITOR.dark, background: "rgb(0 0 0)" } })).toThrow(/Invalid color for dark.background/);
  });

  it("emits stable CSS custom properties", async () => {
    await expect(editorThemeCss(theme, STARLIGHT)).toMatchFileSnapshot("./golden/editor-theme-terminal-nova.css");
  });

  it("refuses selectors and values that could escape a rule", () => {
    expect(() => editorThemeCss(theme, { light: "} body {", dark: ":root" })).toThrow(/Unsafe CSS selector/);
  });

  it("gives CodeMirror only variables the CSS defines", () => {
    const css = editorThemeCss(theme, STARLIGHT);
    const defined = new Set([...css.matchAll(/^\s+(--tfos-editor-[a-z-]+):/gm)].map((m) => m[1]));
    const used = new Set<string>();
    for (const style of Object.values(codeMirrorThemeSpec())) {
      for (const value of Object.values(style)) for (const m of value.matchAll(/var\((--[a-z-]+)\)/g)) used.add(m[1]!);
    }
    for (const spec of codeMirrorHighlightSpecs(tags as unknown as Record<string, unknown>)) {
      used.add(/var\((--[a-z-]+)\)/.exec(spec.color)![1]!);
    }
    expect(used.size).toBeGreaterThan(20);
    for (const name of used) expect(defined.has(name), name).toBe(true);
  });

  it("resolves every highlight tag against the real @lezer/highlight tags", () => {
    const specs = codeMirrorHighlightSpecs(tags as unknown as Record<string, unknown>);
    expect(specs.map((s) => /syntax-([a-z]+)/.exec(s.color)![1]).sort()).toEqual([...SYNTAX_CATEGORIES].sort());
    const all = specs.flatMap((s) => s.tag);
    expect(all).toContain(tags.keyword);
    expect(all).toContain(tags.function(tags.variableName));
    expect(all).toContain(tags.function(tags.definition(tags.variableName)));
    expect(new Set(all).size).toBe(all.length);
    expect(EDITOR_HIGHLIGHT_TAGS.findIndex((e) => e.category === "function"))
      .toBeGreaterThan(EDITOR_HIGHLIGHT_TAGS.findIndex((e) => e.category === "variable"));
  });

  it("fails closed when a named tag doesn't exist", () => {
    const { keyword: _drop, ...partial } = tags as unknown as Record<string, unknown>;
    expect(() => codeMirrorHighlightSpecs(partial)).toThrow(/Unknown highlight tag: keyword/);
  });
});

describe("math theme", () => {
  const input = {
    light: { text: "#262A33", muted: "#625a55", accent: "#126475" },
    dark: { text: "#eee9e3", muted: "#b9b4ad", accent: "#69d3e4" },
  };

  it("normalizes colors and defaults the display margin", () => {
    const tokens = deriveMathTheme(input);
    expect(tokens.light).toEqual({ color: "#262a33", tagColor: "#625a55", linkColor: "#126475" });
    expect(tokens.displayMarginBlock).toBe("1em");
    expect(deriveMathTheme({ ...input, displayMarginBlock: "var(--sl-content-gap-y)" }).displayMarginBlock).toBe("var(--sl-content-gap-y)");
  });

  it("emits stable CSS for both modes", async () => {
    await expect(mathThemeCss(deriveMathTheme(input), STARLIGHT)).toMatchFileSnapshot("./golden/math-theme-terminal-nova.css");
  });

  it("puts the display margin in both mode blocks", () => {
    const css = mathThemeCss(deriveMathTheme(input), STARLIGHT);
    expect(css.match(/--tfos-math-display-margin-block: 1em;/g)).toHaveLength(2);
  });

  it("rejects bad lengths, keys and colors", () => {
    expect(() => deriveMathTheme({ ...input, displayMarginBlock: "1em; color: red" })).toThrow(/CSS length/);
    expect(() => deriveMathTheme({ ...input, displayMarginBlock: "calc(1em)" })).toThrow(/CSS length/);
    expect(() => deriveMathTheme({ ...input, size: "2em" } as never)).toThrow(/Unknown math input size/);
    expect(() => deriveMathTheme({ ...input, dark: { ...input.dark, text: "white" } })).toThrow(/Invalid color for dark.text/);
  });
});
