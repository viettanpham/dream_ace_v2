# LIFE-8a Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Add `BaseMission` type + optional `life.missions` & `life.intelUntil` on `BaseLifeState` + sanitize in `sanitizeBaseLifeState` + create `src/engine/baseMissions.ts` (5-day offers up to 3, expiry +10d, seeded rng appended, drop expired) + hook into `runLifeUpdate`
- [x] ITEM 2 — Register `mission` battle source provider (`registerBattleSourceProvider('mission', ...)`) & offer `{ kind: 'mission', allowed: true, sourceId, sizeOverride }` in `getBattleOptions` when `switches.missions` ON
- [x] ITEM 3 — Mission win finalize hook next to pirate clear (`tuan_tra` `patrolWin`, `ho_tong` target supply + `supplyDelivered`, `truy_quet` hostile score -15 & garrison.ready -1, CR+WP rewards, `worldNews` `'mission'`) + lost battle keeps mission
- [x] ITEM 4 — Store action `doScoutMission(sectorId, missionId)` (500 CR from base fund, `intelUntil = day + 10` on neighbors, remove mission, reward CR/WP, news line, `switch_off`/`no_mission`/`money`) + bilingual `worldNews.mission_*` strings in `vi/en`
- [x] TESTS & REPORT — Create `src/engine/__tests__/life8a.test.ts` (4 tests), run targeted checks, update `docs/CODEMAP.md` & `docs/tasks/LIFE-8a.report.md`
