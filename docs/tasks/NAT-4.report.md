NAT-4 — Hoàn tất: ITEM 1 (nationInbox + expireInbox + registry), ITEM 2 (trợ cấp hybrid + hoãn đào ngũ), ITEM 3 (rút quỹ + sổ cái + store actions).
Files changed: src/types/game.ts, src/engine/nationInbox.ts (NEW), src/engine/baseEconomy.ts, src/engine/managers.ts, src/engine/baseLife.ts, src/engine/mapWorld.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/engine/__tests__/nat4.test.ts (NEW).
Tests: vitest nat4/nat2/life5 15/15 PASS + tsc --noEmit PASS + lint PASS (switches OFF giữ nguyên output tháng với seed cố định, save v16 giữ nguyên).
Rules — Inbox model, registry & expiry: src/engine/nationInbox.ts (createInboxItem, resolveInboxItem, expireInbox, registerInboxKindHandler) + daily hook src/engine/baseLife.ts (advanceBaseLifeToDay).
Rules — Hybrid subsidy & deferred desertion: src/engine/baseEconomy.ts (applyMonthlyBaseEconomy) + src/engine/nationInbox.ts (applySubsidyInboxHandler) + src/engine/mapWorld.ts (advanceCampaignMonth).
Rules — Withdraw limit (3% & cap, Credit-only): src/engine/nationInbox.ts (getNationWithdrawRemainingLimit, applyWithdrawNationToCommander) + src/store/useGameStore.ts (withdrawNationToCommander, resolveInboxItem).
Rules — Nation ledger (capped ledgerSize): src/engine/nationInbox.ts (appendNationLedger), ghi bởi baseEconomy.ts (income, subsidy_auto, deposit), nationInbox.ts (subsidy_inbox, withdraw), managers.ts (hire, salary).
Rules — Save v16 compatibility: src/engine/migration.ts (migrateSaveData gọi sanitizePilotNationInbox, sanitizePilotNationWithdraw, sanitizePilotNationLedger).
NOT checked in a real browser
