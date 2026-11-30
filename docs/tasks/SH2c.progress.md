# TASK SH2c Progress

- [x] STEP A: Save prompt verbatim to docs/tasks/SH2c.md and create checklist docs/tasks/SH2c.progress.md
- [x] ITEM 1: Multiplicative decay formula in shieldRegen.ts, defaults 10/10, hitModel?: 'multiplicative' migration in sanitizer & ShieldRegenConfig
- [x] ITEM 2: Verify hit counting in combat.ts (other side shield/hull dmg = +1, 3 projectiles = +3, splash counts, DoT/friendly/dodge = 0, reset on own turn start)
- [x] ITEM 3: Update Admin CP shield regen labels + live multiplicative example line (vi + en)
- [x] TESTS & CHECKS: Add/update shieldRegen.test.ts (max 4 new/updated tests) + run shieldRegen.test.ts + related admin/affected tests (--reporter=dot) + tsc --noEmit
- [x] REPORT: Update docs/CODEMAP.md, write docs/tasks/SH2c.report.md (<= 8 lines) and print it
