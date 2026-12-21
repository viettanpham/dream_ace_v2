TASK TESTFIX-CV-1 — Fix one stale test after CV-MID-a (tests only). Model: Helium. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/TESTFIX-CV-1.md, final report docs/tasks/TESTFIX-CV-1.report.md and print it.
RULES: change ONLY test files, no engine/UI/data change, save version stays 16. If the test fails because of a real engine bug, say so in the report, do not hide it.
FILES: src/engine/__tests__/life4.test.ts (test 2, around the assault enemy-unit count, expects 16 and now gets 18); src/engine/baseLifeConfig.ts (read only: chiVien.enemyChiVien).
ITEM 1 — CV-MID-a made chiVien.enemyChiVien default ON, so a hostile assault now adds 2 enemy chi viện GEAR (16 -> 18). In that test's chiVien config set enemyChiVien: false (and lateChancePct: 0 if the test needs identical start-of-battle numbers) so the original 16 expectation stays valid. Do not change the expected number. If other assertions in the same file fail for the same reason, apply the same config fix and list them.
CHECKS: npx vitest run src/engine/__tests__/life4.test.ts src/engine/__tests__/cvMid1.test.ts --reporter=dot ; npx tsc --noEmit. Print at most 10 lines.
REPORT (<= 8 lines): what changed, test result, last line "NOT checked in a real browser".
