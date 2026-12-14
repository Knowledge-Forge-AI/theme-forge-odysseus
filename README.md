# Theme Forge Odysseus

Theme Forge Odysseus is the shared engine library for
[Theme Forge Stellar Loom](https://github.com/Knowledge-Forge-AI/theme-forge-stellar-loom)
(tfsl, Astro Starlight themes) and
[Theme Forge Solar Sail](https://github.com/Knowledge-Forge-AI/theme-forge-solar-sail)
(tfss, Tailwind v4 and shadcn/ui themes). It is named after 1143 Odysseus, a
Jupiter trojan asteroid held in the L4 Lagrange point by Jupiter and the Sun
together.

The design is in [docs/specs/theme-forge-odysseus.md](docs/specs/theme-forge-odysseus.md).

## How the engines use it

The engines vendor Odysseus's TypeScript source into `src/vendor/odysseus/`
and compile it as their own code. They don't depend on it at runtime, so
each published engine archive stays self-contained and free of runtime
dependencies.

## What it contains (0.1.0)

| Module | Contents |
| --- | --- |
| `color` | Hex parsing, WCAG relative luminance and contrast, with each engine's parsing behavior as a named policy (`strict` for Sail, `legacy-slices` for Loom) |
| `canonical` | Key comparators (UTF-16, UTF-8 bytes, English locale), object-rebuilding and string-built key sorting, pretty and compact serializers, SHA-256 and domain-prefixed SHA-256 |
| `member-path` | Generated-package member path checks, with each engine's current policy as a preset (`solar-sail`, `stellar-loom-v1`, `stellar-loom-v2`) |
| `legal` | The AGPL-3.0 text, and NOTICE and COMMERCIAL-LICENSE templates |
| `syntax-palette` | The syntax category, code chrome and diff palette types, the category list in Loom's order, and Loom's palette validation |
| `input-safety` | Safe JSON parsing and data-shape limits (Sail's `parseThemeJson` and `assertSafeData`) |
| `font-stack` | CSS font-family stack validation |
| `math-theme` | Math tokens (color, equation numbers, links, display spacing) and their CSS, for MathML rendered by Temml |
| `editor-theme` | Code editor tokens from a neutral, already-resolved input, with contrast checks that fail closed; CSS custom properties; a CodeMirror 6 theme spec and highlight tag table that use them |
| `editor-module` | The generated `editorTheme` CodeMirror module and its types, which take the site's own CodeMirror modules |
| `math-render` | The Temml options every engine renders with, and a generated `renderMath` module |
| `temml-assets` | Temml's Local stylesheet, font and MIT license, generated from the pinned `temml` development dependency with their digests |
| `color-mix`, `css-custom-properties` | Solid sRGB color mixing, and checked custom-property CSS output |
| `@knowledge-forge-ai/theme-forge-odysseus/paired-v2` | The paired-v2 profile core: schema types, validation, canonical form and digest, normalization and error types. The projections to each engine stay in Solar Sail |

Odysseus doesn't define digest formats. Each engine keeps its published
encodings as named functions built from these parts.

Planned next: moving Solar Sail and Stellar Loom onto the vendored library,
and then the optional math typesetting and code editor features.

## Compatibility

`test/golden/` holds the golden vectors recorded by each engine's own tests.
`test/engine-golden-vectors.test.ts` rebuilds every recorded encoding, color
result and path decision from Odysseus's parts and requires byte-identical
results.

For the paired-v2 core and the syntax palette,
`tools/record-engine-vectors.mjs` runs the cases in
`tools/engine-vector-cases.mjs` against built Sail and Loom checkouts and
records the results in `test/golden/`. `test/shared-models.test.ts` runs the
same cases against Odysseus and requires identical results, including every
validation message. The cases cover the six Terminal Nova profiles in
`test/fixtures/profiles/` and mutations of them.

## Development

Requires Node.js 22 or later.

```bash
npm ci
npm run typecheck
npm test
npm run build
```

## Releases

Each release is a GitHub Release tagged `v<version>` on `main`. RS9
authenticates it and publishes the package to npm; `.rs9/` holds that
configuration. Build the release files from a clean checkout of the tag:

```bash
git checkout v0.1.0 && npm ci && node tools/release-assets.mjs --out <empty dir>
```

The tool writes the npm tarball, `PROVENANCE.json` (repository, tag, tag
commit and tree, tarball digest), `NOTICE` and `SHA256SUMS`, the four files
the release carries.

## License

AGPL-3.0-or-later. Commercial licenses are available; see
[COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md). Contributions are accepted
under [CLA.md](CLA.md); see [CONTRIBUTING.md](CONTRIBUTING.md).
