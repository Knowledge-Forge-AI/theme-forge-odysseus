# Theme Forge Odysseus: shared engine library

Status: Draft 9, December 10, 2026. Draft 9 records step 7: both Terminal
Nova themes adopt the features against locally packed engine archives while
the engine releases are held, and Loom's math integration now fails the
build on invalid TeX on Astro releases before 7.5. Draft 8 recorded that step 6 is done:
Solar Sail's adapter (Sail #17) and Stellar Loom's switch to the shared
pieces (Loom #21). Draft 7 recorded Stellar Loom's adapter for step 6, the
decisions for Solar Sail's, and the pieces both adapters share that moved
into the library. Draft 6 recorded the library half of
step 6: the math and code editor themes, and what building them showed.
Draft 5 recorded the math pipeline spike, the Sail 0.4.0 and Loom 0.6.0
release sources, and Loom's new legal profile. Draft 4 recorded that migration steps 1 to 4 are done and how
Loom's pinned files were handled. Draft 3 recorded the
golden-vector results, Nebular's and RS9's archive checks, and the renderer
and editor choices. An independent adversarial review of
draft 1, checked against the code, changed D1, D3 and D4 and the migration
plan, and replaced the regression gate. The name is Theme Forge Odysseus (TFOS);
see [Name](#name).

## Summary

Stellar Loom (tfsl) and Solar Sail (tfss) each generate a theme package:
Loom for Astro Starlight, and Sail for Tailwind v4 with shadcn/ui. They
duplicate foundational code, and Sail owns a design profile that it projects
into both engines' formats. This spec creates one library both engines build
from. It holds:

1. the foundations both engines duplicate today;
2. the core of the target-neutral design profile, and the syntax palette;
3. two new optional features, math typesetting and a themed code editor,
   which Terminal Nova can then adopt.

Each engine keeps its own:
- CLI;
- theme schemas and validators;
- package writer;
- named digest encodings;
- target-specific output.

## Evidence

Based on Loom 0.5.0 and Sail 0.3.0 as published on `main` on December 7,
2026. Paths are relative to each repository.

| Area | Loom | Sail |
| --- | --- | --- |
| Color math | `src/compiler/contrast.ts` | `src/validator.ts` (`parseHexColor`, `relativeLuminance`, `calculateContrastRatio`) |
| Canonical JSON and digests | at least ten encodings (below) | at least five (below) |
| Member path checks | `generator/writer.ts` (v1); `generator/v2-writer.ts:40` (v2 allowlist) | `writer.ts:13` |
| License and notice text | `generator/legal.ts` | `legal.ts` |
| Design profile | none; it consumes Sail's projection | `paired-v2/`, projecting to `solar-sail` and `stellar-loom` |
| Syntax colors | `syntax/palette.ts` | `paired-v2/mapping.ts` (`syntaxRoles`, `chromeRoles`) |

Both engines have no runtime dependencies, and both build with
`tsc -p tsconfig.build.json` on Node ≥ 22. The 11 syntax categories in
Loom's palette match Sail's `syntaxRoles`.

### Constraints the extraction has to respect

**C1. Loom pins its own source.** Loom's catalogs record SHA-256 digests of
their own source files:
- `src/v2/catalog.ts:24-36` pins `v2/canonical.ts`, `generator/legal.ts`,
  `generator/v2-writer.ts`, `design-exchange-v2/canonical.ts` and others.
- `src/code/catalog.ts:31-50` does the same for the code catalog.

Those pins are hashed into published catalog digests. A test checks them
against `protocol/catalog-source-qualification.json`, and a fixed list
limits which files may differ. Any change to a pinned file therefore changes
a published catalog identity. That is already true of every Loom release
that touches these files; `catalog/catalog.ts:86` keeps earlier identities
as historical records.

**C2. Loom checks its executable file list.**
`src/design-exchange-catalog/executable.ts:91-94` compares every `.js` file
under `dist/` and `bin/` against a closed list (`executable-members.ts`). It
then requires a matching `src/*.ts` file for each, and hashes them all into
an executable identity digest. A file in `dist/` that isn't on the list, or
that has no source file, fails with `EXECUTABLE_INVENTORY_MISMATCH` or
`SOURCE_INVENTORY_MISMATCH`.

**C3. The digest encodings differ.** The copies that share names do not
encode the same bytes:
- **Key order:** some sort keys by UTF-16 code units, some by UTF-8 bytes,
  and Sail's v1 code uses English locale order. Locale order puts `_` and
  case differently, and UTF-16 and UTF-8 order diverge for characters above
  U+E000 compared with astral characters.
- **Output form:** indented with a trailing newline, or compact.
- **Domain prefix:** several digests hash a prefix such as
  `tfsl.package-inventory-v2\n` or `tf-paired-profile-v2\n` before the JSON.
- **Removed fields:** Loom's `compiler/canonical.ts` removes `$schema`
  before hashing; `v2/canonical.ts` does not.
- **Integer-like keys:** every encoder that sorts by building a JavaScript
  object puts integer-like keys first, in numeric order, whatever its
  comparator says. Only Sail's string-built `canonicalizeProfileV2` truly
  orders by bytes. So the comparator alone does not decide the bytes.

**C4. Paired-v2 depends on Sail.** It imports:
- `assertSafeData` and `parseThemeJson` from `input.ts`;
- `isValidFontStack` and `validateThemeSpecification` from `validator.ts`;
- types from `types.ts` and from the v1 `profile.ts`;
- `assertValidPairedProfile` (v1) for migration;
- `COMPILER_NAME` and `COMPILER_VERSION`.

It also hard-codes Loom's compiler identity (`mapping.ts:110`).

**C5. Color parsing differs.**
- Loom's `parseHexColor` uses `parseInt` on fixed slices, so it reads
  partial input: `"#1g2h3i"` gives `[1, 2, 3]`, and `"#abc"` gives
  `[171, 12, NaN]`.
- Sail's returns `null` for anything that isn't 3- or 6-digit hex.
- Sail refuses alpha colors in `calculateContrastRatio`, not in
  `parseHexColor`.
- The two linearization thresholds (0.04045 and 0.03928) give identical
  values for all 256 8-bit channel values.

**C6. Path policies differ in both directions.**
- Sail's check rejects Windows reserved names, trailing dots and spaces,
  control characters, case and Unicode-normalization collisions, and its own
  lock file name, `.tfss-write-lock`.
- Loom v2's allowlist rejects dotfiles, spaces and non-ASCII names, which
  Sail accepts.
- Sail's writer is explicitly not crash-atomic. Loom's writers stage and
  then rename.

**C7. License texts differ.** Loom's `COMMERCIAL_LICENSE_TEXT` names
"Theme Forge Stellar Burst", while its notice names Stellar Loom. Both are
emitted into generated packages.

**C8. Generated output records the producer version.**
- Sail's provenance embeds `COMPILER_VERSION`.
- `starlight-theme-terminal-nova/provenance.json` records the engine
  version.
- `shadcn-theme-terminal-nova` binds each engine archive by version,
  SHA-256 and integrity hash, in `tools/source/engines.json` and
  `composition.json`.

Neither Terminal Nova repository checks an engine archive's file list.

**C9. Nebular pins engine file lists; RS9 does not.**
- **Nebular** (`tools/loom-prepare.mjs`, `tools/solar-sail-prepare.mjs`):
  - Loom: it compares every `.js` file under `dist/` and `bin/` with a
    fixed inventory (`FIXED_101_INVENTORY`). Any vendored file fails that
    check until the inventory lists it.
  - Sail: it hashes a fixed list of runtime and declaration members
    (`SOLAR_SAIL_RUNTIME_MEMBERS`) and ignores other files. A vendored module
    imported by a listed member would therefore load without being
    authenticated, so the list must add the vendored members too.
  - Both checks also pin supported engine versions and inventory digests,
    so a new engine release needs a Nebular update anyway.
- **RS9** binds engine entry points (`operators/live1/command-contracts.json`)
  and release assets by digest, not file lists. Vendored files need no RS9
  change beyond the usual new-release records.

**C10. The golden vectors found more divergence** (step 1, below):
- Loom's v1 writer accepts `CON`, `lpt1.css`, `a\b`, `c:x` and a tab
  character in member names.
- Loom's v2 allowlist checks only the first character of the whole path.
  So it rejects `.hidden` and `-dash.css`, but accepts `dir/.hidden` and
  `trailing.`.
- Loom's v2 `sortKeysDeep` and Sail's `canonicalizeJson` drop an own
  `__proto__` key. The other sorters keep it.
- The two engines list the syntax categories in different orders. Loom's
  palette uses keyword, string, number, constant, function, type, variable,
  comment, punctuation, tag, attribute. Sail's paired-v2 validator starts
  with comment and moves keyword after constant. The order decides which
  missing category is reported first, so each keeps its own list.
- Loom's code chrome roles include an optional `activeTabIndicator`, which
  Sail's copy of the same type lacks. The shared type uses Loom's.

## Decisions

### D1. Scope

The library takes code only when both engines use it, or when both engines
will use it once the new features land.

**Moves:**
- **Color math:** hex parsing, relative luminance and contrast ratio, with
  the parsing policy as a parameter (D2).
- **Encoding primitives** (D3): key comparators, serializers,
  domain-prefixed SHA-256, and the input-safety checks paired-v2 needs
  (`assertSafeData` and strict JSON parsing).
- **Member path policy:** one checker with each engine's current policy as a
  named preset (C6). The writers stay in the engines.
- **License text:** templates with separate parameters for the notice
  product and the commercial-license product (C7).
- **Paired-v2 core:** types, validator, canonical form, normalization and
  `isValidFontStack`.
- **Syntax palette:** the category palette and its validation.
- **New features:** math and code editor tokens (D5).

**Stays for now:**
- **Paired-v2 projections:** both stay in Sail. The Sail projection needs
  Sail's schema validator, and the Loom projection hard-codes Loom's
  compiler identity (C4). Once the core is in the library, moving the Loom
  projection into Loom becomes possible, as a separate change.
- **Paired-v2 v1 migration** (`migration.ts`): it stays in Sail, because it
  depends on the v1 profile.
- **Everything else:** CLIs, schemas and validators, writers, catalog
  templates, Expressive Code overrides, the Tailwind and shadcn emitter, and
  Loom's design-exchange packets.

### D2. Color parsing

The library's parser takes a policy:
- `strict` (Sail's behavior): returns `null` for anything that isn't 3- or
  6-digit hex.
- `legacy-slices` (Loom's behavior): the exact `parseInt`-on-slices result,
  including partial reads and `NaN`.

Loom uses `legacy-slices`, so its exported `parseHexColor` and
`calculateContrastRatio` keep their return types. Moving Loom to `strict`
changes its public API, and is left to a later major release.

### D3. Encodings: shared primitives, engine-owned names

The library doesn't define digest formats. It provides primitives:
- comparators: UTF-16, UTF-8 bytes, English locale;
- an object-rebuilding sorter that reproduces the integer-key-first
  behavior (C3);
- a string-built sorter that orders strictly by bytes;
- indented and compact serializers;
- domain-prefixed SHA-256.

Each engine keeps its encodings as named functions in its own code, built
from those primitives, so each published digest stays owned by the engine
that publishes it.

Every encoding gets golden vectors before anything moves. The vectors cover:
- integer-like keys;
- `__proto__`;
- uppercase versus lowercase keys and `_`;
- a character at or above U+E000 next to an astral character;
- nested arrays;
- an empty object.

Loom's comment in `design-exchange/canonical.ts:19` says that function sorts
by UTF-8 bytes, but it sorts by UTF-16 code units. The vectors record what
the code does.

### D4. Vendoring as source

Each engine vendors the library's **TypeScript source** into
`src/vendor/odysseus/`. It is not published as a runtime dependency,
and compiled modules are not copied into `dist/`.

- A sync script copies a tagged library release's source and records each
  file's SHA-256 in `src/vendor/odysseus/VENDOR.json`. A test fails if
  a vendored file differs from that record, so local edits can't drift.
- Imports are relative, for example `../vendor/odysseus/color.js`, so
  `tsc` compiles them as ordinary engine source. No bare specifier needs to
  resolve at runtime, and the `.d.ts` output refers only to files inside
  the package.
- In Loom, the vendored files are ordinary `src/` and `dist/` members. They
  go into `executable-members.ts`, the source qualification, and the
  catalog pins wherever they replace pinned code. This satisfies C2 with no
  change to how the inventory check works.

This keeps both engines free of runtime dependencies, and each published
archive stays self-contained. A library fix reaches users only through new
engine releases.

The library is still published on its own, so it has versions and other
Theme Forge projects can use it.

### D5. The new features

Both features follow one pattern:
- the library owns the design tokens and their derivation from the profile
  and the syntax palette;
- each engine owns a thin adapter for its target.

**Math typesetting**
- *Library (`math-theme`, done):* per-mode math color (body text),
  equation-number color (muted text) and link color (accent), plus the
  space around display math, as CSS custom properties under the target's
  light and dark selectors, and the rules that use them. Size follows the
  surrounding text; there is no separate size token.
- *Loom adapter:* opt-in Starlight integration that renders math in
  Markdown and MDX and styles it with the theme's tokens.
- *Sail adapter:* an opt-in CSS layer for math content, plus a documented
  component recipe.

**Renderer: Temml**, rendering at build time to MathML Core.
- *Why:* it's the smallest option, about 18 KB of self-hosted CSS and font
  for its default setup, and it's MIT-licensed. MathML is read directly by
  screen readers, and color and size follow ordinary theme CSS, so the
  library's tokens apply without renderer-specific overrides. Browsers have
  all supported MathML Core since January 2023.
- *Risks:*
  - Browsers still differ on some stretchy symbols and radicals.
  - Temml's only rehype plugin (`@daiji256/rehype-mathml`) has a single
    maintainer. The Sätteri route below doesn't use it.
  - Astro 7's default Markdown processor is Sätteri, not remark and rehype.
    The spike below settles how the Loom adapter handles that.
- *Fallback:* KaTeX with `htmlAndMathml` output. It has wider real-world use
  and an official rehype plugin, but needs about 300 KB of fonts.

**Math pipeline spike** (December 10, 2026). Tested with Astro 7.5.0,
Starlight 0.43.2, `@astrojs/markdown-satteri` 0.5.0 (Sätteri 0.11.7),
`@astrojs/markdown-remark` 7.4.0 and Temml 0.14.1, building a minimal
Starlight site with Markdown and MDX pages.

- *Sätteri parses math itself.* `features.math` (off by default) turns
  `$…$` and `$$…$$` into `inlineMath` and `math` nodes, the same shapes
  remark-math produces. `\$` stays a literal dollar.
- *The adapter doesn't choose the processor.* Starlight 0.43 already adapts
  to whichever processor the site sets: for Sätteri it turns features on and
  appends plugins to `processor.options`, and for `unified()` it appends
  remark and rehype plugins. The Loom math adapter can be an Astro
  integration that does the same:
  - **Sätteri:** set `features.math`, and add a Markdown-tree plugin that
    replaces each math node with a Markdown `html` node holding Temml's
    MathML.
  - **unified():** add `remark-math` and `@daiji256/rehype-mathml`.

  It doesn't change the site's processor or other plugins. It worked
  whether listed before or after Starlight, and with Astro's default
  processor.
- *Math has to be converted before Expressive Code.* With math parsing on
  and no renderer, Expressive Code takes display math as a plaintext code
  block with a copy button. Converting at the Markdown-tree stage runs
  before Expressive Code's HTML-stage plugin, so display math renders.
- *Use an `html` node, not Sätteri's `raw` content.* `raw` is re-parsed as
  Markdown: TeX escapes such as `\,` lost their backslash in the
  annotation, and Temml's multi-line error message split its `<span>`
  across paragraphs. An `html` node is kept as is, in Markdown and MDX:
  annotations keep their escapes, `*` doesn't become emphasis, display
  math isn't wrapped in `<p>`, and the error span stays whole.
- *Results:* inline and display math rendered to MathML in Markdown, MDX
  and Starlight asides on both routes, and display math stayed out of
  Expressive Code. Temml's `annotate` option keeps the TeX source for the
  Sätteri route; the rehype plugin didn't add annotations by default.
- *Decided for the adapters:*
  - **Invalid TeX fails the build** (decided December 10, 2026). Adapters
    call Temml with `throwOnError: true`, which throws a `ParseError`, and
    report the page and the expression.
  - **CSS and font:** ship Temml's `Temml-Local.css` (8,992 bytes), which
    uses the reader's installed math fonts, and `Temml.woff2` (9,404 bytes,
    script capitals only), self-hosted. Load the library's math CSS after
    it. Temml is MIT-licensed, so generated themes carry its license notice.
    `Temml-Local.css` also sets `counter-reset` on `body`, for equation
    numbering.
  - **Node version:** Astro 7.5 requires Node 22.23.4 or later, so the Loom
    consumer fixture and CI need that Node to test the adapter.

MathJax is not chosen: it is larger, its rehype plugin still uses MathJax 3,
and its CHTML mode points at a CDN font URL by default, which breaks the
themes' no-network rule. The library emits only tokens, so changing renderer
later doesn't change the library.

**Code editor**
- *Library (`editor-theme`, done):* editor tokens, their CSS custom
  properties, a CodeMirror theme spec and a highlight tag table. See
  "Editor theme design" below.
- *Loom and Sail adapters:* opt-in. Each loads the editor theme for its
  target and documents how to mount the editor.

**Editor: CodeMirror 6** (MIT).
- Its themes are plain CSS, so the library can emit one theme whose colors
  are CSS custom properties. Light and dark then switch with the rest of the
  theme, without rebuilding the editor.
- It runs from an Astro script or island in Starlight, and as a React
  component in shadcn apps, with no framework wrapper required.
- It adds about 75 KB gzipped with its minimal setup, or 135 KB with the
  basic one.

**Editor theme design** (December 10, 2026).
- *The input is neutral and already resolved, not the syntax palette.*
  Draft 5 said token colors come from the syntax palette. Building against
  Terminal Nova showed otherwise: its Stellar Loom theme has no syntax
  palette model. Its code blocks take their background and text from the
  token set (`code`, `body`) and their token colors from TextMate scope
  rules in `codePresentation.syntaxTheme`. So the library takes per-mode
  background, foreground, muted foreground, border, focus, accent, panel
  background, optional selection, and the eleven category colors, and each
  adapter fills them from the same colors its read-only code blocks use.
  Mapping TextMate scopes to categories is Loom's adapter's job.
- *Partial categories:* Terminal Nova colors six of the eleven categories
  (keyword, string, comment, function, variable, constant). A missing
  category uses the foreground, which is what its code blocks show.
- *Derived colors* are solid sRGB mixes over the background, so their
  contrast can be checked exactly: active line 6% of the foreground,
  matching bracket 20% and search match 30% of the accent, and, when no
  selection is given, selection 30% of the focus color. Gutter, cursor and
  panel colors reuse the inputs.
- *Contrast fails closed.* `deriveEditorTheme` throws, listing every
  failure, unless the foreground and every category color reach 4.5:1 on
  the background and the active line, and 3:1 on the selection, search
  match and matching bracket; line numbers and panel text also need 4.5:1.
  CodeMirror draws the selection behind the text and keeps the syntax
  colors, so a separate selected-text color wouldn't apply. The first
  search-match weight (40%) failed this check in Terminal Nova's light
  mode (2.93:1), which is why it is 30%.
- *Everything is data.* The CodeMirror theme is a plain style spec whose
  colors are `var()` references, and highlight tags are named by string
  (`function(variableName)`) and resolved against the caller's own
  `@lezer/highlight` `tags`, failing on a missing tag. The library stays
  free of runtime dependencies.
- *Checked in a browser* with CodeMirror 6.44.3 in a Starlight 0.43.2 page
  and Terminal Nova's colors: background, text, gutter, active line,
  selection, cursor, syntax colors, the focus outline and the matching
  bracket all took the tokens' values in both modes, and switching
  `data-theme` switched them without rebuilding the editor.
- *Code block and editor compared* (Loom's adapter, below): the
  background and every token the syntax theme colors match.

**Shared adapter pieces** (December 10, 2026). Both adapters ship the same
Temml stylesheet, font and license and the same generated `editorTheme`
module, so these moved into the library once the second adapter needed
them: `temml-assets` (generated from the pinned `temml` development
dependency by `tools/vendor-temml-assets.mjs`, with digests a test checks
against the installed package), `editor-module` (the generated CodeMirror
module and its types, parameterized by producer name and stylesheet path,
held byte for byte to the module Loom first shipped) and `math-render`
(the shared Temml options and a `renderMath` module for applications
without a Markdown pipeline).

**Stellar Loom's adapter** (Loom #20, December 10, 2026).
- *Opt-in in the theme:* `"features": { "math": true, "editor": true }` on
  a code-track theme, so also on catalog themes built on one. Each key is
  `true` or absent, so a theme without features has one canonical form.
  Every example and Terminal Nova regenerate byte for byte without it.
- *Math:* the theme plugin registers an Astro integration with
  `addIntegration`, so sites configure nothing. With Sätteri it turns on
  Sätteri's math parsing and replaces each math node with Temml's MathML as
  an `html` node; with `unified()` it uses `remark-math`, an optional peer.
  Invalid TeX fails the build, naming the file and the expression. `temml`
  becomes a dependency of packages that use math.
- *Editor input:* the roles Loom gives Expressive Code (`code`, `body`,
  `raised`, `border`) plus the syntax theme's TextMate rules mapped onto
  categories: a rule applies to a category when its scope is a
  dot-separated prefix of the category's representative scope, so a
  `constant` rule also colors numbers, and the most specific rule wins.
  Line numbers use `secondary`, because Loom Black's `muted` fell short of
  4.5:1. The selection is the library's focus tint: Loom's
  `selection-background` pairs with `selection-text` (white on blue in Loom
  Black) and fails contrast under syntax colors.
- *Starlight's flow spacing* gives every element that follows a sibling a
  top margin, which in a real build pushed superscripts and fraction parts
  apart and spaced out every editor line. Both stylesheets reset it inside
  MathML and `.cm-editor`. This is Starlight-specific, so it lives in the
  adapter, not the library.
- *Exchange packets:* Starlight Terminal Nova builds through a catalog
  packet, which already accepted the new members; code packets now allow
  `math/` and `editor/`.
- *Checked* in a Starlight 0.42.11 site (Astro 7.5.0, Sätteri 0.10.5) with
  Terminal Nova: math in Markdown and MDX, literal `\$`, untouched code
  blocks, the failing build, the `unified()` route, and both modes in the
  browser.
- *Known differences:* `const` and `function` are `storage.type` in
  TextMate's JavaScript grammar; Terminal Nova has no rule for it, so its
  code blocks show Expressive Code's fallback grey where the editor uses the
  keyword color. Expressive Code also adjusts some colors for its own
  contrast target. Adding `storage` to Terminal Nova's keyword rule (step 7)
  would align the first.

**Solar Sail's adapter: decisions** (December 10, 2026).
- *Syntax colors are explicit in the theme:* `tfss.theme-v1` gains
  optional `features: { math: true, editor: { syntax: { light, dark } } }`.
  Sail themes have no syntax colors, and deriving them from the shadcn
  palette fails: shadcn's `accent` is a hover background, not a text color.
  Missing categories use the text color. When a theme comes from a paired
  profile, the mapping is to fill them from the profile's syntax palette, so
  a shadcn editor matches the Starlight one.
- *Math ships styles plus a render helper:* a shadcn application has no
  Markdown pipeline, so the package ships Temml's stylesheet, font and
  license, the math theme, and `renderMath(tex, { display })` from
  `math-render`; invalid TeX throws.
- *Hex colors:* the palette may use `rgb()`, `hsl()` or `oklch()`, but the
  contrast checks need hex, so the features require hex for the colors they
  use and fail clearly otherwise.

**Solar Sail's adapter** (Sail #17, December 10, 2026).
- *Palette roles:* math takes `foreground`, `mutedForeground` and
  `primary`; the editor takes `background`, `foreground`,
  `mutedForeground` (line numbers), `border`, `ring` (focus), `primary`
  (accent) and `popover` (panels). Only these must be hex.
- *Validation fails closed:* `validate` reports non-hex roles
  (`FEATURE_COLOR_NOT_HEX`) and editor contrast failures
  (`FEATURE_EDITOR_CONTRAST`), so a theme that generation would reject is
  rejected first.
- *Package:* `math/` (Temml's assets, `math/theme.css` and `renderMath`,
  exported as `./math`, with a `temml` dependency) and `editor/`
  (`editor/theme.css` and `editorTheme`, exported as `./editor`). Colors use
  Sail's own `:root` and `.dark, :root[data-theme='dark']` selectors, with
  no Starlight flow reset and no cascade layer.
- *Not yet:* the paired-profile mapping does not fill
  `features.editor.syntax` from a profile's syntax palette; Terminal Nova
  can give its shadcn theme the colors directly (step 7).
- *Checked:* themes without features regenerate byte for byte (192
  regression records); a TypeScript-mode package with features compiles;
  and a Vite 8.4.2 and Tailwind CSS 4.3.5 app built against a generated
  package rendered math and the editor with the theme's colors in both
  modes, switching with `.dark` without rebuilding the editor.

**Loom on the shared pieces** (Loom #21): Loom's own Temml asset module,
its asset tool and its editor module generator were removed in favor of the
library's. All 144 feature-enabled packages (examples and Terminal Nova,
every accent, each feature combination, both languages) regenerated byte for
byte.

Monaco is not chosen: it is several megabytes, its themes are global
JavaScript objects with literal colors, and its usual React loader fetches
from a CDN by default.

Read-only code blocks keep their
current styling (Expressive Code in Loom), but take their colors from the
same palette, so a block and an editor showing the same code match.

Both features are **off by default**. A theme that doesn't enable them must
produce the same output as before (see the regression gate).

### D6. Terminal Nova adoption

Each Terminal Nova theme turns on math and the code editor in a minor
release, after the engines that carry the library have been released. Every
engine release also needs a rebinding commit in each Terminal Nova repo,
because they bind engine archives by version and digest (C8).

*Amended December 10, 2026:* the engine releases are held until the
current development cycle ends, so the Terminal Nova repositories adopt the
features now, bound by SHA-256 and SHA-512 to engine archives packed
locally from the engines' source. The packs are reproducible, so repacking
from each engine's `main` must give the same bytes. When the engines are
published, each repository rebinds to the published tarballs, and the
published bytes must match the bound digests; if they don't, the rebind
records the new digests and regenerates.

### D7. Repository and package

| Item | Value |
| --- | --- |
| Repository | `Knowledge-Forge-AI/theme-forge-odysseus` |
| Package | `@knowledge-forge-ai/theme-forge-odysseus` (source and types; consumed by vendoring) |
| License | AGPL-3.0-or-later with a commercial option, like the engines |
| Toolchain | Node ≥ 22, TypeScript, `tsc` |
| CLI | none |

## Migration plan

1. **Golden vectors first, in the engines.** Add vector tests for every
   current encoding, color function and path policy to both engines, before
   any code moves. These tests lock in today's behavior. *Done on December
   10, 2026: Sail #12 and Loom #14. The findings are in C10.*
2. **Create the library** with the D1 foundations, the paired-v2 core and
   the syntax palette. Its own tests include the same vectors. *Done on
   December 10, 2026, in 0.1.0: the foundations, the syntax palette, and
   the paired-v2 core (copied from Sail with only import paths changed), all
   held to recorded engine behavior.*
3. **Move Sail onto the vendored library.** Gate: the regression gate below.
   *Done on December 10, 2026: Sail #13 vendors Odysseus at `1af96cb` and
   uses it for color, canonical forms and digests, member paths, license
   texts, input safety, the font-stack check and the paired-v2 core. A
   harness over the examples and the six Terminal Nova profiles gave 192
   byte-identical results.*
4. **Move Loom onto the vendored library.** Gate: the regression gate,
   plus a source-qualification amendment that re-pins every changed file
   and lists the vendored members (C1, C2). *Done on December 10, 2026, in
   two PRs:*
   - *Loom #15 moved the files no historical pin freezes, and grew the
     closed executable list from 101 to 117 members.*
   - *Loom #16 moved six pinned files and recorded them as a third source
     amendment, `odysseusSourceAmendment` in
     `protocol/catalog-source-qualification.json`. Each row gives the
     previous and new SHA-256, chained after the historical pin or the
     recovery amendment.*

   *The historical pins and catalog digests did not change: the amendment
   re-qualifies the sources instead. The one expected difference in output
   is the exchange packets' producer package digest, which hashes every
   built file. A harness over every example (352 results, including the v2
   and code exchange packets) was otherwise byte-identical.*

   *`generator/legal.ts` was not moved in step 4, because the recorded
   0.5.0 legal profile binds its exact bytes. It moved in step 5, with
   Loom 0.6.0's new legal profile.*

5. **Release both engines**, each as a minor release. Rebind Terminal Nova
   (C8), and update Nebular's Loom inventory and Sail member list to include
   the vendored files (C9). *Release sources done on December 10, 2026:
   Sail 0.4.0 (Sail #15) and Loom 0.6.0 (Loom #18), both promoted to `main`
   after full CI. Loom 0.6.0 also moved `generator/legal.ts` to Odysseus
   (open question 2). Publication and the Nebular and Terminal Nova rebinds
   wait for the published tarballs.*
6. **Add math and the code editor** to the library and both adapters,
   behind their opt-in flags. *The library half is done (Odysseus
   `math-theme` and `editor-theme`, then the shared adapter pieces in
   Odysseus #6), and so are both adapters: Loom #20 and #21, Sail #17.
   Both engines' features were promoted to `main` after full CI (Sail #18,
   Loom #22).*
7. **Adopt them in Terminal Nova.** *In progress against locally packed
   engine archives (see D6): shadcn Terminal Nova 0.3.0
   (Knowledge-Forge-AI/shadcn-theme-terminal-nova#8, a draft) and
   Starlight Terminal Nova 0.6.0
   (Knowledge-Forge-AI/starlight-theme-terminal-nova#11). Building the
   Starlight demo on its pinned Astro 7.3.3 showed that Astro releases
   before 7.5 log a Markdown render error and publish the page with an
   empty body, so invalid TeX in a `.md` page did not fail the build. Loom
   #23 makes the integration record every failure and fail the build from
   its build hooks. Both repositories' CI workflows still need changes:
   shadcn's packs the engines from the npm registry, and Starlight's names
   the 0.5.0 tarball.*

Steps 3 and 4 can run in parallel. Step 6 waits for both, so the features
aren't written twice.

## Regression gate

Run the gate **before** the version bump, from unchanged inputs, for every
bundled example and both Terminal Nova themes. An engine passes when:

- **Theme files:** the generated theme files, such as CSS, fonts and
  templates, are byte-identical.
- **Metadata:** the generated metadata, such as reports, provenance and
  inventories, is byte-identical. Two kinds of field are allowed to differ:
  the producer's version, and in Loom, the catalog and executable identity
  digests that C1 and C2 force to change. Each allowed field is named in
  the gate script; anything else that differs fails.
- **Tests:** every existing test passes. The only expected values that may
  change are Loom's source pins and qualification entries from step 4, and
  every change must be listed in the amendment.
- **Vendored files:** they match `VENDOR.json`.

Any difference outside these allowances is a defect in the extraction, not
a new baseline.

## What would make this spec wrong

- **The new features don't share tokens across engines.** If the Starlight
  and shadcn adapters need different token sets, the library rests on the
  foundations alone, which may not justify a fifth project. Check: write
  both adapters' token lists before step 6, and compare them.
- **Loom's identity churn costs more than the deduplication saves.** If
  each re-pin needs a separately qualified catalog release (C1), Loom's
  migration may be too expensive. Then Loom could vendor only the
  unpinned parts. Check: list which pinned files step 4 would touch before
  starting it.
- **The paired-v2 core still pulls in Sail.** If the core can't be
  separated from the projections and the v1 profile without behavior
  changes (C4), the profile should stay in Sail, with Loom depending on
  Sail's published projection as it does now. Check: the vendored core
  must import nothing from either engine, and the projections must produce
  the same reports.
- **Another consumer checks file lists.** Nebular does (C9), and step 5
  now covers it. If some other consumer also pins an engine's file list, the
  vendored files will fail it. Check: search each consumer of the engine
  archives for fixed member lists before step 5.
- **The engines need different release timing.** If vendoring makes
  independent engine releases awkward, D4 should be reconsidered.

## Open questions

1. **Astro 7 math pipeline:** settled by the spike in D5. The Loom adapter
   supports both processors and changes neither.
2. **Loom license text:** settled in Loom 0.6.0 (Loom #18). It was a copy
   error: generated `COMMERCIAL-LICENSE.md` now names Theme Forge Stellar
   Loom, matching the repository's own file. Loom's `generator/legal.ts`
   moved to Odysseus at the same time, under a new recorded legal profile
   and a `legalProfileSourceAmendment`.
3. **Engine CI:** none of steps 1 to 4 has run in engine CI yet, because
   CI runs only on PRs into `main`. The `staging` promotions are the first
   check, including Loom's `tools/smoke-*` scripts.

## Name

**Theme Forge Odysseus (TFOS).** 1143 Odysseus is a Jupiter trojan
asteroid in the L4 Lagrange point, held in a stable orbit by Jupiter and
the Sun together. That fits a library both engines draw on, and the name
reads as a project rather than a mechanism. It follows the space naming of
Stellar Burst, Stellar Loom, Solar Sail, Nebular Fusion, Terminal Nova and
Release Starport 9.

| Item | Value |
| --- | --- |
| Product name | Theme Forge Odysseus |
| Short form | TFOS |
| Repository | `Knowledge-Forge-AI/theme-forge-odysseus` |
| Package | `@knowledge-forge-ai/theme-forge-odysseus` |
| Vendored path in each engine | `src/vendor/odysseus/` |
