# TASK ADMIN-DESC-4b Report
- Sections done (2): campaign-base-siege, campaign-pirates (other campaign sections untouched).
- Key counts (29 new keys in vi.ts & en.ts): campaign-base-siege 17 (17 hints + 0 ex; 27 ex already existed), campaign-pirates 12 (7 hints + 5 ex templates).
- Live examples added: 7 (campaign-pirates: maxActive, spawnChance, expiryMonths, rewardMult, and 3 size weights 4v4/6v6/8v8).
- Files changed (5):
  - src/components/admin/BaseSiegeAdminBlock.tsx, src/components/admin/PirateAdminBlock.tsx
  - src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/admindesc4b.test.tsx
- Tests: vitest --reporter=dot (5 files: admindesc4b, baseSiegeUiB, loopSiege, npcSiegeToggle, pirateMapAdmin1b -> 20/20 passed) + npx tsc --noEmit (0 errors).
NOT checked in a real browser
