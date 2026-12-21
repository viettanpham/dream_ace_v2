TASK TESTFIX-CV-1 REPORT — DONE
Changed: src/engine/__tests__/life4.test.ts (test 2 `onCfg.chiVien` now sets `enemyChiVien: false`, `lateChancePct: 0`; expected enemy count 16 unchanged).
Other failures in life4.test.ts: none (only test 2 line 202 was affected).
Engine/UI/data/save version: untouched (CURRENT_SAVE_VERSION stays 16).
Checks: life4.test.ts + cvMid1.test.ts -> 2 passed, 10 passed; npx tsc --noEmit -> exit 0 (0 errors).
NOT checked in a real browser
