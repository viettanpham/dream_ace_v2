# BATCH-1 Report
PART A (EVENT-NOCAP-1) — ITEM 0 clamps/readers:
- src/data/events.ts:8-9,48 (DEFAULT_EVENT_CAP_* dead compat); src/engine/events.ts:109 (sanitizeEventCaps compat)
- src/engine/events.ts:242 (sanitizeEventModifier [-99,1000]), :516 (getActiveModifiers eventCaps/capped), :650 (.capped), :718 (dropRateMult), :841 (shopPrice >=0.1->0)
- src/components/admin/EventsAdminBlock.tsx:741 (preview >=0.01->0/0.1); migration.ts/useGameStore.ts (eventCaps compat); combat.ts:2236 (dmg >=0.1 tech guard)
- PART A done: A-ITEM 1–4 complete; eventCaps ignored, percents uncapped, unlimited hint on modPercent in vi/en
- Tests: eventNoCap1(3) + eventsE1a(6) + admindesc4a(3) + threat1a(5) + e1bEventsUi(4) + switchesOn1(3) + admindesc7b(3) = 27/27 passed; tsc 0 errors
PART B (ADMIN-DESC-7b):
- Sections: crate-shop(6), card-shop(8), buff-cards(8), card-tiers-medals(11), vouchers(4 + 1 tableMaxStockEx) — 37 hints + 1 live ex
- Files: engine/events.ts, EventsAdminBlock.tsx, CrateShop/CardShop/BuffCards/CardTiersMedals/VoucherAdminBlock.tsx, vi.ts, en.ts, eventsE1a.test.tsx, eventNoCap1.test.ts, admindesc7b.test.tsx
NOT checked in a real browser
