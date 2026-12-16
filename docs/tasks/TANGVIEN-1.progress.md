# TASK TANGVIEN-1 Progress Checklist

- [x] STEP A: Save prompt verbatim to docs/tasks/TANGVIEN-1.md & create checklist
- [x] STEP 0: Inspect baseBuffs/baseEffects, battle result call sites, combatInit extra spawns, pre-stage & Admin base-buff block
- [x] ITEM 1: State + rule (per-base tangVien stacks per side, win/loss/draw/retreat/ownership-change, source log, types & migration)
- [x] ITEM 2: Effect (battle start extra GEAR roll + ceiling trim + log, auto/NPC power count)
- [x] ITEM 3: Display data (`getTangVienInfo`, base buff list row `[Tăng viện R3] +3~6 GEAR`, Chuẩn bị trận line)
- [x] ITEM 4: Admin base-buff block (`switch`, `maxStacks`, `gearMin`, `gearMax`, live example) + i18n (vi & en)
- [x] TESTS & CHECKS: 4 tests in src/engine/__tests__/tangvien1.test.ts + related tests + tsc --noEmit
- [x] CODEMAP & REPORT: Append CODEMAP lines & write/print docs/tasks/TANGVIEN-1.report.md
