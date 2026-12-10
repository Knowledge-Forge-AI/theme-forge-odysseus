# Changelog

## 0.1.0 — Unreleased

- Add the shared foundations: color math, canonical JSON and digest building
  blocks, member path checks, and license text templates.
- Reproduce Stellar Loom's and Solar Sail's golden vectors byte for byte.
- Add the paired-v2 profile core (`/paired-v2`), the shared syntax palette,
  safe JSON parsing and font-stack validation, held to the engines' recorded
  behavior.
- Add the math and code editor themes (spec step 6): math tokens and CSS for
  Temml's MathML, and code editor tokens, CSS custom properties, a
  CodeMirror 6 theme spec and highlight tag table. Editor themes fail closed
  on text contrast. No runtime dependencies; `@lezer/highlight` is a
  development dependency for tests only.
