# Báo cáo TASK LIFE-8a — Base mission board engine
- Hoàn thành: STEP A, ITEM 1 (type, sanitize, offer 5 ngày), ITEM 2 (provider `'mission'` + `getBattleOptions`), ITEM 3 (finalize win/loss), ITEM 4 (`doScoutMission` + i18n `vi/en`), và 4 test.
- File mới/sửa: `src/types/game.ts`, `src/engine/baseMissions.ts`, `src/engine/baseLife.ts`, `src/engine/frontline.ts`, `src/store/useGameStore.ts`, `src/utils/worldNewsFormat.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/engine/__tests__/life8a.test.ts`, `docs/CODEMAP.md`.
- Kiểm thử: `life8a.test.ts` + `pirates.test.ts` + `battleKindsK1.test.tsx` + `life2.test.ts` (4 file, 23/23 tests PASS); `tsc --noEmit` & `lint_applet` PASS.
- Luật mới — Type & sanitize: `src/types/game.ts` (`BaseMissionKind`, `BaseMission`, `BaseLifeState.{missions,intelUntil}`), `src/engine/baseLife.ts` (`sanitizeBaseMissions`, `sanitizeBaseLifeState`).
- Luật mới — Tạo offer & hết hạn mỗi 5 ngày: `src/engine/baseMissions.ts` (`refreshBaseMissionsForDay`, `rollSingleOffer`), hook cuối `src/engine/baseLife.ts` (`runLifeUpdate`, 0 RNG khi `switches.missions` OFF).
- Luật mới — Battle provider & options: `src/engine/baseMissions.ts` (`registerMissionBattleSourceProvider`, `findActiveMissionOnNode`), `src/engine/frontline.ts` (`getBattleOptions`), `src/store/useGameStore.ts` (wire config getter).
- Luật mới — Thắng/thua trận mission: `src/engine/baseMissions.ts` (`applyMissionBattleWin` — `tuan_tra` `patrolWin`, `ho_tong` +20 supply + `supplyDelivered`, `truy_quet` hostile `score -15` & `garrison.ready -1`, CR/WP + `worldNews`), `src/store/useGameStore.ts` (`finalizeBattleOutcome`).
- Luật mới — Trinh sát & tin tức: `src/engine/baseMissions.ts` (`scoutMissionAtBase` — 500 CR quỹ căn cứ, `intelUntil = day + 10` hàng xóm, `switch_off`/`no_mission`/`money`), `src/store/useGameStore.ts` (`doScoutMission`), `src/utils/worldNewsFormat.ts` (`formatWorldNewsEntry`), `src/i18n/{vi,en}.ts` (`worldNews.mission_*`).
- Lưu ý: `CURRENT_SAVE_VERSION` giữ nguyên; pirates (`'event'`) & capture không đổi; chưa có UI (dành cho LIFE-8b).
NOT checked in a real browser
