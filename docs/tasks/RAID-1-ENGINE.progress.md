# TASK RAID-1-ENGINE Progress

- [x] STEP A: Save RAID-1-ENGINE.md and RAID-1-ENGINE.progress.md
- [x] STEP 0: Read-only audit done (linkedFleetEvent replaces rawEnemyUnits[0] via buildCombatUnit + mults; enemy turn path is performAiTurn + player/auto round wraps at 3 sites; finalizeBattleOutcome applies base/siege/nation/month/repair/retreat — raid will isolate cleanly)
- [x] ITEM 0: Event reactivation (anchorWorldDay + reactivateEvent + applyEventReactivationToPilot wired into EventsAdminBlock & Event3CatalogAdminBlock) + sys_galactic_federation default event & galacticFederationEventV1 migration + ifPoints/raidBoxRate targets
- [x] ITEM 1: Raid data + config (src/data/raids.ts, adminConfig.raids, WeakMap sanitizer)
- [x] ITEM 2: Run state & pure functions in src/engine/raid.ts (pilot.raids?.kemete, start/win/loss/abandon)
- [x] ITEM 3: Raid allies & NPC equipment generation + Dữ Liệu Mô Phỏng buff
- [x] ITEM 4: BattleKind 'raid' + launchRaidStage() + Stage 1 (Belt gun) + Stage 2 (Wave 1 -> Wave 2 Sentinels)
- [x] ITEM 5: finalizeBattleOutcome for kind 'raid' (isolated from world/base/nation/month/repair/retreat)
- [x] ITEM 6: Kemete unit build, linear level scaling, mode mults, multi-action turn order, stun immunity
- [x] ITEM 7: Kemete shield break (lose next action, cancel telegraph, +50% dmg taken, Siege x3 shield dmg)
- [x] ITEM 8: Kemete turn script (Quét Laser, Phase 1/2/3 skills, drain drones, countdown raid_crash, lines)
- [x] ITEM 9: Kemete MK II–V extras (Tự Sửa Chữa, Gọi Cảnh Vệ, Khóa Vũ Khí, Quét Laser Kép, maxMk)
- [x] ITEM 10: Raid rewards (src/engine/raidReward.ts, base+step+override, tier/MK/bonus-wins, ifPoints, event targets)
- [x] ITEM 11: HIGHER CLASS bar (+unlockWinPct / -unlockFailPct, unlock MK+1, news)
- [x] ITEM 12: Battle supplies verified in raid battles
- [x] ITEM 13: Store actions (startRaid, launchRaidStage, abandonRaid, getRaidLobbyView) + RaidAdminBlock
- [x] TESTS & CHECKS & REPORT: src/engine/__tests__/raid1.test.ts (13/13 PASS), stun1.test.ts (5/5 PASS), tsc --noEmit (0 errors), CODEMAP, RAID-1-ENGINE.report.md
