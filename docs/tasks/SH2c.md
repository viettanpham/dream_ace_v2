TASK SH2c — Shield regen after hits: multiplicative decay (each hit x0.9) with a 10% floor. Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/SH2c.md, checklist docs/tasks/SH2c.progress.md, tick items, final report docs/tasks/SH2c.report.md and print it. On retry continue from the first unticked item.

TOKEN SAVING: read docs/CODEMAP.md first; grep by symbol. Open ONLY src/engine/shieldRegen.ts (whole, short), ShieldRegenConfig in src/types/game.ts (~1779), the shieldRegen block in src/components/AdminPanel.tsx (~2541-2700 only), combat.ts hit counting (~1874-1915 and ~4808-4843, read only), i18n keys via grep (admin.shieldRegen*), src/engine/__tests__/shieldRegen.test.ts. Related tests only + tsc. Do not enable Firebase. CURRENT_SAVE_VERSION unchanged (stays 15).

GOAL: the more hits a unit takes since its own last turn, the smaller its per-turn shield regen, but never below a floor. Today it is linear (-20% per hit, floor 0), so a big battle drops regen to 0 after 5 hits.

ITEM 1 — Formula. computeShieldRegen: multPct = max(minHitMultPct, notHitMult x (1 - hitPenaltyPct/100)^hits) when hits > 0 (reason 'hit'); hits = 0 and Khiên vỡ ('restarting' = 0) unchanged. Fields keep their names but change meaning: hitPenaltyPct = "% giảm MỖI lần trúng (nhân dồn)" default 10 (so 0.9 per hit), minHitMultPct = "Hồi tối thiểu khi bị trúng (%)" default 10. Both are percents so the sanitizer keeps 0-100. Old stored configs (Admin localStorage / saves) must move to the new rule: add an internal marker hitModel?: 'multiplicative' to ShieldRegenConfig; the sanitizer, when the raw object does NOT carry hitModel 'multiplicative', ignores the old hitPenaltyPct / minHitMultPct values and uses the new defaults (10 / 10), then writes the marker. No UI for the marker.

ITEM 2 — What counts as a hit (verify, change only if wrong): every damaging instance from the other side that deals shield damage or hull damage counts +1 (one skill with 3 projectiles = 3 hits; splash counts); NOT damage over time / status damage, NOT friendly damage, NOT a fully dodged shot. Reset to 0 at the unit's own turn start (existing). No per-action tracking, no new unit field.

ITEM 3 — Admin CP. In the existing shield regen block keep the two fields (labels vi: "Giảm mỗi lần trúng (%)" -> "Giảm mỗi lần trúng (%, nhân dồn)"; "Hồi tối thiểu khi bị trúng (%)" stays) and replace the example line with a LIVE one that follows the typed numbers: "SHIELD 25 -> {pct}% khiên tối đa mỗi lượt · Trúng 1 lần -> {m1}% · 3 lần -> {m3}% · 5 lần -> {m5}% · 10 lần -> {m10}% (sàn {floor}% đạt sau {n} lần)", where mN = max(min, notHit x (1-p)^N) applied to the example percent and n = ceil(ln(min/notHit) / ln(1-p)) (show "không bao giờ" when p = 0 or min >= notHit). vi + en. No new field, no new Admin block.

HARD LIMITS: no save version bump; hits = 0 gives exactly today's numbers; Khiên vỡ rule, caps (basePct / perPointPct / capPct) and BF24 untouched; no invented caps (only the 0-100 percents); AdminPanel.tsx grows by at most ~15 lines.

TESTS (max 4): hits 1/2/5 with defaults = 90 / 81 / 59 percent of the not-hit regen and floor 10 reached by hit 22; old-shape stored config (hitPenaltyPct 20, minHitMultPct 0, no marker) sanitizes to 10 / 10 with the marker, a config WITH the marker keeps custom numbers (e.g. 25 / 40); hitPenaltyPct 0 = no decay and minHitMultPct 100 = no decay; DoT tick and friendly damage do not increase hitsSinceOwnTurn while a 3-projectile skill adds 3. Update only the assertions of shieldRegen.test.ts that hard-code the linear numbers.

CHECKS: shieldRegen.test.ts + the related admin test + any file that failed because of the formula, --reporter=dot, plus tsc --noEmit. NO full vitest, NO build.

REPORT (<= 8 lines): items + files; the 5-row regen table at Lv defaults; tests; ends "NOT checked in a real browser".
