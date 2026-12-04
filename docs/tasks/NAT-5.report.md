NAT-5 — Hoàn tất: ITEM 1 (pilot.nationPolicies + provider 'policy'), ITEM 2 (auto pick theo tình hình + đề xuất/bỏ phiếu hội đồng + handler 'council_policy'), ITEM 3 (setPolicySlot/setPolicySlotAuto + refreshBaseEffects + tin thế giới).
Files changed: src/engine/nationPolicies.ts (NEW), src/types/game.ts, src/engine/baseLife.ts, src/engine/mapWorld.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/utils/worldNewsFormat.ts, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/nat5.test.ts (NEW).
Tests: vitest nat5/nat4/nat3a 14/14 PASS + tsc --noEmit PASS + lint PASS (switches OFF giữ nguyên output tháng với seed cố định, save v16 giữ nguyên).
Rules — Policy state & effect provider: src/engine/nationPolicies.ts (sanitizePilotNationPolicies, policyBaseEffectProvider đăng ký 'policy' qua registerBaseEffectProvider).
Rules — Auto pick & council voting: src/engine/nationPolicies.ts (computeAutoPolicyPicks, runMonthlyPoliciesTick) + gọi ở nhịp tháng trong src/engine/mapWorld.ts (advanceCampaignMonth).
Rules — Council inbox handler & veto/timeout: src/engine/nationPolicies.ts (applyCouncilPolicyInboxHandler đăng ký 'council_policy' qua registerInboxKindHandler) + timeout trong src/engine/nationInbox.ts (expireInbox).
Rules — Commander manual override & auto reset: src/engine/nationPolicies.ts (applySetPolicySlot, applySetPolicySlotAuto) + store src/store/useGameStore.ts (setPolicySlot, setPolicySlotAuto).
Rules — News & save v16: src/utils/worldNewsFormat.ts (formatWorldNewsEntry case 'policy'), src/engine/baseLife.ts (VALID_NEWS_KINDS), src/engine/migration.ts (migrateSaveData).
NOT checked in a real browser
