# TASK BR-5 Progress
- [x] STEP 0: Read-only audit (battle/clash/capture paths, chi viện & base aid paths, BR-3b holder-side layer & unit stat hooks)
- [x] ITEM 1: Data + config (types BaseRuntimeState.buffs, AdminConfig.baseBuffs, src/engine/baseBuffs.ts defaults & sanitizers, migration.ts rebuild)
- [x] ITEM 2: Gain (addBaseBuffEvent + all battle/clash/raid/siege/chi_vien/aid/neighbour_lost hooks + faction-change clear)
- [x] ITEM 3: Monthly decay at world month start (idleMonths = 0 vs N > 0, decay {from, to}, new monthLog)
- [x] ITEM 4: Apply in battle (getBaseBuffMods, holder-side layer + unit stats/shieldRegen/healPct/spStart/vsPirate, Hậu thuẫn ships, Truy quét pirate credits, battle start log + vi/en i18n)
- [x] ITEM 5: Read helpers (getBaseBuffView with effectText & reasonText using "chỉ huy")
- [x] TESTS & CHECKS & DOCS: 5 BR-5 tests + vitest/tsc + CODEMAP + BR-5.report.md
