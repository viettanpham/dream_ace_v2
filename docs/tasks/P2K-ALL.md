TASK P2K-ALL — base combat skills (18 rows) + cruise missile + their UI and Admin. Model: NEON. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/P2K-ALL.md, checklist docs/tasks/P2K-ALL.progress.md, tick items one by one, final report docs/tasks/P2K-ALL.report.md and print it. On retry continue from the first unticked item. Do PART A, B, C, D in order; each part must compile and pass its tests before the next. After about 50 minutes, save progress and print a PARTIAL report.
TOKEN SAVING: read docs/CODEMAP.md first (grep it); find code by grep; for files over 300 lines open only matching line ranges; append one CODEMAP line per new/changed file. Do NOT enable Firebase.
RULES: do not touch src/utils/battleVfx.ts or BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16 (optional fields only). Both factions use the same rules and numbers. Every new switch default ON. No new cap or limit beyond those written here. Numbers 0..999999999, percents 0-100. New strings in vi.ts AND en.ts. Player words "chỉ huy" / "phe ta". No meaning by colour alone, no emoji. No Claude lines in commits.
STEP 0 (read-only, max 10 lines): the capital defense round-start hook and damage helpers (engine/capitalDefense.ts); how a battle knows its sector and holder side; side % mods and damage-taken marks; stealth reveal path; the stun status; base siege HP/shield fields and floors; how hops between bases are counted; where a base spends life.nm; the building card component in the base screen.
ITEM 0: delete every file in docs/tasks except UI-PACK-3.report.md and P2K-ALL.*.
WORDS: b = that building's own tier 1-5 (ceil(level/3)), L = its level. "+X per tier" = + X x (b-1). "N x tier" = N x b.

PART A — caster + 12 skills. NEW engine/baseCombatSkills.ts, data/baseCombatSkills.ts.
Config adminConfig.baseCombatSkills = { switchOn: true, kinds: 'all', perHitCapPct: 30, typeMult: { <fire platform base type id>: 1.5 }, skills: per id numbers }.
In every battle whose sector is a base, the holder side's built buildings with b >= unlock tier give their skills. The base is an invisible caster: no unit, no turn, not targetable. No limit on active skills. Same skill from two buildings counts once at the higher tier. Round-start triggers run in the capital defense hook (round 1 included). Fixed damage ignores DEF and EVA, hits shield first unless "pierces", each hit at most perHitCapPct of the target's CURRENT HP. typeMult multiplies every effect number. Log at start "Căn cứ <tên>: kỹ năng căn cứ hoạt động: …" and per cast "Căn cứ <tên>: [<kỹ năng>] …".
#1 Lưới phòng thủ (thap_laser, tier I): holder DEF +5% +2% per tier.
#2 Hỏa lực hỗ trợ (thap_laser, III): round start 15% +5% per tier, cooldown 3; every enemy takes 1000 x tier + (2% x tier) max HP.
#3 Tái tạo khiên (may_phat_khien, I): every 10 rounds from 10; holder shields + (10% +5% per tier +1% per level above 1) of max shield.
#4 Lá chắn khẩn cấp (may_phat_khien, III): once, when holder total shield < 30%; shields +25% of max (b=3) or 30% (b>=4).
#5 Phát bắn xuyên giáp (phao_railgun, I): every 5 rounds, 10% +5% per tier; highest-HP enemy takes 8% max HP (+1% x max(0, b-2)), pierces shield.
#6 Khóa mục tiêu (phao_railgun, III): when #5 hits, 50%: target takes +15% damage for 2 rounds.
#7 Mưa tên lửa (ten_lua_tam_xa, I): every 6 rounds, 20% +5% per tier; enemy back row takes 4% max HP + 300 x tier.
#8 Đòn phủ đầu (ten_lua_tam_xa, III): once; tries at rounds 1/5/10/15 with 90/80/70/50%; all enemies take 5% max HP.
#9 Phòng không (be_ten_lua_phong_khong, I): holder damage +10% to stealthed or fast enemies, enemy EVA -1%.
#11 Nhiễu sóng (tram_gay_nhieu, I): enemy ACC -3% -1% per tier.
#16 Radar chiến thuật (tram_radar, I): holder CRIT +3% +1% per tier.
#18 Ý chí thủ đô (la_chan_thu_do, I): holder ATK and DEF +10% +2% per tier.
Tests (5, baseSkillsA.test.ts): tower L7 gives DEF +9% and #2 chance 25% with cap and cooldown; #3 rounds 10/20 and #4 once; #5 pierce and #6 mark; fire platform x1.5, enemy holder works, non-base battle has none; #8 stops after success.

PART B — 6 more skills, same caster.
#10 Lộ diện (be_ten_lua_phong_khong or tram_radar, III, once): from round 2, 30%, max 3 uses, cooldown 10/8/5 at b 3/4/5; reveals b-2 stealthed enemies.
#12 Cắt liên lạc (tram_gay_nhieu, III): every 8 rounds, 30%: one random enemy gets the existing stun for 1 turn.
#13 Mìn chiến trường (luoi_min, I): once; tries rounds 1-5 with 90/80/70/60/50%; enemy front row takes 6% max HP + 300 x tier and Speed -30 x tier for 2 rounds.
#14 Phi đội drone (tt_uav_drone, I): from round 3, 30%, cooldown 5, uses b; drones by b 1/1/2/2/3, invisible; for 3 rounds each drone hits a random enemy for 2% max HP + 200 x tier; one log line per round.
#15 Sửa chữa khẩn cấp (ben_tau, I): from round 5, uses 10 + 2 per tier, cooldown 3 (2 when b>=3); lowest-HP holder GEAR under 25% heals 20% max HP + 500 x tier.
#17 Tiếp tế tiền tuyến (trung_tam_logistics, I): every 10 rounds from 10, uses 3 + 1 per tier; shields + (20% +3% per tier) and HP + (10% +2% per tier).
Tests (4, baseSkillsB.test.ts): drones at b5; heal threshold and cooldown; mines once; #10 counted once and #12 skips a turn.

PART C — Tên lửa hành trình. NEW engine/cruiseMissile.ts (building ten_lua_hanh_trinh).
adminConfig.cruiseMissile = { switchOn: true, rangeHops: 2, dmgPctPerBac: 3, cooldownDays: 60, cooldownMinusDaysPer3Levels: 5, nmPerBac: 2000, interceptPctPerBac: 10, autoFire: true }; life.cruiseReadyDay optional.
Shot costs nmPerBac x b NM from the firing base. Intercept chance = interceptPctPerBac x tier of the target's be_ten_lua_phong_khong (NM still spent). Damage = dmgPctPerBac x b % of target (max HP + max shield), shield first; HP never below the existing siege floor (home base 10%, others 1): a missile never captures. Next ready = today + cooldownDays - minus x floor(L/3).
Auto daily for both factions: first an enemy base its side is besieging (lowest HP%/shield% first), else the lowest one in range. Store action launchCruiseMissile(from, target) for chỉ huy (refusals not_ready, not_enough_nm, out_of_range); helper getCruiseTargets(from). News line for strikes and interceptions.
Tests (4, cruiseMissile.test.ts): shield then HP maths; cooldown 40 days at L12 and no NM no shot; interception and home floor; enemy auto-fire with news.

PART D — UI + Admin.
Building card: "Kỹ năng chiến đấu: [name] effect now"; locked "mở ở bậc III"; block "Hỏa lực căn cứ (N kỹ năng)". Chuẩn bị trận: one line per side with skill names (enemy with intel 0: count only). Missile card: "Sẵn sàng" or "Hồi chiêu còn N ngày", cost, range, [Phóng] -> target list (name, HP%, shield%, hops) -> confirm; reasons as text. Admin tab Căn cứ: AdminSection "Kỹ năng căn cứ" (every number, live example) and "Tên lửa hành trình". No horizontal overflow at 360px.
Tests (3, p2kUi.test.tsx): built and locked skill text; prestage line intel 0 and 1; [Phóng] lists only in-range targets and fires.
CHECKS: the 4 new test files + stun1 and the capital defense test files with --reporter=dot, then npx tsc --noEmit; print at most 15 lines; NO full vitest run, NO production build.
REPORT (<= 14 lines): parts done or not; files changed; anything skipped and why; test result; last line "NOT checked in a real browser".
