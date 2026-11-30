# SH2c Report — Multiplicative Shield Regen Decay
Done: ITEM 1-3 + TESTS + CHECKS (src/types/game.ts, src/engine/shieldRegen.ts, src/components/AdminPanel.tsx, src/i18n/{vi,en}.ts, src/engine/__tests__/{shieldRegen,supportPackMg1a}.test.ts, docs/CODEMAP.md).
Shield regen @ defaults (SHIELD 25 = 5% maxShield; hitPenaltyPct=10, minHitMultPct=10, hitModel='multiplicative'):
- 0 hits: 100% (5% maxShd) | 1 hit: 90% (4.5%) | 3 hits: 72.9% (3.65%) | 5 hits: 59.05% (2.95%) | 10 hits: 34.87% (1.74%), floor 10% (0.5%) @ hit 22.
Hit counting verified in combat.ts (opposing shield/hull dmg + splash = +1/instance; DoT/friendly/evade = 0; reset at own turn start).
Checks: shieldRegen.test.ts 15/16 pass (known old assert shieldRegen.test.ts:482 CURRENT_SAVE_VERSION=12 vs 15 left untouched); supportPackMg1a 6/6, admUi1 4/4, passiveStatsS1c1 6/6 pass; tsc --noEmit & lint pass.
NOT checked in a real browser
