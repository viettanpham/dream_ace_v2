# Báo cáo TASK NAT-3c
- Hoàn thành: ITEM 1 (Clashes), ITEM 2 (Security owner view), ITEM 3 (Intel range & revealHidden), 5 unit tests.
- File thay đổi: src/engine/baseClashes.ts, src/engine/baseLife.ts, src/engine/frontline.ts, src/components/MapView.tsx, src/engine/__tests__/nat3c.test.ts, docs/CODEMAP.md.
- Kiểm thử: PASS 26/26 (nat3c 5, life2 5, life3 5, frontline 7, nat3a 4) + npx tsc --noEmit + lint_applet PASS.
- Luật pairTensionPct: src/engine/baseClashes.ts — getClashExtraEffects, getFrontierPairs, resolveClashesForDay.
- Luật raidChancePct: src/engine/baseClashes.ts — computeClashChancePct, resolveClashesForDay.
- Luật raidWarnDaysPlus: src/engine/baseClashes.ts — resolveClashesForDay (musterDays + raidWarnDaysPlus).
- Luật securityCalmPct & securityDeltaPerUpdate: src/engine/baseLife.ts — computeOwnerThreatDelta.
- Luật securityOffset (allied/hostile owner view): src/engine/baseLife.ts — resolveVssSecurityScore, initBaseLife, runLifeUpdate.
- Luật intelRangePlus (1+v hops): src/engine/frontline.ts — computeIntelExtendedVisibleSet, isVisible, visibleNodeIds.
- Luật revealHidden (bỏ ẩn hiddenFromIntel trong tầm): src/engine/frontline.ts (getRevealedHiddenNodeIds, isHiddenIntelRevealed) + src/components/MapView.tsx (nodeVisuals).
NOT checked in a real browser
