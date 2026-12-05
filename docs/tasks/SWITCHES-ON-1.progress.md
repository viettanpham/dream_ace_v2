# SWITCHES-ON-1 Progress

- [x] STEP A — Save prompt, read docs/CODEMAP.md, locate symbols
- [x] ITEM 0 — Read-only audit of all boolean feature switches defaulting false
- [x] ITEM 1 — Nation + BaseLife defaults true & boolean-fallback sanitizers
- [x] ITEM 2 — THREAT + CrateShopPriceFactor + AutoSupplies defaults true & sanitizers
- [x] ITEM 3 — System events (EV09/EV10/EV11) enabled true & sys event sanitizer
- [ ] ITEM 4 — One-time upgrade (switchesOnV1 flag + applyDefaultSwitchesOn in store/migration/config export-import)
- [ ] TESTS — Create switchesOn1.test.ts (3 tests), update stale default-false test literals if any, run related tests + tsc
- [ ] CODEMAP & REPORT — Update docs/CODEMAP.md, write & print docs/tasks/SWITCHES-ON-1.report.md
