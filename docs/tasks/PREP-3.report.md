PREP-3 — Pre-stage "Chuẩn bị trận": enemy buffs/debuffs always visible; enemy supply bag by intel level
Items done: ITEM 1 (always show enemy statuses w/ rose buff & emerald debuff chips, remove (ẩn), ally untouched); ITEM 2 (getBattleEnemyIntel, countEnemySupplyUses, enemyBagHintLevel/CountLevel 0..4 w/ live Admin examples); ITEM 3 (enemy bag strip + "Tình báo cấp N" chip, no item types, useMemo, >=12px fonts).
Files changed: src/types/game.ts, src/engine/prestage.ts, src/engine/enemyFaction.ts, src/components/PrestageDialog.tsx, src/components/AdminPanel.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/prep3.test.tsx, docs/CODEMAP.md.
Tests & typecheck: prep3.test.tsx (4/4 passed), prestageHeaderCancelPrep2.test.tsx (4/4 passed), npx tsc --noEmit (pass), lint_applet (pass).
Enemy statuses (list & grouped): src/components/PrestageDialog.tsx -> buildPrestageSummary(battle.units, 'enemy', true), colored via isDebuffType() (rose for enemy buff, emerald for enemy debuff), removed prestage.enemyStatusHidden rendering.
Enemy intel & supply uses: src/engine/enemyFaction.ts -> getBattleEnemyIntel(pilot, sectorId, kind); src/engine/prestage.ts -> countEnemySupplyUses(units, supplyByUnit) summing alive enemy stockByTemplate.
Admin prestage thresholds: src/engine/prestage.ts -> sanitizePrestageConfig (enemyBagHintLevel=2, enemyBagCountLevel=3, clamped 0..4, 4=never); src/components/AdminPanel.tsx -> turn-phase prestage fields w/ live Vietnamese examples.
Enemy supply bag strip: src/components/PrestageDialog.tsx -> level >= countLevel ("còn N lượt"), >= hintLevel ("có mang vật tư"/"không mang"), else "Không có tình báo", plus chip "Tình báo cấp N" (never item types).
NOT checked in a real browser
