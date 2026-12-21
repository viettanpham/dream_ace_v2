# TASK BOX-1a Progress
- [x] STEP A — Save prompt and create progress checklist
- [x] ITEM 1 — Thẻ chiến công (`CardKind` `'wp'`, `card_wp_<value>`, `cardTiers.wp`, `redeemCard`, `starterEvent` `'card_wp'`)
- [x] ITEM 2 — Data (`src/data/mysteryBoxes.ts`, types, defaults, names/descriptions, `adminConfig.mysteryBoxes` sanitization)
- [x] ITEM 3 — Engine (`src/engine/mysteryBoxes.ts`: `rollMysteryBox`, `applyMysteryBoxRoll`, `grantMysteryBox`; store `openMysteryBox`, `adminGrantBoxItem`)
- [x] ITEM 4 — Wiring (`ConsumableKind` `'mystery_box'`, `sanitizeConsumables`, `starterEvent` `'mystery_box'`, `capitalGuardian` `grantGuardianReward`, migration v16, i18n vi/en)
- [x] TESTS & CHECKS — 5 tests in `src/engine/__tests__/mysteryBoxes1a.test.ts`, related tests, `npx tsc --noEmit`, CODEMAP, report
